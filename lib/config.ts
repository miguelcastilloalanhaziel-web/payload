// Lectura centralizada de variables de entorno.
// Se lee en cada llamada (no al importar) para que Vercel inyecte valores en tiempo de ejecución.

const DEV_PASE_SECRET = "dev-solo-local-no-usar-en-produccion";
// Secreto de webhook de desarrollo con el formato de Standard Webhooks (whsec_ + base64).
const DEV_WEBHOOK_SECRET =
  "whsec_" + Buffer.from("secreto-de-desarrollo-payload-32b").toString("base64");

function env(nombre: string): string | undefined {
  const v = process.env[nombre];
  return v && v.trim() ? v.trim() : undefined;
}

/**
 * REAL: cobra con pey. SIMULADO: no llama a pey (solo si se pide EXPLÍCITAMENTE con
 * MODO_SIMULADO=1 y nunca en producción). SIN_CONFIGURAR: falta PEY_API_KEY y no se pidió
 * simular, así que la app NO cobra ni emite pases (antes esto activaba la simulación sola).
 */
export type Modo = "REAL" | "SIMULADO" | "SIN_CONFIGURAR";

export interface Config {
  modo: Modo;
  /** true solo en modo SIMULADO: no se llama a pey ni se cobra dinero real. */
  simulado: boolean;
  peyApiKey?: string;
  peyBankAccountId?: string;
  webhookSecret?: string;
  paseSecret?: string;
  /** "real" o un monto en pesos (ej. "0.01") que se cobra en lugar del total. */
  montoCobroDemo: string;
  redisUrl?: string;
  redisToken?: string;
}

export function leerConfig(): Config {
  const peyApiKey = env("PEY_API_KEY");
  // La simulación permite emitir pases sin pago: solo se activa a propósito y jamás en producción.
  const simulado = env("MODO_SIMULADO") === "1" && process.env.VERCEL_ENV !== "production";
  const modo: Modo = simulado ? "SIMULADO" : peyApiKey ? "REAL" : "SIN_CONFIGURAR";
  return {
    modo,
    simulado,
    peyApiKey,
    peyBankAccountId: env("PEY_BANK_ACCOUNT_ID"),
    webhookSecret: env("PEY_WEBHOOK_SECRET") ?? (simulado ? DEV_WEBHOOK_SECRET : undefined),
    paseSecret: env("PASE_SECRET") ?? (simulado ? DEV_PASE_SECRET : undefined),
    montoCobroDemo: env("MONTO_COBRO_DEMO") ?? "0.01",
    // Vercel KV / integración de Upstash en Vercel usa los nombres KV_REST_API_*.
    redisUrl: env("UPSTASH_REDIS_REST_URL") ?? env("KV_REST_API_URL"),
    redisToken: env("UPSTASH_REDIS_REST_TOKEN") ?? env("KV_REST_API_TOKEN"),
  };
}

/** Devuelve el valor o lanza un error claro indicando qué variable falta. */
export function requerir<T>(valor: T | undefined, nombreVariable: string): T {
  if (valor === undefined || valor === null || valor === "") {
    throw new Error(`Falta configurar la variable de entorno ${nombreVariable}`);
  }
  return valor;
}
