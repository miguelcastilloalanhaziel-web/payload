// Prueba de firma del webhook: envía un evento FIRMADO a tu endpoint, igual que pey.
// Uso:
//   PEY_WEBHOOK_SECRET=whsec_... node scripts/probar-webhook.mjs https://tu-app.vercel.app/api/webhooks/pey
// Sin cobroId real, el servidor lo registrará como incidencia SIN_COBRO (eso es lo esperado):
// sirve para confirmar que la firma se valida bien. Con una firma incorrecta debe responder 401.

import { createHmac, randomUUID } from "node:crypto";

const url = process.argv[2] ?? "http://localhost:3000/api/webhooks/pey";
const secreto = process.env.PEY_WEBHOOK_SECRET;
if (!secreto) {
  console.error("Falta PEY_WEBHOOK_SECRET en el entorno.");
  process.exit(1);
}

const ahora = Math.floor(Date.now() / 1000);
const cuerpo = JSON.stringify({
  type: "codi.qr.payment_received",
  amount: 0.01,
  apiKeyId: "PRUEBA",
  codiQrId: "PRUEBA",
  concept: "Prueba de firma",
  datePaid: ahora,
  numRef: "0",
  transactionId: `PRUEBA-${randomUUID()}`,
  metadata: { trackingKey: "PRUEBA", externalMetadata: {} },
});
const id = `msg_${randomUUID()}`;
const clave = Buffer.from(secreto.replace(/^whsec_/, ""), "base64");
const firma = createHmac("sha256", clave).update(`${id}.${ahora}.${cuerpo}`).digest("base64");

const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "webhook-id": id,
    "webhook-timestamp": String(ahora),
    "webhook-signature": `v1,${firma}`,
  },
  body: cuerpo,
});
console.log(res.status, await res.text());
