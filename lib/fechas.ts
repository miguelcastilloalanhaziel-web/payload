const zona = "America/Mexico_City";
const fecha = new Intl.DateTimeFormat("es-MX", {
  timeZone: zona, day: "2-digit", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
const dia = new Intl.DateTimeFormat("sv-SE", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" });
export const fechaLocal = (ms: number) => fecha.format(ms);
export const diaLocal = (ms: number) => dia.format(ms);
