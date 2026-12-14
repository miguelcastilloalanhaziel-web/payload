"use client";

import { useState } from "react";
import { formatoMXN } from "@/lib/dinero";
import { diaLocal, fechaLocal } from "@/lib/fechas";

const tipos = ["Pago", "Salida", "Incidencia", "Sin confirmar"] as const;
export type Movimiento = {
  tipo: typeof tipos[number];
  fecha: number;
  guia?: string;
  folio?: string;
  monto?: number;
  detalle: string;
  referencia?: string;
};

function descargar(filas: Movimiento[]) {
  function celda(texto: string) {
    const seguro = /^\s*[=+@-]/.test(texto) ? "'" + texto : texto;
    return '"' + seguro.replaceAll('"', '""') + '"';
  }
  const datos = [
    ["Fecha CDMX", "Movimiento", "Guía", "Folio", "Detalle", "Referencia", "Monto MXN"],
    ...filas.map(m => [fechaLocal(m.fecha), m.tipo, m.guia ?? "", m.folio ?? "", m.detalle,
      m.referencia ?? "", m.monto === undefined ? "" : (m.monto / 100).toFixed(2)]),
  ];
  const csv = datos.map(fila => fila.map(celda).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  link.download = "Payload-" + diaLocal(Date.now()) + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

const normalizar = (s: string) => s.replace(/[-\s]/g, "").toUpperCase();

export default function Movimientos({ filas }: { filas: Movimiento[] }) {
  const [busqueda, buscar] = useState("");
  const [dia, elegirDia] = useState("");
  const [tipo, elegirTipo] = useState("");
  const q = normalizar(busqueda);
  const lista = filas.filter(m => (!tipo || tipo === m.tipo) && (!dia || diaLocal(m.fecha) === dia) &&
    (!q || [m.guia, m.folio, m.referencia].some(valor => valor && normalizar(valor).includes(q))));
  const total = lista.reduce((s, m) => s + (m.tipo === "Pago" ? m.monto ?? 0 : 0), 0);
  return (
    <section className="tarjeta movimientos">
      <div className="panel-cabecera">
        <h2>Historial de movimientos</h2>
        <button className="boton chico" disabled={!lista.length} onClick={() => descargar(lista)}>Descargar CSV ↓</button>
      </div>
      <div className="filtros">
        <label>Buscar<input className="campo" type="search" placeholder="Guía, folio o referencia" value={busqueda} onChange={e => buscar(e.target.value)} /></label>
        <label>Fecha<input className="campo" type="date" value={dia} onChange={e => elegirDia(e.target.value)} /></label>
        <label>Movimiento<select className="campo" value={tipo} onChange={e => elegirTipo(e.target.value)}>
          <option value="">Todos</option>
          {tipos.map(t => <option key={t}>{t}</option>)}
        </select></label>
        <button className="enlace-simple" onClick={() => { buscar(""); elegirDia(""); elegirTipo(""); }}>Limpiar</button>
      </div>
      <p className="sub" role="status">{lista.length} movimientos · Cobrado {formatoMXN(total)}</p>
      {!lista.length ? <p className="centro">No hay movimientos para mostrar.</p> : (
        <ul className="actividad">
          {lista.map((m, i) => (
            <li key={[m.tipo, m.fecha, m.referencia, i].join("-")}>
              <div>
                <span className={`insignia ${m.tipo === "Incidencia" ? "peligro" : m.tipo === "Sin confirmar" ? "aviso" : m.tipo === "Salida" ? "neutra" : ""}`}>{m.tipo}</span>
                <time dateTime={new Date(m.fecha).toISOString()}>{fechaLocal(m.fecha)}</time>
              </div>
              <div>
                <strong>{m.guia ? "AWB " + m.guia : "Sin guía asociada"}</strong>
                <small>{m.detalle}</small>
              </div>
              <div>
                {m.folio && <a className="mono" href={`/pase/${m.folio}`}>{m.folio}</a>}
                {m.referencia && <small>Ref. {m.referencia}</small>}
              </div>
              <strong>{m.monto === undefined ? "—" : formatoMXN(m.monto)}</strong>
            </li>
          ))}
        </ul>
      )}
      <small>Hora de CDMX · Hasta 500 registros recientes por categoría. Solo los pagos conciliados suman al importe.</small>
    </section>
  );
}
