// URL para registrar en portal.pey.mx → Desarrollador → engrane de la API key:
//   https://<tu-proyecto>.vercel.app/api/webhooks/pey
import { ErrorApp } from "@/lib/errores";
import { manejarWebhookPey } from "@/lib/pagos";

export async function POST(req: Request) {
  // El cuerpo se lee CRUDO (texto): la firma se calcula sobre el texto exacto, no sobre el JSON.
  const cuerpo = await req.text();
  try {
    const r = await manejarWebhookPey(cuerpo, {
      id: req.headers.get("webhook-id"),
      timestamp: req.headers.get("webhook-timestamp"),
      firma: req.headers.get("webhook-signature"),
    });
    return Response.json(r.cuerpo, { status: r.status });
  } catch (e) {
    // 5xx → pey reintenta. Es seguro porque el procesamiento es idempotente.
    console.error("[payload] error procesando webhook:", e);
    const status = e instanceof ErrorApp && e.status >= 500 ? e.status : 500;
    return Response.json({ error: status === 503 ? "Servicio no disponible" : "Error interno" }, { status });
  }
}
