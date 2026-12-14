import { respuestaDeError } from "@/lib/errores";
import { verificarPase } from "@/lib/pases";

/** GET /api/pases/verificar?t=<token> → LIBERADO / NO_LIBERADO */
export async function GET(req: Request) {
  try {
    const t = new URL(req.url).searchParams.get("t") ?? "";
    const v = await verificarPase(t);
    const resultado = v.estado === "NO_LIBERADO" && v.salida
      ? { ...v, salida: { retiradaEn: v.salida.retiradaEn } }
      : v;
    return Response.json(resultado, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return respuestaDeError(e);
  }
}
