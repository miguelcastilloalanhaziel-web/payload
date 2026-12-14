import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { cargaPorId, RECINTO } from "@/lib/cargas";
import { formatoMXN } from "@/lib/dinero";
import { leerPase } from "@/lib/pases";
import Escena from "../../Escena";
import Pasos from "../../Pasos";
import QrPase from "./QrPase";
import LineaTiempo from "../../LineaTiempo";
import Actualizar from "../../Actualizar";
import { seguimiento } from "@/lib/seguimiento";
import { fechaLocal } from "@/lib/fechas";

export default async function PaginaPase({ params }: { params: Promise<{ folio: string }> }) {
  const { folio } = await params;
  const pase = await leerPase(folio);
  if (!pase) notFound();
  const carga = cargaPorId(pase.cargaId);
  if (!carga) notFound();
  const estado = await seguimiento(carga, pase);
  const retiro = estado.retirado;
  const fecha = (ms: number) =>
    new Date(ms).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

  return (
    <div className="pagina">
      <div className="contenedor medio">
        <Pasos actual={3} />
        {!retiro && <Actualizar segundos={8} />}
        <h1 className="centro" style={{ marginBottom: 4 }}>{retiro ? "Carga retirada" : "Pase de salida"}</h1>
        <p className="sub centro">{RECINTO.nombre}</p>
        <ViewTransition name="escena-carga">
          <Escena etapa={retiro ? "liberada" : estado.bloqueo ? "bloqueada" : "pagada"} compacta />
        </ViewTransition>

        <div className="pase">
          <div className="pase-cuerpo">
            <div className="pase-qr">
              <span className="insignia">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Pago confirmado
              </span>
              <div>
                {retiro ? (
                  <div className="sello-retiro"><strong>Pase utilizado</strong>{fechaLocal(retiro)} · CDMX</div>
                ) : <QrPase token={pase.token} />}
              </div>
            </div>
            <div className="pase-datos">
              <div>
                <small>Folio</small>
                <strong className="mono">{pase.folio}</strong>
              </div>
              <div>
                <small>AWB</small>
                <ViewTransition name="guia-carga"><strong className="mono">{pase.awb}</strong></ViewTransition>
              </div>
              {carga && (
                <div>
                  <small>Aeropuerto</small>
                  <strong style={{ fontSize: "1.05rem" }}>
                    {carga.aeropuerto.codigo} · {carga.aeropuerto.nombre}
                  </strong>
                </div>
              )}
            </div>
          </div>

          <div className="pase-pie">{retiro ? "Salida registrada · Este pase ya no permite otro retiro" : estado.bloqueo ? "Salida bloqueada · Consulta al recinto" : "Muestra este QR en caseta"}</div>

          <details className="pase-extra mas-datos">
            <summary>Comprobante del pago</summary>
            <div className="datos">
              {carga?.hawb && <Dato t="HAWB" v={carga.hawb} mono />}
              {carga?.pedimento && <Dato t="Pedimento" v={carga.pedimento} mono />}
              {carga && <Dato t="Mercancía" v={`${carga.descripcion} · ${carga.piezas} pz`} />}
              <Dato t="Monto pagado" v={formatoMXN(pase.montoPagado)} />
              <Dato t="Pagado con" v={pase.canal === "qr" ? "CoDi · QR" : "CoDi · celular"} />
              <Dato t="Fecha de pago" v={fecha(pase.pagadoEn)} />
              {pase.trackingKey && <Dato t="Clave de rastreo" v={pase.trackingKey} mono />}
              {pase.numRef && <Dato t="Referencia" v={pase.numRef} mono />}
            </div>
          </details>
        </div>

        {estado.bloqueo && !retiro && (
          <p className="aviso" style={{ marginTop: 16 }}>
            Atención: la carga tiene un bloqueo vigente ({estado.bloqueo}). La caseta no la liberará hasta que se resuelva.
          </p>
        )}
        {pase.simulado && (
          <p className="aviso" style={{ marginTop: 16 }}>
            Pase generado en modo simulado (sin pago real).
          </p>
        )}
        <div className="tarjeta historial-pase"><LineaTiempo datos={estado} /></div>
      </div>
    </div>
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
