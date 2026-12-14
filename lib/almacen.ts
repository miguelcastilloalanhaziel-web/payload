// Almacenamiento persistente. En Vercel cada llamada puede correr en un servidor distinto,
// así que el estado de los pagos vive en Upstash Redis. Sin Redis configurado se usa memoria,
// que solo funciona en tu computadora (npm run dev).

import { Redis } from "@upstash/redis";
import { leerConfig } from "./config";
import { ErrorApp } from "./errores";

export interface Almacen {
  tipo: "redis" | "memoria";
  leer<T>(clave: string): Promise<T | null>;
  guardar<T>(clave: string, valor: T, ttlSeg?: number): Promise<void>;
  /** Guarda solo si la clave no existe. Devuelve true si la guardó (útil para idempotencia). */
  guardarSiNoExiste<T>(clave: string, valor: T, ttlSeg?: number): Promise<boolean>;
  /** No sobrescribir el pago si su webhook llegó mientras pey respondía. */
  guardarSiCreando<T>(clave: string, valor: T): Promise<boolean>;
  incrementar(clave: string): Promise<number>;
  /** Suma `cantidad` de forma atómica (INCRBY). */
  incrementarPor(clave: string, cantidad: number): Promise<number>;
  borrar(clave: string): Promise<void>;
  /**
   * Borra la clave SOLO si todavía guarda ese valor (comparar y borrar en un solo paso).
   * Sirve para liberar un candado sin quitarle el suyo a otra ejecución.
   */
  borrarSiValor(clave: string, valor: string): Promise<boolean>;
  /** Agrega al inicio de una lista y la recorta a `max` elementos. */
  agregarALista<T>(clave: string, valor: T, max?: number): Promise<void>;
  leerLista<T>(clave: string, cantidad: number): Promise<T[]>;
}

// Script de Redis: borra la clave solo si su valor coincide. Corre de forma atómica en el servidor.
const BORRAR_SI_VALOR =
  'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end';

function almacenRedis(url: string, token: string): Almacen {
  const redis = new Redis({ url, token });
  return {
    tipo: "redis",
    leer: (clave) => redis.get(clave),
    async guardar(clave, valor, ttlSeg) {
      if (ttlSeg) await redis.set(clave, valor, { ex: ttlSeg });
      else await redis.set(clave, valor);
    },
    async guardarSiNoExiste(clave, valor, ttlSeg) {
      const r = ttlSeg
        ? await redis.set(clave, valor, { nx: true, ex: ttlSeg })
        : await redis.set(clave, valor, { nx: true });
      return r === "OK";
    },
    async guardarSiCreando(clave, valor) {
      const cambio = await redis.eval<[string], number>(
        'local v=redis.call("GET",KEYS[1]); if v and cjson.decode(v).estado=="CREANDO" then redis.call("SET",KEYS[1],ARGV[1]); return 1 end; return 0',
        [clave], [JSON.stringify(valor)],
      );
      return cambio === 1;
    },
    incrementar: (clave) => redis.incr(clave),
    incrementarPor: (clave, cantidad) => redis.incrby(clave, cantidad),
    async borrar(clave) {
      await redis.del(clave);
    },
    async borrarSiValor(clave, valor) {
      const r = await redis.eval<[string], number>(BORRAR_SI_VALOR, [clave], [valor]);
      return r === 1;
    },
    async agregarALista(clave, valor, max = 500) {
      await redis.lpush(clave, valor);
      await redis.ltrim(clave, 0, max - 1);
    },
    leerLista: (clave, cantidad) => redis.lrange(clave, 0, cantidad - 1),
  };
}

interface Memoria {
  kv: Map<string, { v: string; expira?: number }>;
  listas: Map<string, string[]>;
}

function almacenMemoria(): Almacen {
  // globalThis sobrevive a las recargas del servidor de desarrollo.
  const g = globalThis as unknown as { __payloadMemoria?: Memoria };
  const m = (g.__payloadMemoria ??= { kv: new Map(), listas: new Map() });

  const vigente = (clave: string) => {
    const e = m.kv.get(clave);
    if (!e) return undefined;
    if (e.expira && e.expira < Date.now()) {
      m.kv.delete(clave);
      return undefined;
    }
    return e;
  };
  const poner = (clave: string, valor: unknown, ttlSeg?: number) =>
    m.kv.set(clave, {
      v: JSON.stringify(valor),
      expira: ttlSeg ? Date.now() + ttlSeg * 1000 : undefined,
    });

  return {
    tipo: "memoria",
    async leer(clave) {
      const e = vigente(clave);
      return e ? JSON.parse(e.v) : null;
    },
    async guardar(clave, valor, ttlSeg) {
      poner(clave, valor, ttlSeg);
    },
    async guardarSiNoExiste(clave, valor, ttlSeg) {
      if (vigente(clave)) return false;
      poner(clave, valor, ttlSeg);
      return true;
    },
    async guardarSiCreando(clave, valor) {
      const actual = vigente(clave);
      if (!actual || JSON.parse(actual.v).estado !== "CREANDO") return false;
      poner(clave, valor);
      return true;
    },
    async incrementarPor(clave, cantidad) {
      const actual = Number(vigente(clave) ? JSON.parse(vigente(clave)!.v) : 0) + cantidad;
      poner(clave, actual);
      return actual;
    },
    async incrementar(clave) {
      const actual = Number(vigente(clave) ? JSON.parse(vigente(clave)!.v) : 0) + 1;
      poner(clave, actual);
      return actual;
    },
    async borrar(clave) {
      m.kv.delete(clave);
    },
    async borrarSiValor(clave, valor) {
      const e = vigente(clave);
      if (!e || JSON.parse(e.v) !== valor) return false;
      m.kv.delete(clave);
      return true;
    },
    async agregarALista(clave, valor, max = 500) {
      const lista = m.listas.get(clave) ?? [];
      lista.unshift(JSON.stringify(valor));
      m.listas.set(clave, lista.slice(0, max));
    },
    async leerLista(clave, cantidad) {
      return (m.listas.get(clave) ?? []).slice(0, cantidad).map((s: string) => JSON.parse(s));
    },
  };
}

let instancia: Almacen | undefined;

/**
 * En Vercel cada llamada puede correr en un servidor distinto: sin Redis los cobros se
 * "pierden" entre llamadas. En lugar de funcionar a medias, se detiene con un error claro.
 */
export function exigirPersistencia(): void {
  if (almacen().tipo === "memoria" && process.env.VERCEL) {
    throw new ErrorApp(
      503,
      "Falta conectar la base de datos (Upstash Redis). Sin ella los cobros no se pueden confirmar.",
    );
  }
}

export function almacen(): Almacen {
  if (instancia) return instancia;
  const { redisUrl, redisToken } = leerConfig();
  if (redisUrl && redisToken) {
    instancia = almacenRedis(redisUrl, redisToken);
  } else {
    if (process.env.VERCEL) {
      console.warn(
        "[payload] Sin Upstash Redis en Vercel: los pagos NO se guardarán entre llamadas. Configura UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN.",
      );
    }
    instancia = almacenMemoria();
  }
  return instancia;
}
