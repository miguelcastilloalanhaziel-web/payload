// Simula que pey nos avisa de un pago. Solo funciona en MODO SIMULADO: MODO_SIMULADO=1 y fuera de
// producción. Sin eso responde 403, aunque falte PEY_API_KEY.
// Pasa por exactamente el mismo camino que un webhook real, incluida la verificación de firma.
import { leerCobro } from "@/lib/cobros";
import { leerConfig, requerir } from "@/lib/config";
import { ErrorApp, respuestaDeError } from "@/lib/errores";
import { eventoSimulado, manejarWebhookPey } from "@/lib/pagos";

export async function POST(req: Request) {
  try {
    const cfg = leerConfig();
    if (!cfg.simulado) throw new ErrorApp(403, "La simulación está desactivada");
    const { cobroId } = ((await req.json().catch(() => ({}))) ?? {}) as { cobroId?: string };
    const cobro = cobroId ? await leerCobro(cobroId) : null;
    if (!cobro) throw new ErrorApp(404, "Cobro no encontrado");
    const { cuerpo, headers } = eventoSimulado(cobro, requerir(cfg.webhookSecret, "PEY_WEBHOOK_SECRET"));
    const r = await manejarWebhookPey(cuerpo, headers);
    return Response.json(r.cuerpo, { status: r.status });
  } catch (e) {
    return respuestaDeError(e);
  }
}
