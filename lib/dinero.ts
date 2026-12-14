// Todo el dinero se maneja en CENTAVOS (enteros) para evitar errores de redondeo.
// Solo se convierte a pesos al hablar con pey o al mostrarlo en pantalla.

import type { Config } from "./config";

const formato = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function formatoMXN(centavos: number): string {
  return formato.format(centavos / 100);
}

export function aPesos(centavos: number): number {
  return Number((centavos / 100).toFixed(2));
}

export function aCentavos(pesos: number): number {
  return Math.round(pesos * 100);
}

/** Monto que realmente se cobra: el total, o el monto de prueba configurado. */
export function montoACobrar(totalCentavos: number, cfg: Config): number {
  if (cfg.montoCobroDemo.toLowerCase() === "real") return totalCentavos;
  const pesos = Number(cfg.montoCobroDemo);
  if (!Number.isFinite(pesos) || pesos <= 0) {
    throw new Error('MONTO_COBRO_DEMO debe ser "real" o un monto mayor a 0 (ej. 0.01)');
  }
  return aCentavos(pesos);
}
