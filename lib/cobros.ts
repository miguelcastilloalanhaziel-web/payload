// Creación y consulta de cobros CoDi.

import { almacen, exigirPersistencia } from "./almacen";
import { calcularDesglose, cargaPorId } from "./cargas";
import { leerConfig } from "./config";
import { aPesos, montoACobrar } from "./dinero";
import { ErrorApp } from "./errores";
import { idAleatorio } from "./ids";
import { celularMX } from "./celular";
import { crearQrCodi, enviarPushCodi, ErrorPey } from "./pey";
import type { Canal, Cobro, EstadoCobro } from "./tipos";

/** 10 minutos: suficiente para pagar y corto para reducir pagos dobles (mínimo de pey: 360 s). */
export const EXPIRACION_SEG = 600;

/** Solo en modo simulado: cobrar a este número imita que pey no responde (ver scripts/probar-pagos.mjs). */
export const TELEFONO_PRUEBA_TIMEOUT = "5599999999";

/**
 * La carga queda BLOQUEADA mientras su cobro se pueda pagar: la reserva dura lo mismo que el
 * cobro más un margen (el reloj de pey arranca un poco después que el nuestro). Así nunca hay
 * dos cobros pagables a la vez para la misma carga.
 */
const MARGEN_SEG = 30;
/** Mientras se habla con pey: cubre su tiempo máximo de respuesta (15 s) con holgura. */
const RESERVA_INICIAL_SEG = EXPIRACION_SEG + 60;

/** Cobros cuyo resultado en pey no se pudo confirmar (p. ej. pey no respondió a tiempo). */
export const LISTA_SIN_CONFIRMAR = "lista:cobros-sin-confirmar";

export const claves = {
  salida: (cargaId: string) => `salida:${cargaId}`,
  cobro: (id: string) => `cobro:${id}`,
  /** Cobro activo de la carga (uno solo a la vez, reservado con SET NX). */
  cobroActivoDeCarga: (cargaId: string) => `carga:${cargaId}:cobro`,
  /** transactionId del pago que liberó la carga (uno solo, con SET NX). */
  liquidacionDeCarga: (cargaId: string) => `carga:${cargaId}:liquidada`,
  paseDeCarga: (cargaId: string) => `carga:${cargaId}:pase`,
  cobroDeQr: (codiQrId: string) => `qr:${codiQrId}`,
  cobroDePush: (transactionId: string) => `pn:${transactionId}`,
};

export function estadoDe(c: Cobro, ahora = Date.now()): EstadoCobro {
  if (c.estado === "PAGADO") return "PAGADO";
  return ahora > c.expiraEn ? "EXPIRADO" : "PENDIENTE";
}

/** Datos del cobro que sí pueden ir al navegador. */
export function vistaPublica(c: Cobro) {
  return {
    id: c.id,
    cargaId: c.cargaId,
    awb: c.awb,
    canal: c.canal,
    estado: estadoDe(c),
    sinConfirmar: c.estado === "CREANDO",
    montoTotal: c.montoTotal,
    montoCobrado: c.montoCobrado,
    concepto: c.concepto,
    numRef: c.numRef,
    qrString: c.qrString,
    telefonoFinal: c.telefonoFinal,
    expiraEn: c.expiraEn,
    paseFolio: c.paseFolio,
    simulado: c.simulado,
  };
}
export type CobroPublico = ReturnType<typeof vistaPublica>;

export async function leerCobro(id: string): Promise<Cobro | null> {
  return almacen().leer<Cobro>(claves.cobro(id));
}

export async function crearCobro(entrada: {
  cargaId: string;
  canal: Canal;
  telefono?: string;
}): Promise<Cobro> {
  exigirPersistencia();
  if (leerConfig().modo === "SIN_CONFIGURAR") {
    throw new ErrorApp(503, "Payload no puede cobrar todavía: falta configurar la conexión con pey (PEY_API_KEY).");
  }
  const carga = cargaPorId(entrada.cargaId);
  if (!carga) throw new ErrorApp(404, "No encontramos esa carga");

  const db = almacen();
  const paseFolio = await db.leer<string>(claves.paseDeCarga(carga.id));
  if (paseFolio) throw new ErrorApp(409, "Esta carga ya está pagada", { paseFolio });

  let telefono: string | undefined;
  if (entrada.canal === "push") {
    telefono = celularMX(entrada.telefono);
    if (!telefono) throw new ErrorApp(400, "Escribe los 10 dígitos de tu celular.");
  }

  // UN solo cobro activo por carga, sin importar el canal (QR o celular), y bloqueado hasta que
  // venza. Si ya hay un QR vigente se reutiliza; si el activo es de otro canal, se manda a ese.
  const claveActivo = claves.cobroActivoDeCarga(carga.id);
  const activoId = await db.leer<string>(claveActivo);
  if (activoId) {
    const activo = await leerCobro(activoId);
    if (!activo) {
      throw new ErrorApp(409, "Se está generando un cobro para esta carga. Intenta de nuevo en unos segundos.");
    }
    if (estadoDe(activo) === "PENDIENTE") {
      if (activo.estado === "CREANDO") throw new ErrorApp(409, "Estamos verificando la solicitud.", { cobroId: activo.id });
      if (entrada.canal === "qr" && activo.canal === "qr") return activo;
      throw new ErrorApp(
        409,
        activo.canal === "qr"
          ? "Esta carga ya tiene un QR de cobro vigente: págalo ahí o espera a que expire."
          : "Ya se envió un cobro al celular para esta carga: apruébalo ahí o espera a que expire.",
        { cobroId: activo.id },
      );
    }
    if (estadoDe(activo) === "EXPIRADO") {
      throw new ErrorApp(409, "El cobro anterior acaba de vencer. En unos segundos podrás generar uno nuevo.");
    }
  }

  // Reserva atómica: si dos solicitudes llegan al mismo tiempo, solo una crea el cobro.
  const id = idAleatorio(12);
  if (!(await db.guardarSiNoExiste(claveActivo, id, RESERVA_INICIAL_SEG))) {
    throw new ErrorApp(409, "Se está generando otro cobro para esta carga. Intenta de nuevo en unos segundos.");
  }

  const cfg = leerConfig();
  const desglose = calcularDesglose(carga);
  const montoCobrado = montoACobrar(desglose.total, cfg);
  const numRef = String((await db.incrementar("contador:numRef")) % 10_000_000);
  const concepto = `Almacenaje AWB ${carga.awb}`.slice(0, 40);
  const ahora = Date.now();

  // 1) Se guarda ANTES de llamar a pey. Si pey crea el cobro pero luego falla algo de nuestro
  //    lado, el webhook lo encuentra igual por su cobroId (va en externalMetadata).
  const cobro: Cobro = {
    id,
    cargaId: carga.id,
    awb: carga.awb,
    canal: entrada.canal,
    montoTotal: desglose.total,
    montoCobrado,
    concepto,
    numRef,
    estado: "CREANDO",
    creadoEn: ahora,
    expiraEn: ahora + RESERVA_INICIAL_SEG * 1000,
    simulado: cfg.simulado,
    telefonoFinal: telefono?.slice(-4),
  };
  await db.guardar(claves.cobro(id), cobro);

  const params = {
    montoPesos: aPesos(montoCobrado),
    concepto,
    expiracionSeg: EXPIRACION_SEG,
    numRef,
    // pey nos devuelve esto en el webhook (externalMetadata) para saber qué se pagó.
    metadata: { cobroId: id, cargaId: carga.id },
    bankAccountId: cfg.peyBankAccountId,
  };

  // 2) Se pide a pey.
  let transaccionPush: string | undefined;
  try {
    if (cfg.simulado) {
      // Solo en modo simulado: este número imita que pey no responde a tiempo (para las pruebas).
      if (entrada.canal === "push" && telefono === TELEFONO_PRUEBA_TIMEOUT) {
        // Match the real client's ambiguous network timeout (not an explicit provider rejection).
        throw new ErrorPey(504, "Simulación: pey no respondió a tiempo", undefined, undefined, false);
      }
      if (entrada.canal === "qr") {
        cobro.codiQrId = `SIM-${idAleatorio(10)}`;
        cobro.qrString = `PAYLOAD-SIMULADO|${id}|${aPesos(montoCobrado)}`;
      } else {
        cobro.codiPushId = `SIM-${idAleatorio(16)}`;
      }
    } else if (entrada.canal === "qr") {
      const r = await crearQrCodi(cfg.peyApiKey!, params);
      cobro.codiQrId = r.id;
      cobro.qrString = r.qrString;
    } else {
      const r = await enviarPushCodi(cfg.peyApiKey!, { ...params, telefono: telefono! });
      if (!r?.transactionId || !r.codiId) throw new Error("Respuesta incompleta al solicitar CoDi");
      transaccionPush = r.transactionId;
      cobro.codiPushId = r.codiId;
    }
  } catch (e) {
    if (e instanceof ErrorPey && e.rechazoConfirmado) {
      // pey rechazó explícitamente la solicitud (4xx): se puede borrar y liberar la carga.
      console.error("[payload] pey rechazó el cobro:", e.status, e.tipo, e.message, e.requestId);
      await db.borrar(claves.cobro(id)).catch(() => {});
      await db.borrarSiValor(claveActivo, id).catch(() => {});
      if (e.status === 429) throw new ErrorApp(429, "Se alcanzó el límite de solicitudes. Inténtalo más tarde.");
      if (e.tipo === "INVALID_STATE" || e.status === 401 || e.status === 403) {
        throw new ErrorApp(502, "El recinto debe revisar su conexión con pey antes de cobrar.");
      }
      throw new ErrorApp(502, entrada.canal === "push"
        ? "No se pudo enviar la solicitud. Revisa tu número y que tengas CoDi activo, o elige QR."
        : "No se pudo generar el QR. Inténtalo de nuevo o consulta al recinto.");
    }
    // Timeout, red o 5xx: NO sabemos si pey creó el cobro. Conserva CREANDO para conciliar
    // cualquier webhook tardío y anótalo para revisión en el panel.
    const mensaje = (e as Error).message;
    console.error("[payload] resultado incierto al crear el cobro:", id, mensaje);
    await db.agregarALista(LISTA_SIN_CONFIRMAR, { cobroId: id, awb: carga.awb, canal: entrada.canal, creadoEn: ahora });
    if (entrada.canal === "push") {
      // El aviso pudo llegar al celular: la carga sigue bloqueada hasta que venza.
      throw new ErrorApp(
        504,
        "No pudimos confirmar el cobro con pey. Revisa tu celular: si llegó, apruébalo; si no, contacta al recinto antes de volver a intentar.",
        { cobroId: id },
      );
    }
    // El resultado es ambiguo; no liberes la carga ni emitas otro QR automáticamente.
    throw new ErrorApp(504, "No pudimos confirmar el cobro con pey. Si recibiste un QR, no vuelvas a pagar; contacta al recinto para confirmar su estado.", { cobroId: id });
  }

  // 3) pey confirmó: el cobro queda vigente y la carga bloqueada hasta que venza (+ margen).
  const confirmado: Cobro = { ...cobro, estado: "PENDIENTE", expiraEn: Date.now() + EXPIRACION_SEG * 1000 };
  // Si el pago llegó por webhook antes de terminar aquí (posible con el celular), no se pisa.
  if (transaccionPush) await db.guardar(claves.cobroDePush(transaccionPush), id);
  if (confirmado.codiQrId) await db.guardar(claves.cobroDeQr(confirmado.codiQrId), id);
  if (!await db.guardarSiCreando(claves.cobro(id), confirmado)) {
    const actual = await leerCobro(id);
    if (actual?.estado === "PAGADO") return actual;
    throw new ErrorApp(504, "Verifica el estado antes de volver a pagar.", { cobroId: id });
  }
  await db.guardar(claveActivo, id, EXPIRACION_SEG + MARGEN_SEG);
  return confirmado;
}
