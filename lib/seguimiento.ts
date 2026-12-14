import { almacen } from "./almacen";
import { fechaIngreso, type Carga } from "./cargas";
import { claves, leerCobro } from "./cobros";
import { consultarValidacionesRecinto } from "./recinto";
import type { Pase } from "./tipos";
import type { Salida } from "./salidas";

export async function seguimiento(carga: Carga, pase: Pase | null) {
  const db = almacen();
  const [salida, cobroId] = await Promise.all([
    db.leer<Salida>(claves.salida(carga.id)),
    pase ? pase.cobroId : db.leer<string>(claves.cobroActivoDeCarga(carga.id)),
  ]);
  const cobro = cobroId ? await leerCobro(cobroId) : null;
  const ahora = Date.now();
  const bloqueo = await consultarValidacionesRecinto(carga.id)
    .then(r => {
      const fallo = r.validaciones.find(v => !v.ok);
      return fallo ? fallo.detalle ?? fallo.nombre : null;
    })
    .catch(() => "Falta verificar el estado con el recinto");
  return {
    ingreso: fechaIngreso(carga, cobro?.creadoEn ?? pase?.pagadoEn ?? ahora),
    calculo: cobro?.creadoEn ?? pase?.pagadoEn ?? ahora,
    pagado: pase?.pagadoEn ?? null,
    emitido: pase?.emitidoEn ?? null,
    retirado: salida?.retiradaEn ?? null,
    simulado: pase?.simulado ?? false,
    bloqueo,
    pendiente: cobro && cobro.estado !== "PAGADO" && cobro.expiraEn > ahora
      ? { id: cobro.id, canal: cobro.canal, verificando: cobro.estado === "CREANDO" } : null,
  };
}

export type Seguimiento = Awaited<ReturnType<typeof seguimiento>>;
