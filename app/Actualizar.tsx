"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Actualizar({ segundos = 12 }: { segundos?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = window.setInterval(refrescar, segundos * 1000);
    document.addEventListener("visibilitychange", refrescar);
    const restaurar = (evento: PageTransitionEvent) => { if (evento.persisted) refrescar(); };
    window.addEventListener("pageshow", restaurar);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", refrescar);
      window.removeEventListener("pageshow", restaurar);
    };
  }, [router, segundos]);
  return null;
}
