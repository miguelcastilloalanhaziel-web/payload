"use client";

import { useEffect, useRef, useState } from "react";
import Escena from "./Escena";

const pasos = [
  ["Consulta", "Encuentra tu carga.", "Escribe tu guía aérea, HAWB o pedimento para ver el desglose de almacenaje y maniobras.", "inicio"],
  ["Pago", "Paga con CoDi.", "Escanea el QR con tu app bancaria o recibe la solicitud de cobro en tu celular.", "encontrada"],
  ["Pase", "Recibe tu pase.", "Al confirmarse el pago, tendrás tu pase de salida con QR y el comprobante.", "pagada"],
  ["Caseta", "Presenta el QR.", "En la caseta verifican el pago y la autorización del recinto antes de liberar la carga.", "liberada"],
] as const;

export default function Recorrido() {
  const zona = useRef<HTMLDivElement>(null);
  const [paso, cambiar] = useState(0);
  const [fijo, fijar] = useState(false);

  useEffect(() => {
    const el = zona.current!;
    const panel = el.firstElementChild as HTMLElement;
    const media = matchMedia("(prefers-reduced-motion: no-preference)");
    const medir = () => fijar(media.matches && panel.offsetHeight + 90 < innerHeight);
    const tamano = new ResizeObserver(medir);
    tamano.observe(panel);
    media.addEventListener("change", medir);
    window.addEventListener("resize", medir);
    const entrada = new IntersectionObserver((items) => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add("visible");
        entrada.unobserve(item.target);
      }
    });
    document.querySelectorAll("#como-funciona .revelar").forEach((item) => entrada.observe(item));
    return () => {
      entrada.disconnect();
      tamano.disconnect();
      media.removeEventListener("change", medir);
      window.removeEventListener("resize", medir);
    };
  }, []);

  useEffect(() => {
    if (!fijo) return;
    const el = zona.current!;
    const panel = el.firstElementChild as HTMLElement;
    let frame = 0;
    function actualizar() {
      frame = 0;
      const avance = (80 - el.getBoundingClientRect().top) / (el.offsetHeight - panel.offsetHeight);
      cambiar(Math.max(0, Math.min(3, Math.round(avance * 3))));
    }
    function desplazar() {
      if (!frame) frame = requestAnimationFrame(actualizar);
    }
    actualizar();
    window.addEventListener("scroll", desplazar, { passive: true });
    window.addEventListener("resize", desplazar);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", desplazar);
      window.removeEventListener("resize", desplazar);
    };
  }, [fijo]);

  function seleccionar(i: number) {
    const el = zona.current!;
    if (!fijo) return cambiar(i);
    const recorrido = el.offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight;
    window.scrollBy({ top: el.getBoundingClientRect().top - 80 + recorrido * i / 3, behavior: "instant" });
    cambiar(i);
  }

  return (
    <div ref={zona} className={fijo ? "recorrido fijo" : "recorrido"}>
      <div className="guia-pasos">
        <div className="revelar">
          <h2 className="titulo">Un paso a la vez.</h2>
          <p className="sub centro">Consulta, paga con CoDi y recibe tu pase.</p>
        </div>
        <div className="selector" role="group" aria-label="Pasos para retirar tu carga">
          {pasos.map(([nombre], i) => (
            <button key={nombre} type="button" aria-pressed={paso === i} onClick={() => seleccionar(i)}>
              {nombre}
            </button>
          ))}
        </div>
        <div className="explicacion">
          <Escena etapa={pasos[paso][3]} />
          <div className="relato" aria-live="polite">
            {pasos.map(([nombre, titulo, texto], i) => (
              <div key={nombre} aria-hidden={paso !== i}>
                <span>0{i + 1} / 04</span>
                <h3>{titulo}</h3>
                <p>{texto}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}