import Link from "next/link";
import { RECINTO, todasLasCargas } from "@/lib/cargas";
import { formatoMXN } from "@/lib/dinero";
import { diaLocal, fechaLocal } from "@/lib/fechas";
import { almacen } from "@/lib/almacen";
import { claves, leerCobro, LISTA_SIN_CONFIRMAR } from "@/lib/cobros";
import { pagosRecientes, totales } from "@/lib/pagos";
import type { Salida } from "@/lib/salidas";
import Actualizar from "../Actualizar";
import Contador from "./Contador";
import Movimientos, { type Movimiento } from "./Movimientos";

type SinConfirmar = { cobroId: string; awb: string; canal: string; creadoEn: number };

const TITULO_INCIDENCIA = {
  SIN_COBRO: "Pago sin cobro asociado",
  CANAL_DISTINTO: "Canal de pago distinto",
  MONTO_INSUFICIENTE: "Monto menor al cobrado",
  MONTO_EXCEDENTE: "Monto mayor al cobrado",
  PAGO_DUPLICADO: "Pago duplicado",
};

export default async function Panel() {
  const db = almacen();
  const cargas = todasLasCargas();
  const [{ pagos, incidencias }, acumulado, inciertos, retiros] = await Promise.all([
    pagosRecientes(500), totales(), db.leerLista<SinConfirmar>(LISTA_SIN_CONFIRMAR, 500),
    Promise.all(cargas.map(c => db.leer<Salida>(claves.salida(c.id)))),
  ]);
  const salidas = retiros.filter(s => s !== null);
  const actualizacion = Date.now();
  const hoy = diaLocal(actualizacion);
  const delDia = pagos.filter(p => diaLocal(p.pagadoEn) === hoy);
  const pendientes = inciertos.filter(c => !pagos.some(p => p.cobroId === c.cobroId));
  const ids = new Set([...pagos.map(p => p.cobroId), ...pendientes.map(c => c.cobroId)]);
  const cobros = new Map(await Promise.all([...ids].map(async id => [id, id ? await leerCobro(id) : null] as const)));
  const tiempos = pagos.flatMap(p => {
    const inicio = cobros.get(p.cobroId)?.creadoEn;
    return inicio && inicio <= p.recibidoEn ? [p.recibidoEn - inicio] : [];
  });
  const promedio = tiempos.length ? Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length / 1000) : null;
  // Del pago al pase: desde que el banco confirma el pago (datePaid de pey) hasta que Payload recibe el aviso y emite el pase.
  const aPase = pagos.flatMap(p => !p.simulado && p.recibidoEn >= p.pagadoEn ? [p.recibidoEn - p.pagadoEn] : []);
  const promedioPase = aPase.length ? Math.round(aPase.reduce((a, b) => a + b, 0) / aPase.length / 1000) : null;
  const duracion = (s: number | null) => s === null ? "—" : s < 60 ? s + " s" : Math.floor(s / 60) + " min " + s % 60 + " s";

  const movimientos: Movimiento[] = [];
  for (const p of pagos) {
    movimientos.push({ tipo: "Pago", fecha: p.pagadoEn, guia: p.awb, folio: p.paseFolio,
      monto: p.monto, detalle: `CoDi · ${p.canal === "qr" ? "QR" : "Celular"}${p.simulado ? " · Simulado" : ""}`,
      referencia: p.trackingKey ?? p.numRef });
  }
  for (const s of salidas) {
    movimientos.push({ tipo: "Salida", fecha: s.retiradaEn, guia: s.awb, folio: s.folio,
      detalle: "Carga retirada · " + s.operador, referencia: s.registro });
  }
  for (const i of incidencias) {
    movimientos.push({ tipo: "Incidencia", fecha: i.recibidoEn, guia: i.awb, monto: i.monto,
      detalle: TITULO_INCIDENCIA[i.tipo] + " · " + i.detalle, referencia: i.trackingKey ?? i.numRef });
  }
  for (const c of pendientes) {
    const cobro = cobros.get(c.cobroId);
    if (cobro?.estado === "PAGADO") continue;
    movimientos.push({ tipo: "Sin confirmar", fecha: c.creadoEn, guia: c.awb, referencia: c.cobroId,
      detalle: `Sin respuesta de pey · ${c.canal === "qr" ? "QR" : "Celular"} · ${cobro?.estado ?? "Por revisar"}` });
  }
  movimientos.sort((a, b) => b.fecha - a.fecha);

  return (
    <div className="pagina">
      <div className="contenedor">
        <Actualizar />
        <div className="panel-cabecera">
          <Link href="/" className="volver">← Inicio</Link>
          <span>Actualizado {fechaLocal(actualizacion)} · CDMX</span>
        </div>
        <div className="etiqueta">{RECINTO.nombre}</div>
        <h1>Panel del recinto</h1>
        <p className="sub">Inventario de demostración · Los movimientos se actualizan cada 12 segundos.</p>
        <div className="kpis metricas">
          <div className="kpi principal-kpi">
            <div className="kpi-titulo">Cobrado hoy</div>
            <Contador valor={delDia.reduce((s, p) => s + p.monto, 0)} moneda />
            <small className="kpi-nota">{delDia.length} pagos · {formatoMXN(acumulado.cobrado)} acumulados</small>
          </div>
          <div className="kpi">
            <div className="kpi-titulo">Pagos conciliados</div>
            <Contador valor={acumulado.pagos} />
            <small className="kpi-nota">Desde el inicio · $0 de comisión</small>
          </div>
          <div className="kpi">
            <div className="kpi-titulo">Del pago al pase</div>
            <strong>{duracion(promedioPase)}</strong>
            <small className="kpi-nota">Promedio desde que el banco confirma hasta emitir el pase · {aPase.length} pagos reales · El cliente tarda {duracion(promedio)} en pagar</small>
          </div>
          <div className="kpi">
            <div className="kpi-titulo">Por retirar</div>
            <Contador valor={cargas.length - salidas.length} />
            <small className="kpi-nota">Incluye cargas con bloqueo</small>
          </div>
          <div className="kpi">
            <div className="kpi-titulo">Cargas retiradas</div>
            <Contador valor={salidas.length} />
            <small className="kpi-nota">{salidas.filter(s => diaLocal(s.retiradaEn) === hoy).length} salidas hoy</small>
          </div>
          <div className="kpi">
            <div className="kpi-titulo">Incidencias</div>
            <Contador valor={incidencias.length} />
            <small className="kpi-nota">{movimientos.filter(m => m.tipo === "Sin confirmar").length} cobros sin confirmar</small>
          </div>
        </div>
        <Movimientos filas={movimientos} />
      </div>
    </div>
  );
}
