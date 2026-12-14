// Pruebas automáticas del flujo de pagos (cobros, webhook y pases).
//
// Corre SOLO contra un servidor en MODO SIMULADO (sin cobros reales) y con datos limpios:
//   1) npm run build
//   2) En otra terminal:  MODO_SIMULADO=1 npm start -- -p 3100     (PowerShell: $env:MODO_SIMULADO="1"; npm start -- -p 3100)
//   3) npm run probar:pagos            (o: node scripts/probar-pagos.mjs http://localhost:3100)
//
// Casos: cobros simultáneos, un solo cobro por carga (QR vs celular), webhook duplicado,
// segundo pago / pago tardío, carga ya pagada, pey sin respuesta (timeout) y su conciliación,
// pago sin cobro, monto insuficiente o de más, y firma inválida.

import { createHmac, randomUUID } from "node:crypto";

const BASE = process.argv[2] ?? "http://localhost:3100";
// Secreto de DESARROLLO (el mismo de lib/config.ts para el modo simulado). No es un secreto real.
const SECRETO_DEV = Buffer.from("secreto-de-desarrollo-payload-32b");
const TELEFONO = "5500000000";
const TELEFONO_TIMEOUT = "5599999999"; // en modo simulado imita que pey no responde
const GUIAS_DEMO = ["999-12345675", "999-23456786", "999-34567890", "999-45678905", "999-56789014"];

let fallas = 0;
const ok = (cond, nombre, detalle = "") => {
  console.log(`${cond ? "  ✔" : "  ✘"} ${nombre}${detalle ? ` — ${detalle}` : ""}`);
  if (!cond) fallas++;
};

const pedir = async (ruta, opciones = {}) => {
  const r = await fetch(BASE + ruta, opciones);
  return { s: r.status, j: await r.json().catch(() => ({})) };
};
const post = (ruta, cuerpo) =>
  pedir(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
const crearCobro = (cargaId, canal) =>
  post("/api/cobros", canal === "qr" ? { cargaId, canal } : { cargaId, canal, telefono: TELEFONO });

function webhook({ cobroId, canal = "qr", monto, transactionId = `PRUEBA${randomUUID()}`, firmaMala = false }) {
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = JSON.stringify({
    type: canal === "push" ? "codi.pn.payment_received" : "codi.qr.payment_received",
    amount: monto,
    apiKeyId: "PRUEBA",
    concept: "Prueba automática",
    datePaid: ahora,
    numRef: "0",
    transactionId,
    metadata: { trackingKey: "PRUEBA", externalMetadata: { cobroId } },
  });
  const id = `msg_${randomUUID()}`;
  const firma = createHmac("sha256", firmaMala ? Buffer.from("otra-clave") : SECRETO_DEV)
    .update(`${id}.${ahora}.${cuerpo}`)
    .digest("base64");
  return pedir("/api/webhooks/pey", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": String(ahora),
      "webhook-signature": `v1,${firma}`,
    },
    body: cuerpo,
  });
}

// --- Preparación ---
const salud = await pedir("/api/salud").catch(() => null);
if (!salud) {
  console.error(`No hay servidor en ${BASE}. Mira las instrucciones al inicio de este archivo.`);
  process.exit(2);
}
if (salud.j.modo !== "SIMULADO") {
  console.error(`El servidor está en modo ${salud.j.modo}. Estas pruebas solo corren en MODO SIMULADO.`);
  process.exit(2);
}
const libres = [];
for (const awb of GUIAS_DEMO) {
  const r = await pedir(`/api/cargas?q=${awb}`);
  if (r.s === 200 && !r.j.paseFolio) libres.push(r.j.carga);
}
if (libres.length < 4) {
  console.error("Se necesitan 4 cargas sin pagar: reinicia el servidor simulado para empezar con datos limpios.");
  process.exit(2);
}
const [A, B, C, D] = libres;
console.log(`Probando contra ${BASE} (modo SIMULADO) con ${A.awb}, ${B.awb} y ${C.awb}\n`);

// --- 1. Cobros simultáneos ---
console.log("1. Un solo cobro por carga");
const simultaneas = await Promise.all(Array.from({ length: 8 }, (_, i) => crearCobro(A.id, i % 2 ? "push" : "qr")));
const creados = simultaneas.filter((r) => r.s === 201);
const distintos = new Set(creados.map((r) => r.j.id));
ok(distintos.size === 1, "8 solicitudes al mismo tiempo crean un solo cobro", `${distintos.size} cobro(s)`);
ok(simultaneas.every((r) => r.s === 201 || r.s === 409), "las demás se rechazan con 409");
const cobroA = creados[0]?.j;
const otroCanal = cobroA?.canal === "qr" ? "push" : "qr";
const otro = await crearCobro(A.id, otroCanal);
ok(otro.s === 409 && otro.j.cobroId === cobroA?.id, `pedir cobro por ${otroCanal} manda al cobro activo`, `${otro.s}`);

// --- 2. Webhook duplicado ---
console.log("2. Webhook duplicado (pey reenvía el mismo pago)");
const tx = `PRUEBA${randomUUID()}`;
const evento = { cobroId: cobroA.id, canal: cobroA.canal, monto: cobroA.montoCobrado / 100, transactionId: tx };
const repetidos = await Promise.all(Array.from({ length: 6 }, () => webhook(evento)));
const emitidos = repetidos.filter((r) => r.j.resultado === "PASE_EMITIDO");
ok(emitidos.length === 1, "6 avisos simultáneos del mismo pago emiten un solo pase", `${emitidos.length} pase(s)`);
ok(
  repetidos.every((r) => ["PASE_EMITIDO", "YA_PROCESADO", "EN_PROCESO"].includes(r.j.resultado)),
  "los demás responden YA_PROCESADO o EN_PROCESO (409, pey reintenta)",
);
const reenvio = await webhook(evento);
ok(reenvio.j.resultado === "YA_PROCESADO", "un reenvío posterior no hace nada", reenvio.j.resultado);
const folio = emitidos[0]?.j.paseFolio;
const porFolio = await pedir(`/api/pases/verificar?t=${encodeURIComponent(folio)}`);
ok(porFolio.j.estado === "LIBERADO", "el folio impreso también valida el pase", porFolio.j.estado);
const porQr = await pedir(`/api/pases/verificar?t=${encodeURIComponent(porFolio.j.pase?.token ?? "")}`);
ok(porQr.j.estado === "LIBERADO", "el token QR sigue validando el pase", porQr.j.estado);

// --- 3. Segundo pago / pago tardío ---
console.log("3. Segundo pago de la misma carga");
const segundo = await webhook({ ...evento, transactionId: `PRUEBA${randomUUID()}` });
ok(
  segundo.j.resultado === "INCIDENCIA" && segundo.j.tipo === "PAGO_DUPLICADO",
  "un pago tardío o repetido queda como incidencia (sin otro pase)",
  `${segundo.j.resultado} ${segundo.j.tipo ?? ""}`,
);
const nuevo = await crearCobro(A.id, "qr");
ok(nuevo.s === 409 && nuevo.j.paseFolio === folio, "no se puede crear otro cobro para una carga pagada", `${nuevo.s}`);

// --- 4. pey no responde ---
console.log("4. pey no responde al crear el cobro (timeout)");
const lento = await post("/api/cobros", { cargaId: B.id, canal: "push", telefono: TELEFONO_TIMEOUT });
ok(lento.s === 504 && lento.j.cobroId, "responde 504 y conserva el registro del cobro", `${lento.s}`);
const bloqueada = await crearCobro(B.id, "qr");
ok(bloqueada.s === 409, "la carga queda bloqueada (el aviso pudo llegar al celular)", `${bloqueada.s}`);
const conciliado = await webhook({ cobroId: lento.j.cobroId, canal: "push", monto: 0.01 });
ok(conciliado.j.resultado === "PASE_EMITIDO", "si luego llega el pago, se concilia solo y emite el pase", conciliado.j.resultado);

// --- 5. Casos inválidos ---
console.log("5. Pagos inválidos");
const sinCobro = await webhook({ cobroId: "no-existe", monto: 0.01 });
ok(sinCobro.j.tipo === "SIN_COBRO", "pago sin cobro conocido → incidencia SIN_COBRO", sinCobro.j.tipo);
const cobroC = (await crearCobro(C.id, "qr")).j;
const poco = await webhook({ cobroId: cobroC.id, monto: 0 });
ok(poco.j.tipo === "MONTO_INSUFICIENTE", "pago menor al cobro → incidencia MONTO_INSUFICIENTE", poco.j.tipo);
const demas = await webhook({ cobroId: cobroC.id, monto: cobroC.montoCobrado / 100 + 1 });
ok(demas.j.tipo === "MONTO_EXCEDENTE", "pago mayor al cobro → incidencia MONTO_EXCEDENTE (no libera)", demas.j.tipo);
const firmaMala = await webhook({ cobroId: cobroC.id, monto: 0.01, firmaMala: true });
ok(firmaMala.s === 401, "firma inválida → 401", `${firmaMala.s}`);
const sigueLibre = await pedir(`/api/cargas?q=${C.awb}`);
ok(!sigueLibre.j.paseFolio, "ningún pago inválido libera la carga");

console.log("6. Solicitud CoDi al celular");
const incompleto = await post("/api/cobros", { cargaId: D.id, canal: "push", telefono: "123" });
ok(incompleto.s === 400, "un número incompleto no reserva la guía");
const celular = await post("/api/cobros", { cargaId: D.id, canal: "push", telefono: "+52 55 0000 0000" });
ok(celular.s === 201 && celular.j.canal === "push" && !celular.j.sinConfirmar, "se crea la solicitud al celular con prefijo +52");
ok(celular.j.telefonoFinal === "0000" && !JSON.stringify(celular.j).includes(TELEFONO), "solo devuelve los últimos cuatro dígitos");
const recuperar = await pedir(`/api/cargas?q=${D.awb}`);
ok(recuperar.j.seguimiento.pendiente?.id === celular.j.id, "la consulta permite retomar la solicitud");
const qr = await crearCobro(D.id, "qr");
ok(qr.s === 409 && qr.j.cobroId === celular.j.id, "el QR no reemplaza una solicitud al celular vigente");
const datos = { cobroId: celular.j.id, monto: celular.j.montoCobrado / 100 };
const discordante = await webhook(datos);
ok(discordante.j.tipo === "CANAL_DISTINTO", "un aviso de QR no acredita un cobro al celular");
const pagoCel = await webhook({ ...datos, canal: "push" });
ok(pagoCel.j.resultado === "PASE_EMITIDO", "la notificación de pago firmada genera el pase");
const pagado = await pedir(`/api/cobros/${celular.j.id}`);
ok(pagado.j.estado === "PAGADO" && pagado.j.paseFolio === pagoCel.j.paseFolio, "el pago al celular queda conciliado con el pase");

console.log(fallas ? `\n✘ ${fallas} prueba(s) fallaron` : "\n✔ Todas las pruebas pasaron");
process.exit(fallas ? 1 : 0);
