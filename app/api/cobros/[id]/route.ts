import { leerCobro, vistaPublica } from "@/lib/cobros";
import { respuestaDeError, ErrorApp } from "@/lib/errores";

/** La pantalla de pago consulta aquí cada 2 s hasta que el estado sea PAGADO. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const cobro = await leerCobro(id);
    if (!cobro) throw new ErrorApp(404, "Cobro no encontrado");
    return Response.json(vistaPublica(cobro), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return respuestaDeError(e);
  }
}
