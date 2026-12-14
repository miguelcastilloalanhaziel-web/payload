// Verifica la petición de red y la conciliación sin acceder a pey, Vercel o Redis.
const assert = require("node:assert/strict");
const ts = require("typescript");
const { readFileSync } = require("node:fs");
const { randomUUID } = require("node:crypto");

require.extensions[".ts"] = (mod, path) => {
  const js = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  mod._compile(js.outputText, path);
};
Object.assign(process.env, {
  PEY_API_KEY: "prueba-local", PASE_SECRET: randomUUID(), MODO_SIMULADO: "", VERCEL: "",
  MONTO_COBRO_DEMO: "0.01", PEY_BANK_ACCOUNT_ID: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "",
  UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
});

const { crearCobro, leerCobro } = require("../lib/cobros.ts");
const { procesarEventoPago } = require("../lib/pagos.ts");
const { todasLasCargas } = require("../lib/cargas.ts");
const { almacen } = require("../lib/almacen.ts");

async function probar() {
  assert.equal(almacen().tipo, "memoria");
  const [a, b] = todasLasCargas();
  let solicitudes = 0;
  const evento = id => ({ type: "codi.pn.payment_received", amount: 0.01, datePaid: Date.now() / 1000, transactionId: id });
  global.fetch = async (url, req) => {
    assert.equal(url, "https://api.pey.mx/codi/pn");
    assert.equal(req.method, "POST");
    assert.equal(req.headers.Authorization, "Bearer prueba-local");
    const datos = JSON.parse(req.body);
    assert.equal(datos.phoneNumber, "5500000000");
    assert.equal(datos.amount, 0.01);
    assert.equal(datos.expiration, 600);
    assert.ok(datos.metadata.cobroId);
    assert.match(datos.numRef, /^\d{1,7}$/);
    const transactionId = "local" + ++solicitudes;
    if (datos.metadata.cargaId === b.id) {
      const r = await procesarEventoPago({ ...evento(transactionId), metadata: { externalMetadata: datos.metadata } });
      assert.equal(r.resultado, "PASE_EMITIDO");
    }
    return Response.json({ transactionId, codiId: "12345678901234567890" });
  };
  const pedir = carga => crearCobro({ cargaId: carga.id, canal: "push", telefono: "+52 55 0000 0000" });
  const primero = await pedir(a);
  assert.equal(primero.estado, "PENDIENTE");
  const r = await procesarEventoPago(evento("local1"));
  assert.equal(r.resultado, "PASE_EMITIDO");
  assert.equal((await leerCobro(primero.id)).paseFolio, r.paseFolio);
  console.log("OK solicitud de celular y conciliación por transactionId sin metadata");
  const segundo = await pedir(b);
  assert.equal(segundo.estado, "PAGADO");
  assert.ok(segundo.paseFolio);
  assert.equal(solicitudes, 2);
  console.log("OK el pago recibido antes de la respuesta de creación conserva su pase");
}
probar().catch(e => { console.error(e); process.exitCode = 1; });
