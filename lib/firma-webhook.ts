// Verificación de firma Standard Webhooks (https://www.standardwebhooks.com/), que es lo que usa pey.
// Contenido firmado: `${webhook-id}.${webhook-timestamp}.${cuerpo crudo}`
// Firma: HMAC-SHA256 con el secreto (base64 después de "whsec_"), codificada en base64.
// Header webhook-signature: una o varias firmas separadas por espacio, formato "v1,<firma>".

import { createHmac, timingSafeEqual } from "crypto";

const TOLERANCIA_SEG = 5 * 60;

export interface HeadersWebhook {
  id: string | null;
  timestamp: string | null;
  firma: string | null;
}

function claveDesdeSecreto(secreto: string): Buffer {
  const sinPrefijo = secreto.startsWith("whsec_") ? secreto.slice(6) : secreto;
  return Buffer.from(sinPrefijo, "base64");
}

export function calcularFirma(secreto: string, id: string, timestamp: string, cuerpo: string): string {
  return createHmac("sha256", claveDesdeSecreto(secreto))
    .update(`${id}.${timestamp}.${cuerpo}`)
    .digest("base64");
}

export type ResultadoFirma = { ok: true } | { ok: false; motivo: string };

export function verificarFirma(
  secreto: string,
  h: HeadersWebhook,
  cuerpo: string,
  ahoraMs = Date.now(),
): ResultadoFirma {
  if (!h.id || !h.timestamp || !h.firma) return { ok: false, motivo: "Faltan headers de firma" };

  const ts = Number(h.timestamp);
  if (!Number.isInteger(ts)) return { ok: false, motivo: "Timestamp inválido" };
  if (Math.abs(ahoraMs / 1000 - ts) > TOLERANCIA_SEG) {
    return { ok: false, motivo: "Timestamp fuera de tolerancia (posible reenvío)" };
  }

  const esperada = Buffer.from(calcularFirma(secreto, h.id, h.timestamp, cuerpo));
  for (const parte of h.firma.split(" ")) {
    const [version, firma] = parte.split(",");
    if (version !== "v1" || !firma) continue;
    const recibida = Buffer.from(firma);
    if (recibida.length === esperada.length && timingSafeEqual(recibida, esperada)) {
      return { ok: true };
    }
  }
  return { ok: false, motivo: "Firma no coincide" };
}
