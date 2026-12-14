"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import Logo from "./Logo";

const descripciones = {
  inicio: "Caja en el recinto, lista para consultar la guía.",
  buscando: "Consultando la guía de la carga.",
  encontrada: "Guía encontrada. La caja avanza hacia la salida.",
  pagada: "Pago confirmado. La caja espera la verificación en caseta.",
  liberada: "Carga liberada. La caja cruza la salida.",
  bloqueada: "Carga detenida. Falta la autorización del recinto.",
};
export type EtapaEscena = keyof typeof descripciones;

export default function Escena({ etapa, compacta, alPicarCaja, portada = false }: {
  etapa: EtapaEscena;
  compacta?: boolean;
  alPicarCaja?: () => void;
  portada?: boolean;
}) {
  const nodo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = nodo.current;
    if (!el || !portada || compacta) return;
    const media = matchMedia("(min-width: 761px) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let x = 0, y = 0, frame = 0;
    function dibujar() {
      frame = 0;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      el.style.setProperty("--dx", x + "px");
      el.style.setProperty("--dy", (y - Math.min(6, scrollY / 70)) + "px");
    }
    function mover(e: Event) {
      if (e instanceof PointerEvent) {
        x = (e.clientX / innerWidth - 0.5) * 16;
        y = (e.clientY / innerHeight - 0.5) * 8;
      }
      if (!frame) frame = requestAnimationFrame(dibujar);
    }
    function limpiar() {
      removeEventListener("pointermove", mover);
      removeEventListener("scroll", mover);
      cancelAnimationFrame(frame);
      frame = 0;
      el?.style.removeProperty("--dx");
      el?.style.removeProperty("--dy");
    }
    function activar() {
      limpiar();
      if (!media.matches) return;
      addEventListener("pointermove", mover, { passive: true });
      addEventListener("scroll", mover, { passive: true });
    }
    activar();
    media.addEventListener("change", activar);
    return () => { limpiar(); media.removeEventListener("change", activar); };
  }, [portada, compacta]);

  const caja = (
    <>
      <Image src="/escena/caja.png" alt="" width={1536} height={1024} preload={portada && !compacta}
        sizes={compacta ? "220px" : "(max-width: 760px) 58vw, (max-width: 1500px) 39vw, 585px"} />
      <Logo />
      {etapa === "buscando" && <span className="lector" />}
    </>
  );
  return (
    <div ref={nodo} className={`escena escena-${etapa}${compacta ? " compacta" : ""}`}>
      <span className="sr-only" role="img" aria-label={descripciones[etapa]} />
      <div className="estudio">
        <Image src="/escena/fondo.webp" alt="" fill sizes={compacta ? "520px" : "100vw"} />
      </div>
      <div className="maqueta">
        <div className="salida" aria-hidden="true">
          <Image src="/escena/puerta.png" alt="" width={1312} height={1199}
            sizes={compacta ? "112px" : "(max-width: 760px) 28vw, 19vw"} loading={portada ? "eager" : "lazy"} />
          {etapa === "bloqueada" && <span className="alto">×</span>}
        </div>
        <svg className="ruta" aria-hidden="true" viewBox="0 0 1000 320" fill="none">
          <path d="M-300 345 C 0 307 215 264 396 245 S 710 222 683 194 S 766 175 787 157" pathLength="1" />
          <path d="M-300 345 C 0 307 215 264 396 245 S 710 222 683 194 S 766 175 787 157" pathLength="1" />
        </svg>
        <div className="trayecto">
          {alPicarCaja ? (
            <button type="button" className="bulto" aria-label="Escribir mi guía" onClick={alPicarCaja}>{caja}</button>
          ) : <div className="bulto">{caja}</div>}
        </div>
      </div>
    </div>
  );
}
