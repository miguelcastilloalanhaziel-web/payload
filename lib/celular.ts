/** Acepta el formato nacional, también al pegar un número mexicano con +52. */
export function celularMX(valor: unknown) {
  if (typeof valor !== "string") return "";
  const compacto = valor.replace(/[\s().-]/g, "");
  const local = compacto.replace(/^\+52/, "");
  return /^\d{10}$/.test(local) ? local : "";
}
