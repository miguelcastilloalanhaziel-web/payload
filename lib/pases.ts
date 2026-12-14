// Pases de salida. El QR del pase contiene un token firmado (folio + HMAC) para que
// nadie pueda fabricar un pase válido cambiando el folio.

import { createHmac, timingSafeEqual } from "crypto";
import { almacen } from "./almacen";
import { leerConfig, requerir } from "./config";
import { consultarValidacionesRecinto, type ResultadoValidaciones } from "./recinto";
import type { Pase } from "./tipos";
import type { Salida } from "./salidas";
import { claves } from "./cobros";

function firmar(folio: string): string {
  const secreto = requerir(leerConfig().paseSecret, "PASE_SECRET");
  return createHmac("sha256", secreto).update(folio).digest("base64url").slice(0, 22);
}

export function tokenDePase(folio: string): string {
  return `${folio}.${firmar(folio)}`;
}

/** Devuelve el folio si el token es auténtico; null si fue alterado. */
export function folioDesdeToken(token: string): string | null {
  const [folio, firma, extra] = token.trim().split(".");
  if (!folio || !firma || extra !== undefined) return null;
  const esperada = Buffer.from(firmar(folio));
  const recibida = Buffer.from(firma);
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada) ? folio : null;
}

export async function leerPase(folio: string): Promise<Pase | null> {
  return almacen().leer<Pase>(`pase:${folio}`);
}

export type Veredicto =
  | { estado: "LIBERADO"; pase: Pase; validaciones: ResultadoValidaciones }
  | { estado: "NO_LIBERADO"; motivo: string; pase?: Pase; validaciones?: ResultadoValidaciones; salida?: Salida };

/** Lo que ve el vigilante en la caseta al escanear el pase. */
export async function verificarPase(token: string): Promise<Veredicto> {
  const entrada = token.trim();
  let folio: string | null;
  let pase: Pase | null = null;
  try {
    folio = folioDesdeToken(token);
    if (folio) {
      pase = await leerPase(folio);
    } else {
      // También se permite capturar el folio impreso. No libera por sí solo: el pase
      // debe existir y su token guardado debe tener una firma válida.
      const folioManual = entrada.toUpperCase();
      if (!/^PL-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(folioManual)) {
        return { estado: "NO_LIBERADO", motivo: "Pase no válido o alterado" };
      }
      pase = await leerPase(folioManual);
      if (!pase) return { estado: "NO_LIBERADO", motivo: "Pase no encontrado" };
      folio = folioDesdeToken(pase.token);
      if (folio !== folioManual || pase.folio !== folioManual) {
        return { estado: "NO_LIBERADO", motivo: "Pase no válido o alterado" };
      }
    }
  } catch (e) {
    // Falta PASE_SECRET: la caseta nunca debe tronar ni liberar por error.
    console.error("[payload] no se pudo verificar el pase:", (e as Error).message);
    return { estado: "NO_LIBERADO", motivo: "No se puede verificar: configuración del sistema incompleta" };
  }
  if (!folio) return { estado: "NO_LIBERADO", motivo: "Pase no válido o alterado" };

  pase ??= await leerPase(folio);
  if (!pase) return { estado: "NO_LIBERADO", motivo: "Pase no encontrado" };
  if (pase.folio !== folio) return { estado: "NO_LIBERADO", motivo: "Pase no válido o alterado" };
  try {
    if (folioDesdeToken(pase.token) !== folio) {
      return { estado: "NO_LIBERADO", motivo: "Pase no válido o alterado" };
    }
  } catch (e) {
    console.error("[payload] no se pudo verificar la firma guardada del pase:", (e as Error).message);
    return { estado: "NO_LIBERADO", motivo: "No se puede verificar: configuración del sistema incompleta" };
  }

  // El pago por sí solo no basta: también deben pasar las validaciones del recinto.
  let validaciones: ResultadoValidaciones;
  try {
    const salida = await almacen().leer<Salida>(claves.salida(pase.cargaId));
    if (salida) return { estado: "NO_LIBERADO", motivo: "Pase ya utilizado", pase, salida };
    validaciones = await consultarValidacionesRecinto(pase.cargaId);
  } catch (e) {
    console.error("[payload] no se pudieron consultar las validaciones del recinto:", (e as Error).message);
    return { estado: "NO_LIBERADO", motivo: "No se pudieron consultar las validaciones del recinto", pase };
  }
  const fallida = validaciones.validaciones.find((x) => !x.ok);
  if (fallida) {
    return { estado: "NO_LIBERADO", motivo: fallida.detalle ?? fallida.nombre, pase, validaciones };
  }

  return { estado: "LIBERADO", pase, validaciones };
}
