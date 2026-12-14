import { randomBytes } from "crypto";

// Sin 0/O ni 1/I para que los folios se puedan dictar sin confusión.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 símbolos → distribución uniforme

export function idAleatorio(largo: number): string {
  return Array.from(randomBytes(largo), (b) => ALFABETO[b % 32]).join("");
}
