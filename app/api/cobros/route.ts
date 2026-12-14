import { crearCobro, vistaPublica } from "@/lib/cobros";
import { ErrorApp, respuestaDeError } from "@/lib/errores";

/** Crea un cobro CoDi (QR o push) para una carga. El monto SIEMPRE se calcula en el servidor. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as {
      cargaId?: string;
      canal?: string;
      telefono?: string;
    } | null;
    if (!body?.cargaId || typeof body.cargaId !== "string") throw new ErrorApp(400, "Falta cargaId");
    const canal = body.canal ?? "qr";
    if (canal !== "push" && canal !== "qr") throw new ErrorApp(400, "Elige QR o celular.");
    const cobro = await crearCobro({ cargaId: body.cargaId, canal, telefono: body.telefono });
    return Response.json(vistaPublica(cobro), { status: 201 });
  } catch (e) {
    return respuestaDeError(e);
  }
}
