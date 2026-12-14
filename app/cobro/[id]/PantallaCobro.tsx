"use client";

import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Escena from "../../Escena";
import { startTransition, ViewTransition, useEffect, useState } from "react";
import type { CobroPublico } from "@/lib/cobros";
import Pasos from "../../Pasos";

const mxn = (c: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(c / 100);

export default function PantallaCobro({ inicial, horaInicial }: { inicial: CobroPublico; horaInicial: number }) {
  const router = useRouter();
  const [cobro, setCobro] = useState(inicial);
  const [ahora, setAhora] = useState(horaInicial);
  const [simulando, setSimulando] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sinConexion, desconectado] = useState(false);
  const celular = cobro.canal === "push";
  const restante = Math.max(0, cobro.expiraEn - ahora);
  const expirado = cobro.estado === "EXPIRADO" || (cobro.estado === "PENDIENTE" && restante === 0);
  const pendiente = cobro.estado === "PENDIENTE" && !expirado;

  // Consulta el estado cada 2 s mientras esté pendiente.
  useEffect(() => {
    if (cobro.estado !== "PENDIENTE") return;
    let leyendo = false;
    const control = new AbortController();
    const actualizar = async () => {
      if (leyendo || document.hidden) return;
      leyendo = true;
      try {
        const r = await fetch(`/api/cobros/${cobro.id}`, {
          cache: "no-store", signal: AbortSignal.any([control.signal, AbortSignal.timeout(8000)]),
        });
        if (!r.ok) throw new Error();
        const siguiente: CobroPublico = await r.json();
        if (control.signal.aborted) return;
        desconectado(false);
        startTransition(() => setCobro(siguiente));
      } catch {
        if (!control.signal.aborted) desconectado(true);
      } finally {
        leyendo = false;
      }
    };
    const t = setInterval(actualizar, 2000);
    document.addEventListener("visibilitychange", actualizar);
    window.addEventListener("online", actualizar);
    return () => {
      control.abort();
      clearInterval(t);
      document.removeEventListener("visibilitychange", actualizar);
      window.removeEventListener("online", actualizar);
    };
  }, [cobro.id, cobro.estado]);

  useEffect(() => {
    const inicio = Date.now();
    const t = setInterval(() => setAhora(horaInicial + Date.now() - inicio), 1000);
    return () => clearInterval(t);
  }, [horaInicial]);

  // Al confirmarse el pago, se muestra la palomita un momento y se abre el pase.
  useEffect(() => {
    if (cobro.estado === "PAGADO" && cobro.paseFolio) {
      const t = setTimeout(() => router.replace(`/pase/${cobro.paseFolio}`), 1400);
      return () => clearTimeout(t);
    }
  }, [cobro.estado, cobro.paseFolio, router]);

  /** Lee el mensaje de error de la respuesta, aunque no venga en JSON. */
  const mensajeDe = async (r: Response, porDefecto: string) =>
    ((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? porDefecto;

  async function simularPago() {
    setSimulando(true);
    setError(null);
    try {
      const r = await fetch("/api/dev/simular-pago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cobroId: cobro.id }),
      });
      if (!r.ok) setError(await mensajeDe(r, "No se pudo simular el pago"));
    } catch {
      setError("Sin conexión: no se pudo simular el pago. Intenta de nuevo.");
    } finally {
      setSimulando(false);
    }
  }

  async function nuevoCobro() {
    setGenerando(true);
    setError(null);
    try {
      const r = await fetch("/api/cobros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cargaId: cobro.cargaId, canal: "qr" }),
      });
      const json = await r.json();
      if (json.paseFolio) return router.replace(`/pase/${json.paseFolio}`);
      if (json.cobroId) return router.replace(`/cobro/${json.cobroId}`);
      if (!r.ok) return setError(json.error ?? "No se pudo generar un nuevo cobro");
      router.push(`/cobro/${json.id}`);
    } catch {
      setError("Sin conexión: no se pudo generar un nuevo cobro. Intenta de nuevo.");
    } finally {
      setGenerando(false);
    }
  }

  const min = Math.floor(restante / 60000);
  const seg = Math.floor((restante % 60000) / 1000).toString().padStart(2, "0");

  const volver = `/?guia=${encodeURIComponent(cobro.awb)}`;

  return (
    <div className="pagina pagina-cobro">
      <div className="contenedor medio">
        <Pasos actual={cobro.estado === "PAGADO" ? 3 : 2} />

        <div className="resumen-cobro">
          <ViewTransition name="escena-carga">
            <Escena compacta etapa={cobro.estado === "PAGADO" ? "pagada" : "encontrada"} />
          </ViewTransition>
          <div>AWB <ViewTransition name="guia-carga"><span className="mono">{cobro.awb}</span></ViewTransition></div>
        </div>

        {!cobro.simulado && cobro.montoCobrado !== cobro.montoTotal && (
          <div className="centro" style={{ marginBottom: 14 }}>
            <span className="insignia neutra">Demo · Cobro real de {mxn(cobro.montoCobrado)} MXN</span>
          </div>
        )}

        <ViewTransition>
        <div className="tarjeta">
          {cobro.estado === "PAGADO" ? (
            <div className="columna centro" role="status" style={{ padding: "12px 0" }}>
              <div className="check">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <h1 style={{ margin: 0 }}>¡Pago recibido!</h1>
              <p className="sub" style={{ margin: 0 }}>Estamos emitiendo tu pase de salida…</p>
            </div>
          ) : expirado ? (
            <div key="expirado" className="columna">
              <div className="expirado">
                <div className="icono-reloj">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </div>
                <h2>El tiempo para pagar terminó</h2>
                <p>Si ya pagaste, consulta tu guía antes de volver a pagar. Para otro intento, espera 30 segundos.</p>
              </div>
              {celular ? (
                <Link className="boton grande ancho" href={volver + "&metodo=push"}>Revisar celular y solicitar de nuevo</Link>
              ) : <button className="boton grande ancho" onClick={nuevoCobro} disabled={generando}>
                {generando ? "Generando…" : "Generar nuevo cobro"}
              </button>}
              <a className="enlace-simple centro" href={volver}>Volver a consultar</a>
            </div>
          ) : (
            <div className="cobro-rejilla">
              <div className="lado-qr">
                <div className="etiqueta">Total a pagar</div>
                <div className="monto-grande">{mxn(cobro.montoCobrado)} <span style={{ fontSize: "0.45em", letterSpacing: 0 }}>MXN</span></div>
                {cobro.sinConfirmar ? (
                  <div className="aviso">pey aún no confirmó la solicitud. Evita generar otro cobro.</div>
                ) : celular ? (
                  <div className="notificacion-banco">
                    <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden="true">
                      <rect x="12" y="3" width="28" height="46" rx="6" stroke="currentColor" strokeWidth="2.5" />
                      <path d="M23 43h6M22 8h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      <rect x="18" y="15" width="32" height="21" rx="6" fill="var(--acento)" />
                      <path d="M25 23h18M25 28h10" stroke="white" strokeWidth="2.3" strokeLinecap="round" />
                    </svg>
                    <span>Solicitud enviada</span>
                    <strong>••• ••• {cobro.telefonoFinal}</strong>
                  </div>
                ) : cobro.qrString ? (
                  <div className="qr-caja">
                    <QRCodeSVG value={cobro.qrString} size={232} level="M" marginSize={4} title="Cobro CoDi" />
                  </div>
                ) : <p>QR no disponible. Consulta al recinto.</p>}
                <div className="referencia-pago">Ref. {cobro.numRef} · CoDi {celular ? "celular" : "QR"}</div>
              </div>

              <div className="lado-pasos">
                <h2>{cobro.sinConfirmar ? "Verificando solicitud" : celular ? "Abre tu app bancaria" : "Escanea con CoDi"}</h2>
                {cobro.sinConfirmar ? <p>Si ya autorizaste el pago, espera la confirmación. Si tienes dudas, contacta al recinto con tu referencia.</p> : (
                  <ol className="instrucciones">
                    <li>{celular ? "Busca la solicitud en CoDi." : "Abre CoDi en tu app bancaria y escanea el QR."}</li>
                    <li>Revisa el destinatario, la guía y el importe.</li>
                    <li>Autoriza y vuelve aquí para ver tu pase.</li>
                  </ol>
                )}
                <div className="estado-espera">
                  <span role="status"><span className="girando" aria-hidden="true" />
                    {sinConexion ? "Reconectando…" : cobro.sinConfirmar ? "Verificando…" : "Esperando pago"}
                  </span>
                  <strong aria-label={`Quedan ${min} minutos ${seg} segundos`}>
                    {String(min).padStart(2, "0")}:{seg}
                  </strong>
                </div>
                {sinConexion && <p className="aviso">No pudimos actualizar el estado. Si ya pagaste, evita repetirlo.</p>}
                {celular && !cobro.sinConfirmar && (
                  <details className="mas-datos ayuda-push">
                    <summary>¿No llegó la notificación?</summary>
                    <p>Comprueba los últimos cuatro dígitos y revisa las solicitudes CoDi en tu banco. Si no pagaste y la solicitud vence, podrás cambiar de método.</p>
                  </details>
                )}

                {cobro.simulado && pendiente && (
                  <button className="boton claro ancho" style={{ marginTop: 14 }} onClick={simularPago} disabled={simulando}>
                    {simulando ? "Simulando…" : "Simular pago (solo pruebas)"}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && <p className="error" style={{ margin: "16px 0 0" }}>{error}</p>}
        </div>
        </ViewTransition>

        {!expirado && cobro.estado !== "PAGADO" && (
          <p className="centro sub" style={{ fontSize: "0.9rem" }}>
            Tu pase aparecerá aquí al confirmarse el pago.{" "}
            <Link href={volver}>Volver</Link>
          </p>
        )}
      </div>
    </div>
  );
}
