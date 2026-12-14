// Cargas y tarifas FICTICIAS para la demo. Ningún dato corresponde a personas, empresas
// o pedimentos reales. Ojo: el prefijo 999 SÍ existe (Air China); los números de guía son
// inventados y la app los trata siempre como demo (nunca los manda a la aerolínea).

export interface Carga {
  id: string;
  awb: string;
  hawb?: string;
  pedimento?: string;
  descripcion: string;
  consignatario: string;
  agenteAduanal: string;
  piezas: number;
  pesoKg: number;
  /** Días que lleva en almacén (se calcula la fecha de ingreso contra hoy). */
  diasEnAlmacen: number;
  /** Aeropuerto donde está el recinto que resguarda la carga. */
  aeropuerto: Aeropuerto;
  /** Si existe, la carga NO puede salir aunque esté pagada. */
  bloqueo?: string;
}

export interface Aeropuerto {
  /** Código IATA. */
  codigo: string;
  nombre: string;
  ciudad: string;
}

// Aeropuertos reales; las cargas, recintos y empresas siguen siendo ficticios.
export const AEROPUERTOS = {
  MEX: { codigo: "MEX", nombre: "Aeropuerto Internacional de la Ciudad de México (AICM)", ciudad: "Ciudad de México" },
  NLU: { codigo: "NLU", nombre: "Aeropuerto Internacional Felipe Ángeles (AIFA)", ciudad: "Zumpango, Edo. Méx." },
  GDL: { codigo: "GDL", nombre: "Aeropuerto Internacional de Guadalajara", ciudad: "Guadalajara, Jal." },
  MTY: { codigo: "MTY", nombre: "Aeropuerto Internacional de Monterrey", ciudad: "Apodaca, N.L." },
} satisfies Record<string, Aeropuerto>;

export const RECINTO = {
  nombre: "Terminal de Carga Demo",
  descripcion: "Recinto fiscalizado ficticio para demostración",
};

const CARGAS: Carga[] = [
  {
    id: "c1",
    aeropuerto: AEROPUERTOS.NLU,
    awb: "999-12345675",
    hawb: "MXD-004512",
    pedimento: "26 47 9001 6000123",
    descripcion: "Refacciones automotrices",
    consignatario: "Importadora Demo Norte, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 3,
    pesoKg: 412,
    diasEnAlmacen: 4,
  },
  {
    id: "c2",
    aeropuerto: AEROPUERTOS.MEX,
    awb: "999-23456786",
    pedimento: "26 47 9002 6000456",
    descripcion: "Equipo médico (monitores)",
    consignatario: "Distribuidora Ejemplo Salud, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9002",
    piezas: 2,
    pesoKg: 186,
    diasEnAlmacen: 2,
  },
  {
    id: "c3",
    aeropuerto: AEROPUERTOS.GDL,
    awb: "999-34567890",
    hawb: "MXD-004530",
    pedimento: "26 47 9001 6000789",
    descripcion: "Textiles y prendas de vestir",
    consignatario: "Comercializadora Muestra, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 12,
    pesoKg: 1250,
    diasEnAlmacen: 7,
  },
  {
    id: "c4",
    aeropuerto: AEROPUERTOS.MTY,
    awb: "999-45678905",
    descripcion: "Componentes electrónicos",
    consignatario: "Electrónica Prueba, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 5,
    pesoKg: 95,
    diasEnAlmacen: 1,
  },
  {
    id: "c5",
    aeropuerto: AEROPUERTOS.NLU,
    awb: "999-56789014",
    hawb: "MXD-004588",
    pedimento: "26 47 9003 6001011",
    descripcion: "Maquinaria ligera",
    consignatario: "Industrial Ficticia, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 1,
    pesoKg: 2300,
    diasEnAlmacen: 9,
    bloqueo: "Reconocimiento aduanero pendiente",
  },
];

/** Tarifas ficticias en centavos. */
export const TARIFAS = {
  almacenajePorKgDia: 45, // $0.45 por kg por día
  almacenajeMinimoDia: 25_000, // $250 mínimo por día
  maniobrasPorKg: 110, // $1.10 por kg
  maniobrasMinimo: 35_000, // $350 mínimo
  ivaPorcentaje: 16,
};

export interface LineaDesglose {
  concepto: string;
  detalle: string;
  importe: number; // centavos
}

export interface Desglose {
  lineas: LineaDesglose[];
  subtotal: number;
  iva: number;
  total: number;
}

export function calcularDesglose(c: Carga): Desglose {
  const porDia = Math.max(c.pesoKg * TARIFAS.almacenajePorKgDia, TARIFAS.almacenajeMinimoDia);
  const almacenaje = porDia * c.diasEnAlmacen;
  const maniobras = Math.max(c.pesoKg * TARIFAS.maniobrasPorKg, TARIFAS.maniobrasMinimo);
  const subtotal = almacenaje + maniobras;
  const iva = Math.round((subtotal * TARIFAS.ivaPorcentaje) / 100);
  return {
    lineas: [
      {
        concepto: "Almacenaje",
        detalle: `${c.diasEnAlmacen} día(s) × ${c.pesoKg.toLocaleString("es-MX")} kg`,
        importe: almacenaje,
      },
      {
        concepto: "Maniobras",
        detalle: `${c.piezas} pieza(s), ${c.pesoKg.toLocaleString("es-MX")} kg`,
        importe: maniobras,
      },
    ],
    subtotal,
    iva,
    total: subtotal + iva,
  };
}

export function fechaIngreso(c: Carga, ahora = Date.now()): number {
  return ahora - c.diasEnAlmacen * 24 * 60 * 60 * 1000;
}

const normalizar = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");

/** Busca por AWB, HAWB o pedimento, ignorando espacios y guiones. */
export function buscarCarga(texto: string): Carga | undefined {
  const q = normalizar(texto);
  if (q.length < 6) return undefined;
  return CARGAS.find((c) =>
    [c.awb, c.hawb, c.pedimento].some((v) => v && normalizar(v) === q),
  );
}

export function cargaPorId(id: string): Carga | undefined {
  return CARGAS.find((c) => c.id === id);
}

export function todasLasCargas(): Carga[] {
  return CARGAS;
}
