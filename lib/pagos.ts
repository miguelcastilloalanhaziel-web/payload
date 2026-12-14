// Procesamiento de pagos recibidos por webhook. Es IDEMPOTENTE: si pey reenvía el mismo
// evento (mismo transactionId), aunque sea al mismo tiempo, se procesa una sola vez.

import { almacen, exigirPersistencia } from "./almacen";
import { leerConfig, requerir } from "./config";
import { aCentavos } from "./dinero";
import { calcularFirma, verificarFirma, type HeadersWebhook } from "./firma-webhook";
import { idAleatorio } from "./ids";
import { claves, leerCobro } from "./cobros";
import { tokenDePase } from "./pases";
import type { Cobro, EventoPagoPey, Incidencia, Pase, RegistroPago, TipoIncidencia } from "./tipos";

const TREINTA_DIAS = 30 * 24 * 60 * 60;

export const LISTA_PAGOS = "lista:pagos";
export const LISTA_INCIDENCIAS = "lista:incidencias";
/** Acumulados de TODOS los pagos conciliados (no solo los que caben en la lista). */
const TOTAL_COBRADO = "total:cobrado";
const TOTAL_PAGOS = "total:pagos";

export type ResultadoPago =
  | { resultado: "PASE_EMITIDO"; paseFolio: string }
  | { resultado: "YA_PROCESADO" }
  | { resultado: "EN_PROCESO" }
  | { resultado: "IGNORADO"; motivo: string }
  | { resultado: "INCIDENCIA"; tipo: TipoIncidencia };

function leerEvento(json: unknown): EventoPagoPey | null {
  const e = json as Partial<EventoPagoPey>;
  if (!e || (e.type !== "codi.qr.payment_received" && e.type !== "codi.pn.payment_received")) return null;
  if (typeof e.amount !== "number" || typeof e.transactionId !== "string") return null;
  return e as EventoPagoPey;
}

/**
 * Cuánto dura el reclamo de un pago en curso. Si la ejecución muere, otro reintento lo retoma.
 * Si una ejecución tardara más que esto y otra lo retomara, no se duplica nada: cada paso del
 * procesamiento es repetible (pase con folio fijo, listas y liquidación con SET NX).
 */
const RECLAMO_SEG = 120;

type MarcaPago = { estado: "HECHO"; procesadoEn: number; [k: string]: unknown };

/**
 * Procesa un pago UNA sola vez aunque pey mande el mismo evento varias veces, incluso al
 * mismo tiempo. Antes de tocar nada, la ejecución "reclama" el transactionId de forma
 * atómica (SET NX con un identificador propio). Solo quien lo reclama sigue, y al terminar
 * libera SOLO su propio reclamo (comparar y borrar en un paso), nunca el de otra ejecución.
 */
export async function procesarEventoPago(ev: EventoPagoPey): Promise<ResultadoPago> {
  const db = almacen();
  const marcaPago = `pago:${ev.transactionId}`;
  const claveReclamo = `pago:${ev.transactionId}:reclamo`;

  const yaHecho = async () => (await db.leer<{ estado?: string }>(marcaPago))?.estado === "HECHO";
  if (await yaHecho()) return { resultado: "YA_PROCESADO" };

  const dueno = idAleatorio(16);
  if (!(await db.guardarSiNoExiste(claveReclamo, dueno, RECLAMO_SEG))) {
    // Otra ejecución lo está procesando: 409 para que pey reintente más tarde (si esa falla,
    // el pago no se pierde).
    return { resultado: "EN_PROCESO" };
  }

  try {
    // Pudo terminar otra ejecución justo entre la revisión y el reclamo.
    if (await yaHecho()) return { resultado: "YA_PROCESADO" };
    const r = await procesarReclamado(ev);
    await db.guardar<MarcaPago>(marcaPago, { estado: "HECHO", procesadoEn: Date.now(), ...r }, TREINTA_DIAS);
    return r;
  } finally {
    // Libera el reclamo solo si sigue siendo nuestro (si falló, pey puede reintentar de inmediato).
    await db.borrarSiValor(claveReclamo, dueno).catch(() => {});
  }
}

/** Solo se ejecuta con el transactionId ya reclamado. Cada paso es repetible sin duplicar. */
async function procesarReclamado(ev: EventoPagoPey): Promise<ResultadoPago> {
  const db = almacen();
  const canal = ev.type === "codi.pn.payment_received" ? "push" : "qr";
  const cobroId =
    ev.metadata?.externalMetadata?.cobroId ??
    (canal === "push" ? await db.leer<string>(claves.cobroDePush(ev.transactionId)) :
      ev.codiQrId ? await db.leer<string>(claves.cobroDeQr(ev.codiQrId)) : null);
  const cobro = cobroId ? await leerCobro(cobroId) : null;

  const registro: RegistroPago = {
    transactionId: ev.transactionId,
    recibidoEn: Date.now(),
    pagadoEn: (ev.datePaid ?? Date.now() / 1000) * 1000,
    monto: aCentavos(ev.amount),
    canal,
    cobroId: cobro?.id,
    awb: cobro?.awb,
    trackingKey: ev.metadata?.trackingKey,
    numRef: ev.numRef,
    simulado: cobro?.simulado ?? false,
  };

  // Si una ejecución anterior murió después de anotar en una lista, el reintento no la repite.
  const anotarUnaVez = async (lista: string, valor: unknown) => {
    if (await db.guardarSiNoExiste(`${lista}:${ev.transactionId}`, 1, TREINTA_DIAS)) {
      await db.agregarALista(lista, valor);
    }
  };

  const incidencia = async (tipo: TipoIncidencia, detalle: string): Promise<ResultadoPago> => {
    const inc: Incidencia = { ...registro, tipo, detalle };
    await anotarUnaVez(LISTA_INCIDENCIAS, inc);
    console.warn(`[payload] incidencia ${tipo}: ${detalle}`, ev.transactionId);
    return { resultado: "INCIDENCIA", tipo };
  };

  if (!cobro) return incidencia("SIN_COBRO", "Pago recibido sin cobro asociado en Payload");
  if (canal !== cobro.canal) return incidencia("CANAL_DISTINTO", "El método de pago no coincide con la solicitud");
  // El importe debe coincidir EXACTO. Cualquier diferencia (de menos o de más) queda como
  // incidencia y la carga NO se libera hasta que el recinto lo revise.
  if (registro.monto !== cobro.montoCobrado) {
    const tipo = registro.monto < cobro.montoCobrado ? "MONTO_INSUFICIENTE" : "MONTO_EXCEDENTE";
    return incidencia(
      tipo,
      `Se esperaban ${cobro.montoCobrado} centavos y llegaron ${registro.monto}: no se libera la carga; revisar y devolver`,
    );
  }

  // UNA sola protección por CARGA: solo el primer pago la libera, sin importar si llegó por otro
  // cobro (QR y celular) o por el mismo QR pagado dos veces. Cualquier otro pago queda como
  // incidencia para devolverlo. El reintento del mismo transactionId sí continúa.
  const devolver = `devolver ${registro.monto} centavos`;
  const paseExistente = await db.leer<string>(claves.paseDeCarga(cobro.cargaId));
  const folioDeEsteCobro = await db.leer<string>(`cobro:${cobro.id}:folio`);
  if (paseExistente && paseExistente !== folioDeEsteCobro) {
    // Carga liberada antes de existir esta protección (o por otro cobro): no se emite otro pase.
    return incidencia("PAGO_DUPLICADO", `La carga ya tenía pase ${paseExistente}; ${devolver}`);
  }
  const claveLiq = claves.liquidacionDeCarga(cobro.cargaId);
  if (!(await db.guardarSiNoExiste(claveLiq, ev.transactionId))) {
    if ((await db.leer<string>(claveLiq)) !== ev.transactionId) {
      return incidencia("PAGO_DUPLICADO", `La carga ya estaba pagada con otro pago; ${devolver}`);
    }
  }

  const pase = await obtenerOEmitirPase(cobro, ev, registro);
  const actualizado: Cobro = { ...cobro, estado: "PAGADO", pagadoEn: registro.pagadoEn, paseFolio: pase.folio };
  await db.guardar(claves.cobro(cobro.id), actualizado);
  await db.guardar(claves.paseDeCarga(cobro.cargaId), pase.folio);
  // Una sola vez por transactionId: se anota en la lista y se suma a los acumulados.
  if (await db.guardarSiNoExiste(`${LISTA_PAGOS}:${ev.transactionId}`, 1, TREINTA_DIAS)) {
    await asegurarTotales();
    await db.agregarALista(LISTA_PAGOS, { ...registro, paseFolio: pase.folio });
    await db.incrementarPor(TOTAL_COBRADO, registro.monto);
    await db.incrementar(TOTAL_PAGOS);
  }
  return { resultado: "PASE_EMITIDO", paseFolio: pase.folio };
}

async function obtenerOEmitirPase(cobro: Cobro, ev: EventoPagoPey, reg: RegistroPago): Promise<Pase> {
  const db = almacen();
  // Folio fijo por cobro: si el webhook se reintenta a medio proceso, se reutiliza el mismo.
  await db.guardarSiNoExiste(`cobro:${cobro.id}:folio`, `PL-${idAleatorio(8)}`);
  const folio = (await db.leer<string>(`cobro:${cobro.id}:folio`))!;
  const pase: Pase = {
    folio,
    token: tokenDePase(folio),
    cobroId: cobro.id,
    cargaId: cobro.cargaId,
    awb: cobro.awb,
    montoPagado: reg.monto,
    canal: reg.canal,
    transactionId: ev.transactionId,
    trackingKey: reg.trackingKey,
    numRef: ev.numRef,
    pagadoEn: reg.pagadoEn,
    emitidoEn: Date.now(),
    simulado: cobro.simulado,
  };
  // Si un reintento llega aquí, se conserva el pase ya emitido.
  if (!(await db.guardarSiNoExiste(`pase:${folio}`, pase))) {
    return (await db.leer<Pase>(`pase:${folio}`)) ?? pase;
  }
  return pase;
}

/** Punto de entrada del webhook: valida firma, interpreta y procesa. */
export async function manejarWebhookPey(
  cuerpo: string,
  headers: HeadersWebhook,
): Promise<{ status: number; cuerpo: Record<string, unknown> }> {
  const secreto = requerir(leerConfig().webhookSecret, "PEY_WEBHOOK_SECRET");
  const firma = verificarFirma(secreto, headers, cuerpo);
  if (!firma.ok) {
    console.warn("[payload] webhook rechazado:", firma.motivo);
    return { status: 401, cuerpo: { error: firma.motivo } };
  }

  let json: unknown;
  try {
    json = JSON.parse(cuerpo);
  } catch {
    return { status: 400, cuerpo: { error: "JSON inválido" } };
  }

  const evento = leerEvento(json);
  if (!evento) {
    // Otros eventos (cuenta bancaria, links, etc.): se aceptan para que pey no reintente.
    return { status: 200, cuerpo: { resultado: "IGNORADO", tipo: (json as { type?: string })?.type } };
  }
  exigirPersistencia(); // sin Redis → 503 y pey reintenta cuando ya exista
  const r = await procesarEventoPago(evento);
  return { status: r.resultado === "EN_PROCESO" ? 409 : 200, cuerpo: r };
}

/** Construye y firma un evento igual al de pey. Solo para modo simulado y pruebas. */
export function eventoSimulado(cobro: Cobro, secreto: string) {
  const ahora = Math.floor(Date.now() / 1000);
  const evento: EventoPagoPey = {
    type: cobro.canal === "push" ? "codi.pn.payment_received" : "codi.qr.payment_received",
    amount: cobro.montoCobrado / 100,
    apiKeyId: "SIMULADO",
    codiQrId: cobro.codiQrId,
    concept: cobro.concepto,
    datePaid: ahora,
    numRef: cobro.numRef,
    transactionId: `SIM${idAleatorio(23)}`,
    metadata: {
      trackingKey: `SIM${idAleatorio(12)}`,
      description: cobro.concepto,
      externalMetadata: { cobroId: cobro.id, cargaId: cobro.cargaId },
    },
  };
  const cuerpo = JSON.stringify(evento);
  const id = `msg_${idAleatorio(20)}`;
  const timestamp = String(ahora);
  return {
    cuerpo,
    headers: { id, timestamp, firma: `v1,${calcularFirma(secreto, id, timestamp, cuerpo)}` },
  };
}

/**
 * Los acumulados empezaron a llevarse después de los primeros pagos: si aún no existen, se
 * inician UNA vez con lo que hay en la lista (SET NX), antes de sumar el pago nuevo.
 */
async function asegurarTotales() {
  const db = almacen();
  if ((await db.leer<number>(TOTAL_PAGOS)) !== null) return;
  const previos = await db.leerLista<RegistroPago>(LISTA_PAGOS, 500);
  await db.guardarSiNoExiste(TOTAL_COBRADO, previos.reduce((s, p) => s + p.monto, 0));
  await db.guardarSiNoExiste(TOTAL_PAGOS, previos.length);
}

/** Total cobrado y número de pagos conciliados desde el inicio. */
export async function totales(): Promise<{ cobrado: number; pagos: number }> {
  await asegurarTotales();
  const db = almacen();
  const [cobrado, pagos] = await Promise.all([db.leer<number>(TOTAL_COBRADO), db.leer<number>(TOTAL_PAGOS)]);
  return { cobrado: Number(cobrado ?? 0), pagos: Number(pagos ?? 0) };
}

export async function pagosRecientes(n = 50) {
  const db = almacen();
  const [pagos, incidencias] = await Promise.all([
    db.leerLista<RegistroPago>(LISTA_PAGOS, n),
    db.leerLista<Incidencia>(LISTA_INCIDENCIAS, n),
  ]);
  return { pagos, incidencias };
}
