"use client";

import { useEffect, useRef } from "react";
import { formatoMXN } from "@/lib/dinero";

export default function Contador({ valor, moneda }: { valor: number; moneda?: boolean }) {
  const numero = useRef<HTMLSpanElement>(null);
  const texto = moneda ? formatoMXN(valor) : String(valor);
  useEffect(() => {
    const el = numero.current!;
    if (!valor || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const inicio = performance.now();
    let frame: number;
    function actualizar(t: number) {
      const p = Math.min(1, Math.max(0, (t - inicio) / 650));
      const n = Math.round(valor * (1 - (1 - p) ** 3));
      el.textContent = moneda ? formatoMXN(n) : String(n);
      if (p < 1) frame = requestAnimationFrame(actualizar);
    }
    frame = requestAnimationFrame(actualizar);
    return () => cancelAnimationFrame(frame);
  }, [valor, moneda]);
  return <strong><span className="sr-only">{texto}</span><span aria-hidden="true" ref={numero}>{texto}</span></strong>;
}
