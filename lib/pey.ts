// Cliente mínimo del API de pey (https://docs.pey.mx). Solo se usa en el servidor:
// la API key nunca llega al navegador.

const BASE_URL = "https://api.pey.mx";
const TIMEOUT_MS = 15_000;

export class ErrorPey extends Error {
  constructor(
    public status: number,
    message: string,
    public tipo?: string,
    public requestId?: string,
    /** False when the request may have reached pey even though no response arrived. */
    public rechazoConfirmado = true,
  ) {
    super(message);
  }
}

type Metadata = Record<string, string | number | boolean | null>;

async function llamar<T>(apiKey: string, ruta: string, cuerpo: unknown): Promise<T> {
  // Importante: NO reintentamos automáticamente. Reintentar un POST podría crear
  // dos cobros distintos para la misma carga.
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${ruta}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (e) {
    // A timeout/network failure is ambiguous: pey may have created the charge before
    // the connection failed. Callers must preserve the CREANDO record for reconciliation.
    throw new ErrorPey(504, `No se pudo contactar a pey: ${(e as Error).message}`, undefined, undefined, false);
  }

  const texto = await res.text();
  let json: unknown = undefined;
  try {
    json = texto ? JSON.parse(texto) : undefined;
  } catch {
    /* respuesta no JSON */
  }

  if (!res.ok) {
    // Formato de error de pey: { error: { message, type, requestId } }
    const err = (json as { error?: { message?: string; type?: string; requestId?: string } })?.error;
    throw new ErrorPey(
      res.status,
      err?.message ?? `pey respondió ${res.status}`,
      err?.type,
      err?.requestId,
      // Client errors are explicit rejections; server errors can happen after creation.
      res.status >= 400 && res.status < 500,
    );
  }
  return json as T;
}

export interface CrearQrParams {
  montoPesos: number;
  concepto: string;
  expiracionSeg: number;
  numRef: string;
  metadata: Metadata;
  bankAccountId?: string;
}

/** POST /codi/qr → { id, qrString }. El QR se dibuja en el navegador desde qrString. */
export function crearQrCodi(apiKey: string, p: CrearQrParams) {
  return llamar<{ id: string; qrString: string; qrImage?: string | null }>(apiKey, "/codi/qr", {
    amount: p.montoPesos,
    concept: p.concepto.slice(0, 40),
    expiration: p.expiracionSeg,
    numRef: p.numRef,
    generateImage: false,
    metadata: p.metadata,
    ...(p.bankAccountId ? { bankAccountId: p.bankAccountId } : {}),
  });
}

export interface EnviarPushParams extends CrearQrParams {
  telefono: string; // 10 dígitos
}

/** POST /codi/pn → { transactionId, codiId }. Llega una solicitud de cobro a la app bancaria. */
export function enviarPushCodi(apiKey: string, p: EnviarPushParams) {
  return llamar<{ transactionId: string; codiId: string }>(apiKey, "/codi/pn", {
    amount: p.montoPesos,
    phoneNumber: p.telefono,
    concept: p.concepto.slice(0, 40),
    expiration: p.expiracionSeg,
    numRef: p.numRef,
    metadata: p.metadata,
    ...(p.bankAccountId ? { bankAccountId: p.bankAccountId } : {}),
  });
}
