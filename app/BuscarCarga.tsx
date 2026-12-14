"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Escena from "./Escena";
import { ViewTransition, useEffect, useRef, useState } from "react";
import type { InfoGuia } from "@/lib/aerolineas";
import type { Carga, Desglose } from "@/lib/cargas";
import FormaPago from "./FormaPago";
import type { Modo } from "@/lib/config";
import Pasos from "./Pasos";
import LineaTiempo from "./LineaTiempo";
import type { Seguimiento } from "@/lib/seguimiento";

const mxn = (c: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(c / 100);

interface Resultado {
  seguimiento: Seguimiento;
  carga: Carga;
  fechaIngreso: number;
  desglose: Desglose;
  montoCobrado: number;
  modo: Modo;
  paseFolio: string | null;
  guia: InfoGuia | null;
}

function puedeConsultar(texto: string) {
  return texto.trim().length >= 6 || /^\d{3,5}[-‐‑‒–—−]?$/.test(texto.replace(/\s/g, ""));
}

/** Aerolínea detectada por el prefijo de la guía y enlace a su página oficial de seguimiento. */
function TarjetaAerolinea({ guia, mensaje }: { guia: InfoGuia; mensaje?: string }) {
  const [copiado, setCopiado] = useState(false);
  if (guia.demo) {
    return (
      <div className="aerolinea-tarjeta">
        <div>
          <small>Aerolínea</small>
          <strong>Guía de demostración (ficticia)</strong>
        </div>
      </div>
    );
  }
  if (!guia.aerolinea || !guia.rastreoUrl) {
    return (
      <div className="aerolinea-tarjeta">
        <div>
          <small>Aerolínea</small>
          <strong>Prefijo {guia.prefijo}: aún no está en nuestra lista</strong>
        </div>
      </div>
    );
  }
  return (
    <div className="aerolinea-tarjeta" role="status">
      <div>
        <small>Aerolínea · prefijo {guia.prefijo}</small>
        <strong>{guia.aerolinea.nombre}</strong>
        {mensaje && <span className={guia.digitoValido ? "nota" : "nota alerta"}>{mensaje}</span>}
        {guia.rastreoTipo === "busqueda" && (
          <span className="nota">Aún no tenemos verificada su página de rastreo: te ayudamos a encontrarla.</span>
        )}
        {guia.digitoValido && guia.rastreoTipo !== "prellenado" && (
          <span className="nota">
            Su página te pedirá la guía <span className="mono">{guia.awb}</span>
            <button
              type="button"
              className="copiar"
              onClick={() => {
                navigator.clipboard?.writeText(guia.awb).then(() => setCopiado(true), () => {});
              }}
            >
              {copiado ? "¡Copiada!" : "Copiar"}
            </button>
          </span>
        )}
      </div>
      <a className="boton chico" href={guia.rastreoUrl} target="_blank" rel="noopener noreferrer">
        {guia.rastreoTipo === "busqueda" ? "Buscar su página de rastreo ↗" : "Abrir rastreo oficial ↗"}
      </a>
      {guia.prefijo === "139" && (
        <span className="nota">
          Si el rastreo no abre, entra a <a href="https://amcargo.aeromexico.com/" target="_blank" rel="noopener noreferrer">Aeroméxico Cargo</a> y elige “Rastrea tu guía”.
        </span>
      )}
      <span className="nota">Confirma el recinto con la aerolínea o tu agente antes de ir.</span>
    </div>
  );
}

// Guías con prefijos REALES de aerolíneas y número inventado (dígito verificador válido): sirven
// para probar la detección de aerolínea y el enlace a su rastreo. No son envíos de nadie, así que
// la página de la aerolínea dirá que no las encuentra.
const EJEMPLOS_AEROLINEA = [
  { awb: "139-48215764", aerolinea: "Aeroméxico" },
  { awb: "947-33059180", aerolinea: "DHL" },
  { awb: "406-71920343", aerolinea: "UPS" },
  { awb: "016-55604710", aerolinea: "United" },
  { awb: "131-20441761", aerolinea: "JAL" },
];

export default function BuscarCarga({
  ejemplos,
  inicial,
  preferirCelular,
}: {
  ejemplos: string[];
  preferirCelular?: boolean;
  /** Guía a consultar al abrir (p. ej. al volver desde el cobro con ?guia=). */
  inicial?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(inicial ?? "");
  const [res, setRes] = useState<Resultado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guiaSinCarga, setGuiaSinCarga] = useState<InfoGuia | null>(null);
  const [cargando, setCargando] = useState(() => puedeConsultar(inicial ?? ""));
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const [sugerencias, setSugerencias] = useState(false);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLInputElement>(null);
  const ultimaConsulta = useRef(0);

  // Al encontrar una carga, se lleva la vista a su tarjeta.
  useEffect(() => {
    if (res) resultadoRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }, [res]);

  // Si se abrió con una guía (?guia=), se consulta de una vez.
  useEffect(() => {
    if (inicial && puedeConsultar(inicial)) buscar(inicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicial]);

  async function buscar(texto: string) {
    const consulta = ++ultimaConsulta.current;
    setCargando(true);
    setError(null);
    setErrorPago(null);
    setRes(null);
    setGuiaSinCarga(null);
    try {
      const r = await fetch(`/api/cargas?q=${encodeURIComponent(texto)}`, { cache: "no-store" });
      const json = await r.json();
      if (consulta !== ultimaConsulta.current) return;
      if (!r.ok) {
        if (json.guia) setGuiaSinCarga(json.guia);
        throw new Error(json.error ?? "No se pudo buscar");
      }
      setRes(json);
    } catch (e) {
      if (consulta === ultimaConsulta.current) setError((e as Error).message);
    } finally {
      if (consulta === ultimaConsulta.current) setCargando(false);
    }
  }

  async function pagar(canal: "qr" | "push", telefono?: string) {
    if (!res || cargando) return;
    setErrorPago(null);
    setCargando(true);
    setError(null);
    try {
      const r = await fetch("/api/cobros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cargaId: res.carga.id, canal, telefono }),
      });
      const json = await r.json();
      if (r.status === 409 && json.paseFolio) return router.push(`/pase/${json.paseFolio}`);
      if ((r.status === 409 || r.status === 504) && json.cobroId) return router.push(`/cobro/${json.cobroId}`);
      if (!r.ok) throw new Error(json.error ?? "No se pudo generar el cobro");
      router.push(`/cobro/${json.id}`);
    } catch (e) {
      setErrorPago(e instanceof TypeError || e instanceof SyntaxError ? "Se perdió la conexión. Vuelve a consultar la guía antes de intentar otro pago." : (e as Error).message);
      setCargando(false);
    }
  }

  const c = res?.carga;
  const d = res?.desglose;
  const consultaInicial = !res && cargando && inicial === q;
  const compacta = !!res || consultaInicial;
  const elegir = (awb: string) => {
    setSugerencias(false);
    setQ(awb);
    buscar(awb);
  };

  return (
    <>
      <div className="buscador-portada" id="consulta">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cargando || !puedeConsultar(q)) return;
            setSugerencias(false);
            buscar(q);
          }}
        >
          <label htmlFor="guia">Guía aérea o pedimento</label>
          {/* Las guías de ejemplo solo aparecen como sugerencias mientras el buscador está activo. */}
          <div
            className="buscador-zona"
            onFocus={() => setSugerencias(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSugerencias(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSugerencias(false);
            }}
          >
            <div className="buscador">
              <div className="campo-con-icono">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input
                  ref={campoRef}
                  id="guia"
                  className="campo"
                  type="text"
                  value={q}
                  onChange={(e) => {
                    ultimaConsulta.current++;
                    setQ(e.target.value);
                    setGuiaSinCarga(null);
                    setError(null);
                    if (!res) setCargando(false);
                  }}
                  disabled={cargando && !!res}
                  onClick={() => setSugerencias(true)}
                  placeholder="Escribe tu número aquí"
                  autoComplete="off"
                  role="combobox"
                  aria-haspopup="dialog"
                  aria-expanded={sugerencias}
                  aria-controls="sugerencias-guia"
                />
              </div>
              <button className="boton" disabled={cargando || !puedeConsultar(q)}>
                {cargando && !res ? (
                  "Consultando…"
                ) : (
                  <>
                    Consultar guía
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </>
                )}
              </button>
            </div>

            {sugerencias && (
              <div id="sugerencias-guia" className="sugerencias" role="dialog" aria-label="Guías de ejemplo">
                <div className="sugerencias-titulo">Prueba con una guía de ejemplo</div>
                <div className="chips">
                  <span>Cobro demo:</span>
                  {ejemplos.map((awb) => (
                    <button
                      key={awb}
                      type="button"
                      className="chip"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => elegir(awb)}
                    >
                      {awb}
                    </button>
                  ))}
                </div>
                <div className="chips">
                  <span>Rastreo en aerolínea:</span>
                  {EJEMPLOS_AEROLINEA.map(({ awb, aerolinea }) => (
                    <button
                      key={awb}
                      type="button"
                      className="chip"
                      title={`Guía de ejemplo con prefijo de ${aerolinea}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => elegir(awb)}
                    >
                      {awb} <small>{aerolinea}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </form>
        {error && !guiaSinCarga?.aerolinea && (
          <p role="alert" className="error" style={{ marginBottom: 0 }}>
            {error}
          </p>
        )}
        {guiaSinCarga?.aerolinea && <TarjetaAerolinea guia={guiaSinCarga} mensaje={error ?? undefined} />}
      </div>

      <div ref={resultadoRef} className={compacta ? "vista-carga" : "vista-portada"}>
        <ViewTransition name="escena-carga">
          <Escena
            portada
            compacta={compacta}
            etapa={res ? (res.seguimiento.retirado ? "liberada" : res.seguimiento.bloqueo ? "bloqueada" : res.paseFolio ? "pagada" : "encontrada") : cargando ? "buscando" : "inicio"}
            alPicarCaja={!compacta ? () => {
              campoRef.current?.focus({ preventScroll: true });
              campoRef.current?.scrollIntoView({ block: "center" });
            } : undefined}
          />
        </ViewTransition>
      </div>
      {consultaInicial && <div className="reserva-consulta" aria-hidden="true" />}
      {c && d && res && (
        <div className="contenedor medio resultado">
          <div className="tarjeta columna">
            <Pasos actual={res.paseFolio ? 3 : 1} />

            <div className="carga-cabeza">
              <div>
                <h2>
                  AWB <ViewTransition name="guia-carga"><span className="mono">{c.awb}</span></ViewTransition>
                </h2>
                <div className="ubicacion">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
                  </svg>
                  <span>
                    <strong>{c.aeropuerto.codigo}</strong> · {c.aeropuerto.nombre}
                  </span>
                </div>
                <div className="nota-demo">Carga y recinto ficticios, solo para la demo.</div>
              </div>
              {res.paseFolio ? (
                <span className="pildora pagado">{res.seguimiento.retirado ? "RETIRADA" : "PAGADA"}</span>
              ) : res.seguimiento.pendiente ? (
                <span className="insignia neutra">EN CURSO</span>
              ) : (
                <span className="pildora pendiente">POR PAGAR</span>
              )}
            </div>

            {res.seguimiento.bloqueo && !res.seguimiento.retirado && (
              <div className="aviso">Salida bloqueada · {res.seguimiento.bloqueo}. Pagar no elimina el bloqueo.</div>
            )}
            {res.paseFolio && (
              <Link className="boton grande ancho" href={`/pase/${res.paseFolio}`} prefetch={false}>
                {res.seguimiento.retirado ? "Ver comprobante de retiro" : "Ver pase de salida"}
              </Link>
            )}
            {res.paseFolio && <LineaTiempo datos={res.seguimiento} />}
            {!res.paseFolio && (
              <FormaPago monto={res.montoCobrado} modo={res.modo} activo={res.seguimiento.pendiente}
                enviando={cargando} error={errorPago} enviar={pagar} limpiar={() => setErrorPago(null)}
                inicial={preferirCelular ? "push" : "qr"} demo={res.montoCobrado !== d.total} />
            )}
            <details className="mas-datos">
              <summary>Detalles de la carga</summary>
              <div className="datos">
                {c.hawb && <Dato t="HAWB" v={c.hawb} mono />}
                {c.pedimento && <Dato t="Pedimento" v={c.pedimento} mono />}
                <Dato t="Mercancía" v={c.descripcion} />
                <Dato t="Consignatario" v={c.consignatario} />
                <Dato t="Piezas · peso" v={`${c.piezas} pz · ${c.pesoKg.toLocaleString("es-MX")} kg`} />
                <Dato t="Ingreso" v={new Date(res.fechaIngreso).toLocaleDateString("es-MX")} />
              </div>
            </details>

            {res.guia && !res.guia.demo && <TarjetaAerolinea guia={res.guia} />}

            <details className="mas-datos tarifas">
              <summary>{res.montoCobrado !== d.total ? "Ver tarifas de ejemplo" : "Desglose de tarifas"} · {mxn(d.total)}</summary>
              <div className="desglose">
              <table>
                <tbody>
                  {d.lineas.map((l) => (
                    <tr key={l.concepto}>
                      <td>
                        {l.concepto}
                        <br />
                        <small>{l.detalle}</small>
                      </td>
                      <td className="num">{mxn(l.importe)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>IVA 16%</td>
                    <td className="num">{mxn(d.iva)}</td>
                  </tr>
                  <tr className="total">
                    <td>Total de tarifas</td>
                    <td className="num">{mxn(d.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            </details>
            {!res.paseFolio && <LineaTiempo datos={res.seguimiento} />}
          </div>
        </div>
      )}
    </>
  );
}

function Dato({ t, v, mono }: { t: string; v: string; mono?: boolean }) {
  return (
    <div className="dato">
      <small>{t}</small>
      <strong className={mono ? "mono" : undefined}>{v}</strong>
    </div>
  );
}
