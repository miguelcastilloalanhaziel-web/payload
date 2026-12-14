export type Canal = "qr" | "push";
export type EstadoCobro = "PENDIENTE" | "PAGADO" | "EXPIRADO";

export interface Cobro {
  id: string;
  cargaId: string;
  awb: string;
  canal: Canal;
  /** Total del desglose (centavos). */
  montoTotal: number;
  /** Lo que realmente se pide en CoDi (centavos). Puede ser $0.01 en demo. */
  montoCobrado: number;
  concepto: string;
  numRef: string;
  /** IDC asignado por Banxico al QR (solo canal qr). */
  codiQrId?: string;
  qrString?: string;
  /** Folio CoDi de la notificación push (solo canal push). */
  codiPushId?: string;
  /** Últimos 4 dígitos del teléfono (no guardamos el número completo). */
  telefonoFinal?: string;
  /**
   * CREANDO: se guardó ANTES de pedirlo a pey (si pey lo crea pero algo falla después, el webhook
   * igual lo encuentra por su cobroId). PENDIENTE: pey confirmó el cobro. PAGADO: ya se pagó.
   */
  estado: "CREANDO" | "PENDIENTE" | "PAGADO";
  creadoEn: number;
  expiraEn: number;
  pagadoEn?: number;
  paseFolio?: string;
  simulado: boolean;
}

/** Evento de pago que pey envía por webhook (codi.qr.* y codi.pn.*). Formato plano. */
export interface EventoPagoPey {
  type: "codi.qr.payment_received" | "codi.pn.payment_received";
  amount: number;
  apiKeyId?: string;
  bankAccountId?: string;
  codiQrId?: string;
  concept?: string;
  datePaid: number;
  numRef?: string;
  transactionId: string;
  metadata?: {
    clabe?: string;
    bankCode?: number;
    accountType?: number;
    description?: string;
    trackingKey?: string;
    externalMetadata?: Record<string, string>;
  };
}

export interface Pase {
  folio: string;
  /** Firma que va dentro del QR del pase; la caseta la verifica. */
  token: string;
  cobroId: string;
  cargaId: string;
  awb: string;
  montoPagado: number;
  canal: Canal;
  transactionId: string;
  trackingKey?: string;
  numRef?: string;
  pagadoEn: number;
  emitidoEn: number;
  simulado: boolean;
}

export interface RegistroPago {
  transactionId: string;
  recibidoEn: number;
  pagadoEn: number;
  monto: number;
  canal: Canal;
  cobroId?: string;
  awb?: string;
  paseFolio?: string;
  trackingKey?: string;
  numRef?: string;
  simulado: boolean;
}

export type TipoIncidencia = "SIN_COBRO" | "CANAL_DISTINTO" | "MONTO_INSUFICIENTE" | "MONTO_EXCEDENTE" | "PAGO_DUPLICADO";

export interface Incidencia extends RegistroPago {
  tipo: TipoIncidencia;
  detalle: string;
}
