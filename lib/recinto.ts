// Validaciones del recinto antes de dejar salir una carga.
//
// Un pago confirmado NO autoriza la salida por sí solo: la caseta libera únicamente si
// (1) el pase es auténtico y está pagado Y (2) el recinto no tiene ningún bloqueo vigente
// (despacho aduanero, documentos, inspecciones, retenciones, etc.).
//
// En esta demo las validaciones salen de los datos ficticios de lib/cargas.ts. En operación
// real, esta función es el único punto que se reemplaza por la consulta al sistema del
// recinto (su WMS o el estatus del pedimento). Si esa consulta falla, la caseta NO libera.

import { cargaPorId } from "./cargas";

export interface Validacion {
  nombre: string;
  ok: boolean;
  detalle?: string;
}

export interface ResultadoValidaciones {
  /** De dónde salen los datos: "demo" mientras no haya integración con el recinto. */
  fuente: "demo";
  validaciones: Validacion[];
}

export async function consultarValidacionesRecinto(cargaId: string): Promise<ResultadoValidaciones> {
  const carga = cargaPorId(cargaId);
  return {
    fuente: "demo",
    validaciones: [
      {
        nombre: "Carga registrada en el recinto",
        ok: Boolean(carga),
        detalle: carga ? undefined : "La carga no aparece en el inventario del recinto",
      },
      {
        nombre: "Sin bloqueos aduaneros ni del recinto",
        ok: Boolean(carga) && !carga?.bloqueo,
        detalle: carga?.bloqueo,
      },
    ],
  };
}
