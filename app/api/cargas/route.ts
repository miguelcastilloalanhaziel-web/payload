import { analizarGuia, comoGuiaDemo } from "@/lib/aerolineas";
import { almacen } from "@/lib/almacen";
import { buscarCarga, calcularDesglose } from "@/lib/cargas";
import { seguimiento } from "@/lib/seguimiento";
import { leerPase } from "@/lib/pases";
import { claves } from "@/lib/cobros";
import { leerConfig } from "@/lib/config";
import { montoACobrar } from "@/lib/dinero";
import { ErrorApp, respuestaDeError } from "@/lib/errores";

/** Busca una carga por AWB, HAWB o pedimento y devuelve su desglose. */
export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams.get("q") ?? "";
    const carga = buscarCarga(q);
    if (!carga) {
      const guia = analizarGuia(q);
      let mensaje = "No encontramos ninguna carga con esa guía o pedimento";
      if (guia?.aerolinea && guia.digitoValido === null) {
        const faltan = 8 - guia.numero.length;
        mensaje = `Para completar la guía ${faltan === 1 ? "falta 1 dígito" : `faltan ${faltan} dígitos`}. Revisa los 8 dígitos después del prefijo ${guia.prefijo}.`;
      } else if (guia?.aerolinea && !guia.digitoValido) {
        mensaje = "El dígito verificador no coincide. Revisa el número en tu documento.";
      } else if (guia?.aerolinea) {
        mensaje = "Esta guía no aparece en Payload. Consulta su estatus con la aerolínea.";
      } else if (guia) {
        mensaje = `No reconocemos el prefijo ${guia.prefijo}: revisa los 3 primeros dígitos de la guía.`;
      }
      throw new ErrorApp(404, mensaje, guia ? { guia } : undefined);
    }
    const desglose = calcularDesglose(carga);
    const paseFolio = await almacen().leer<string>(claves.paseDeCarga(carga.id));
    const estado = await seguimiento(carga, paseFolio ? await leerPase(paseFolio) : null);
    const cfg = leerConfig();
    return Response.json(
      {
        carga,
        fechaIngreso: estado.ingreso,
        seguimiento: estado,
        desglose,
        montoCobrado: montoACobrar(desglose.total, cfg),
        modo: cfg.modo,
        paseFolio,
        guia: comoGuiaDemo(analizarGuia(carga.awb)),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return respuestaDeError(e);
  }
}
