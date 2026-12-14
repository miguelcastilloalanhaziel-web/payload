import { confirmarSalida } from "@/lib/salidas";
import { respuestaDeError } from "@/lib/errores";
import { accesoRecinto } from "@/lib/acceso";

export async function POST(req: Request) {
  const denegado = accesoRecinto(req);
  if (denegado) return denegado;
  const origen = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!host || (origen !== "https://" + host && (process.env.VERCEL || origen !== "http://" + host)) ||
      req.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Origen no permitido." }, { status: 403 });
  }
  try {
    const form = await req.formData();
    const token = form.get("pase");
    if (typeof token !== "string" || !token || form.get("confirmar") !== "si") {
      return Response.json({ error: "Confirma el pase antes de registrar la salida." }, { status: 400 });
    }
    const destino = new URL("/caseta", req.url);
    destino.searchParams.set("t", token);
    try {
      const salida = await confirmarSalida(token);
      destino.searchParams.set("registro", salida.registro);
    } catch (error) {
      console.error("[caseta] No se registró la salida", (error as Error).message);
      destino.searchParams.set("revisar", "1");
    }
    return new Response(null, { status: 303, headers: { Location: destino.pathname + destino.search, "Cache-Control": "no-store" } });
  } catch (e) {
    return respuestaDeError(e);
  }
}
