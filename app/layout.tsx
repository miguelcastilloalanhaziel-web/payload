import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { leerConfig } from "@/lib/config";
import Logo from "./Logo";
import Nav from "./Nav";
import "./globals.css";
import "./operacion.css";
import "./pago.css";

const fuente = Manrope({ subsets: ["latin"], variable: "--fuente", display: "swap" });

export const metadata: Metadata = {
  title: "Payload · Paga y libera tu carga con CoDi",
  description: "Paga almacenaje y maniobras del recinto fiscalizado con CoDi y recibe tu pase de salida al instante.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#111729" };

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { simulado } = leerConfig();
  return (
    <html lang="es-MX" className={fuente.variable}>
      <body>
        <header className="encabezado">
          <div className="contenedor">
            {/* Enlace normal (no Link): siempre vuelve al inicio limpio, aunque ya estés ahí. */}
            <a href="/" className="marca" aria-label="Payload · ir al inicio" title="Ir al inicio">
              <Logo tamano={32} />
              Payload
            </a>
            <Nav />
          </div>
        </header>
        {simulado && (
          <div className="banda-simulado">Modo simulado · ningún cobro es real</div>
        )}
        <main className="principal">{children}</main>
        <footer className="pie">
          <div className="contenedor">
            <span>
              <strong>Payload</strong> · Pagos con CoDi a través del API de pey. Sin comisión, al instante, 24/7.
            </span>
            <span>Demo con datos ficticios · Hackatón México 2026</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
