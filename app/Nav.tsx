"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Navegación superior: la sección donde estás se marca en verde. */
export default function Nav() {
  useEffect(() => {
    const header = document.querySelector(".encabezado");
    const actualizar = () => header?.classList.toggle("desplazado", scrollY > 12);
    actualizar();
    window.addEventListener("scroll", actualizar, { passive: true });
    return () => window.removeEventListener("scroll", actualizar);
  }, []);
  const ruta = usePathname() ?? "/";
  const seccion = ruta.startsWith("/panel") ? "recinto" : ruta.startsWith("/caseta") ? "caseta" : "pagar";
  const clase = (s: string) => (s === seccion ? "activo" : undefined);
  if (ruta === "/") {
    return (
      <nav className="nav nav-inicio" aria-label="Navegación principal">
        <a href="#como-funciona">Ayuda</a>
        <Link href="/panel" prefetch={false}>Recinto</Link>
      </nav>
    );
  }
  return (
    <nav className="nav" aria-label="Secciones">
      <Link href="/panel" prefetch={false} className={clase("recinto")} aria-current={seccion === "recinto" ? "page" : undefined}>
        Recinto
      </Link>
      <Link href="/caseta" className={clase("caseta")} aria-current={seccion === "caseta" ? "page" : undefined}>
        Caseta
      </Link>
      {/* Enlace normal: "Pagar" siempre vuelve al inicio limpio, aunque ya estés ahí. */}
      <a href="/" className={clase("pagar")} aria-current={seccion === "pagar" ? "page" : undefined}>
        Pagar
      </a>
    </nav>
  );
}