import { almacen, exigirPersistencia } from "./almacen";
import { claves, leerCobro } from "./cobros";
import { ErrorApp } from "./errores";
import { verificarPase } from "./pases";
import { idAleatorio } from "./ids";

export interface Salida {
  cargaId: string;
  folio: string;
  awb: string;
  retiradaEn: number;
  registro: string;
  operador: string;
}

export async function confirmarSalida(token: string) {
  exigirPersistencia();
  const v = await verificarPase(token);
  if (v.estado !== "LIBERADO") throw new ErrorApp(409, v.motivo);
  const { cargaId, folio, awb, cobroId } = v.pase;
  const db = almacen();
  const [cobro, vigente] = await Promise.all([
    leerCobro(cobroId), db.leer<string>(claves.paseDeCarga(cargaId)),
  ]);
  if (vigente !== folio || cobro?.estado !== "PAGADO" || cobro.paseFolio !== folio ||
      cobro.cargaId !== cargaId || cobro.awb !== awb || cobro.montoCobrado !== v.pase.montoPagado) {
    throw new ErrorApp(409, "No se pudo confirmar la relación entre el pago y la carga. Revisa el panel.");
  }
  const salida: Salida = { cargaId, folio, awb, retiradaEn: Date.now(), registro: idAleatorio(12), operador: "recinto" };
  // La misma escritura permanente sirve de candado y de registro para el panel.
  if (!await db.guardarSiNoExiste(claves.salida(cargaId), salida)) {
    throw new ErrorApp(409, "Pase ya utilizado. La carga ya salió.");
  }
  return salida;
}
