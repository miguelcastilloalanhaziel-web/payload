"use client";

import { useState } from "react";
import Link from "next/link";
import { celularMX } from "@/lib/celular";
import { formatoMXN } from "@/lib/dinero";
import type { Canal } from "@/lib/tipos";
import type { Modo } from "@/lib/config";
import type { Seguimiento } from "@/lib/seguimiento";

const canales = [
  { id: "qr", nombre: "Código QR", icono: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3M14 21h3M21 21h.01" },
  { id: "push", nombre: "Mi celular", icono: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM10 5h4M11 19h2" },
] as const;

interface Props {
  monto: number;
  modo: Modo;
  activo: Seguimiento["pendiente"];
  enviando: boolean;
  error: string | null;
  enviar: (canal: Canal, telefono?: string) => void;
  limpiar: () => void;
  demo: boolean;
  inicial?: Canal;
}

export default function FormaPago({ monto, modo, activo, enviando, error, enviar, limpiar, demo, inicial = "qr" }: Props) {
  const [canal, elegir] = useState<Canal>(inicial);
  const [telefono, escribir] = useState("");
  const [validar, revisar] = useState(false);
  const numero = celularMX(telefono);
  const celular = canal === "push";
  const invalido = validar && celular && !numero;
  return (
    <section className="forma-pago" aria-label="Pago con CoDi">
      <div className="importe-codi">
        <div>
          <span>{modo === "SIMULADO" ? "Pago simulado" : demo ? "Demo · Cobro real" : "Importe a pagar"}</span>
          <strong>{formatoMXN(monto)} <small>MXN</small></strong>
        </div>
        <span>CoDi · Sin comisión</span>
      </div>
      {modo === "SIN_CONFIGURAR" ? <p role="alert">El recinto aún no habilita los cobros.</p> :
        activo ? (
          <div className="cobro-activo">
            <p>{activo.verificando ? "Estamos verificando tu solicitud." : activo.canal === "qr"
              ? "Ya tienes un QR vigente para esta guía." : "Ya hay una solicitud al celular para esta guía."} Puedes consultarla sin generar otro cobro.</p>
            <Link className="boton grande ancho" prefetch={false} href={`/cobro/${activo.id}`}>Ver cobro en curso →</Link>
          </div>
        ) : (
          <form onSubmit={e => {
            e.preventDefault();
            if (enviando) return;
            if (celular && !numero) {
              revisar(true);
              e.currentTarget.querySelector<HTMLInputElement>("input[type=tel]")?.focus();
              return;
            }
            enviar(canal, celular ? numero : undefined);
          }}>
            <fieldset className="metodos" disabled={enviando}>
              <legend>¿Cómo quieres pagar?</legend>
              <div className="opciones-pago">
                {canales.map(c => (
                  <label key={c.id}>
                    <input type="radio" name="metodo" value={c.id} checked={canal === c.id}
                      onChange={() => { elegir(c.id); revisar(false); limpiar(); }} />
                    <span>
                      <svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" fill="none" strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                        <path d={c.icono} />
                      </svg>
                      {c.nombre}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="detalle-metodo" key={canal}>
              {celular ? (
                <>
                  <label htmlFor="celular">Celular vinculado a CoDi</label>
                  <div className="celular-mx">
                    <span>+52</span>
                    <input id="celular" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="55 1234 5678"
                      disabled={enviando} value={telefono} maxLength={24} aria-invalid={invalido}
                      aria-describedby="ayuda-celular" onChange={e => {
                        const texto = e.target.value;
                        escribir(celularMX(texto) || texto.replace(/^\+52\s*/, ""));
                        revisar(false);
                        limpiar();
                      }} />
                  </div>
                  <p id="ayuda-celular" role={invalido ? "alert" : undefined}>
                    {invalido ? "Escribe los 10 dígitos de tu celular mexicano." : "Recibe la solicitud en tu app bancaria y autorízala ahí."}
                  </p>
                </>
              ) : <p>Escanea el QR desde la app de tu banco en otro dispositivo.</p>}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="boton grande ancho" disabled={enviando}>
              {enviando ? (celular ? "Enviando solicitud…" : "Generando QR…") :
                (celular ? "Solicitar al celular" : "Generar QR") + " · " + formatoMXN(monto)}
            </button>
          </form>
        )}
    </section>
  );
}
