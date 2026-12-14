import { almacen } from "@/lib/almacen";
import { leerConfig } from "@/lib/config";

/** Diagnóstico rápido: abre /api/salud para ver qué falta configurar. Nunca muestra secretos. */
export async function GET() {
  const cfg = leerConfig();
  const db = almacen();
  let almacenOk = true;
  try {
    await db.guardar("salud:ping", Date.now(), 60);
  } catch {
    almacenOk = false;
  }
  return Response.json(
    {
      modo: cfg.modo,
      peyApiKey: Boolean(cfg.peyApiKey),
      webhookSecret: Boolean(process.env.PEY_WEBHOOK_SECRET),
      paseSecret: Boolean(process.env.PASE_SECRET),
      montoCobro: cfg.montoCobroDemo,
      almacenamiento: db.tipo,
      almacenamientoOk: almacenOk,
      panelProtegido: Boolean(process.env.PANEL_CLAVE),
      advertencias: [
        ...(db.tipo === "memoria" && process.env.VERCEL ? ["Falta Upstash Redis: los pagos no se guardan en Vercel"] : []),
        ...(cfg.modo === "SIN_CONFIGURAR" ? ["Falta PEY_API_KEY: la app no puede cobrar ni emitir pases"] : []),
        ...(!cfg.simulado && !process.env.PEY_WEBHOOK_SECRET ? ["Falta PEY_WEBHOOK_SECRET"] : []),
        ...(!cfg.simulado && !process.env.PASE_SECRET ? ["Falta PASE_SECRET"] : []),
        ...(process.env.VERCEL && !process.env.PANEL_CLAVE ? ["Falta PANEL_CLAVE: el panel está cerrado"] : []),
      ],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
