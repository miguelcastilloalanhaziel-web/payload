import { cargaPorId, RECINTO } from "@/lib/cargas";
import { verificarPase } from "@/lib/pases";
import Escena from "../Escena";
import Confirmar from "./Confirmar";
import Actualizar from "../Actualizar";
import { fechaLocal } from "@/lib/fechas";

const Paloma = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const Tache = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export default async function Caseta({ searchParams }: { searchParams: Promise<{ t?: string; registro?: string; revisar?: string }> }) {
  const { t, registro, revisar } = await searchParams;

  if (!t) {
    return (
      <div className="pagina">
        <div className="contenedor angosto">
          <h1>Caseta de salida</h1>
          <p className="sub">
            Escanea el QR del pase con la cámara del celular: se abre esta pantalla con el resultado.
            También puedes escribir el folio impreso (PL-XXXXXXXX) o pegar el código del QR.
          </p>
          <div className="tarjeta">
            <form method="get">
              <label htmlFor="t" style={{ display: "block", fontWeight: 700, fontSize: "0.92rem", marginBottom: 8 }}>
                Folio o código del pase
              </label>
              <div className="buscador">
                <input id="t" className="campo" type="text" name="t" placeholder="PL-XXXXXXXX" autoComplete="off" />
                <button className="boton">Verificar pase</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  let entrada = typeof t === "string" ? t.trim() : "";
  if (/^https?:\/\//i.test(entrada)) {
    try {
      const url = new URL(entrada);
      entrada = url.pathname === "/caseta" ? url.searchParams.get("t") ?? "" : "";
    } catch { entrada = ""; }
  }
  const v = await verificarPase(entrada);
  const carga = v.pase ? cargaPorId(v.pase.cargaId) : undefined;
  const liberado = v.estado === "LIBERADO";
  const salida = v.estado === "NO_LIBERADO" ? v.salida : undefined;
  const registrada = salida && salida.registro === registro;
  const fallidas = v.validaciones?.validaciones.filter((x) => !x.ok) ?? [];

  return (
    <div className="pagina">
      <div className="contenedor angosto columna">
        <div className="tarjeta caseta-tarjeta" style={{ margin: 0 }}>
          <div className={`veredicto ${registrada ? "registrada" : liberado ? "liberado" : "no-liberado"}`} role="status">
            <span className="titulo-veredicto">
              <span className="icono">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {liberado || registrada ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M7 7l10 10M17 7L7 17" />}
                </svg>
              </span>
              {registrada ? "SALIDA REGISTRADA" : salida ? "PASE YA UTILIZADO" : liberado ? "LIBERADO" : "NO LIBERADO"}
            </span>
            {v.pase && (
              <small>
                AWB <span className="mono">{v.pase.awb}</span>
              </small>
            )}
            {!v.pase && v.estado === "NO_LIBERADO" && <small>{v.motivo}</small>}
          </div>

          {salida ? (
            <div className="centro retiro">
              <strong>Retiro registrado el {fechaLocal(salida.retiradaEn)} · CDMX</strong>
              <p>El pase quedó utilizado. No se permite otra salida.</p>
            </div>
          ) : v.pase ? (
            <ul className="lista-revision">
              <li>
                <span className="marca-ok"><Paloma /></span>
                <div>Pago confirmado</div>
              </li>
              <li>
                <span className="marca-ok"><Paloma /></span>
                <div>Pase auténtico</div>
              </li>
              {v.validaciones ? (
                v.validaciones.validaciones.map((x) => (
                  <li key={x.nombre}>
                    <span className={x.ok ? "marca-ok" : "marca-mal"}>{x.ok ? <Paloma /> : <Tache />}</span>
                    <div>
                      {x.nombre}
                      {!x.ok && x.detalle && <small>{x.detalle}</small>}
                    </div>
                  </li>
                ))
              ) : (
                <li>
                  <span className="marca-mal"><Tache /></span>
                  <div>
                    Liberación del recinto
                    {v.estado === "NO_LIBERADO" && <small>{v.motivo}</small>}
                  </div>
                </li>
              )}
            </ul>
          ) : (
            <p className="centro sub" style={{ margin: "18px 8px 6px" }}>
              Verifica que el QR esté completo o captura el folio impreso.
            </p>
          )}
        </div>

        {liberado && (
          <>
            <Actualizar segundos={8} />
            {revisar && <p role="alert" className="error">No se confirmó el retiro. Consulta el panel antes de permitir la salida.</p>}
            <Confirmar key={v.pase.folio} token={v.pase.token} awb={v.pase.awb} />
          </>
        )}
        {v.pase && <Escena etapa={salida ? "liberada" : liberado ? "pagada" : "bloqueada"} compacta />}

        {v.pase && (
          <p className="sub" style={{ margin: 0, fontSize: "0.85rem" }}>
            El pago por sí solo no autoriza la salida: también deben cumplirse las validaciones del recinto.
            {v.validaciones?.fuente === "demo" && " En esta demo provienen de datos ficticios."}
          </p>
        )}

        {v.pase && (
          <div className="tarjeta datos" style={{ margin: 0 }}>
            <div className="dato"><small>Folio</small><strong className="mono">{v.pase.folio}</strong></div>
            <div className="dato"><small>AWB</small><strong className="mono">{v.pase.awb}</strong></div>
            {carga && <div className="dato"><small>Aeropuerto</small><strong>{carga.aeropuerto.codigo} · {carga.aeropuerto.nombre}</strong></div>}
            {carga && <div className="dato"><small>Mercancía</small><strong>{carga.descripcion} · {carga.piezas} pz</strong></div>}
            {carga && <div className="dato"><small>Consignatario</small><strong>{carga.consignatario}</strong></div>}
          </div>
        )}

        {v.pase && !liberado && !salida && (
          <details className="apoyo">
            <summary className="boton oscuro ancho">Solicitar apoyo al recinto</summary>
            <div className="tarjeta plana" style={{ margin: 0 }}>
              <h2 style={{ fontSize: "1.05rem" }}>Qué hacer</h2>
              <ol className="instrucciones">
                <li>
                  <span>No liberes la carga: el pago está confirmado, pero el recinto aún no autoriza la salida.</span>
                </li>
                <li>
                  <span>
                    Envía al operador a la ventanilla de {RECINTO.nombre} con el folio{" "}
                    <strong className="mono">{v.pase.folio}</strong> y la guía{" "}
                    <strong className="mono">{v.pase.awb}</strong>.
                  </span>
                </li>
                <li>
                  <span>
                    Motivo a revisar:{" "}
                    <strong>
                      {fallidas.map((x) => x.detalle ?? x.nombre).join(" · ") || (v.estado === "NO_LIBERADO" ? v.motivo : "")}
                    </strong>
                    .
                  </span>
                </li>
                <li>
                  <span>Cuando el recinto lo resuelva, vuelve a escanear el mismo pase: no hay que pagar otra vez.</span>
                </li>
              </ol>
            </div>
          </details>
        )}

        <a className="boton claro ancho" href="/caseta">Verificar otro pase</a>
      </div>
    </div>
  );
}
