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
  // Guías extra para que los jueces siempre encuentren una sin pagar.
  {
    id: "c6",
    aeropuerto: AEROPUERTOS.MEX,
    awb: "999-61234504",
    hawb: "MXD-004601",
    pedimento: "26 47 9002 6001201",
    descripcion: "Cosméticos y artículos de cuidado personal",
    consignatario: "Belleza Demo Centro, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9002",
    piezas: 6,
    pesoKg: 140,
    diasEnAlmacen: 2,
  },
  {
    id: "c7",
    aeropuerto: AEROPUERTOS.NLU,
    awb: "999-62345614",
    pedimento: "26 47 9001 6001202",
    descripcion: "Herramienta eléctrica",
    consignatario: "Ferretera Ejemplo del Valle, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 4,
    pesoKg: 260,
    diasEnAlmacen: 3,
  },
  {
    id: "c8",
    aeropuerto: AEROPUERTOS.GDL,
    awb: "999-63456724",
    hawb: "MXD-004603",
    descripcion: "Sensores y tarjetas electrónicas",
    consignatario: "Tecnología Muestra Occidente, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 2,
    pesoKg: 38,
    diasEnAlmacen: 1,
  },
  {
    id: "c9",
    aeropuerto: AEROPUERTOS.MTY,
    awb: "999-64567834",
    pedimento: "26 47 9003 6001204",
    descripcion: "Refacciones para maquinaria agrícola",
    consignatario: "Agroindustrial Ficticia del Norte, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 8,
    pesoKg: 640,
    diasEnAlmacen: 5,
  },
  {
    id: "c10",
    aeropuerto: AEROPUERTOS.MEX,
    awb: "999-65678944",
    hawb: "MXD-004605",
    pedimento: "26 47 9002 6001205",
    descripcion: "Calzado deportivo",
    consignatario: "Deportes Prueba Metropolitana, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9002",
    piezas: 10,
    pesoKg: 310,
    diasEnAlmacen: 3,
  },
  {
    id: "c11",
    aeropuerto: AEROPUERTOS.NLU,
    awb: "999-66789052",
    descripcion: "Juguetes didácticos",
    consignatario: "Juguetería Demo Mexiquense, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 7,
    pesoKg: 220,
    diasEnAlmacen: 2,
  },
  {
    id: "c12",
    aeropuerto: AEROPUERTOS.GDL,
    awb: "999-70123465",
    hawb: "MXD-004607",
    pedimento: "26 47 9001 6001207",
    descripcion: "Muebles de oficina desarmados",
    consignatario: "Mobiliario Ejemplo Tapatío, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 15,
    pesoKg: 980,
    diasEnAlmacen: 6,
  },
  {
    id: "c13",
    aeropuerto: AEROPUERTOS.MTY,
    awb: "999-71234575",
    pedimento: "26 47 9003 6001208",
    descripcion: "Equipo de laboratorio",
    consignatario: "Laboratorios Muestra Regios, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 3,
    pesoKg: 75,
    diasEnAlmacen: 1,
  },
  {
    id: "c14",
    aeropuerto: AEROPUERTOS.MEX,
    awb: "999-72345685",
    hawb: "MXD-004609",
    descripcion: "Perfumería",
    consignatario: "Fragancias Ficticias de México, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9002",
    piezas: 5,
    pesoKg: 64,
    diasEnAlmacen: 2,
  },
  {
    id: "c15",
    aeropuerto: AEROPUERTOS.NLU,
    awb: "999-73456795",
    pedimento: "26 47 9002 6001210",
    descripcion: "Accesorios para celulares",
    consignatario: "Electrónica Demo Express, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9002",
    piezas: 9,
    pesoKg: 120,
    diasEnAlmacen: 4,
  },
  {
    id: "c16",
    aeropuerto: AEROPUERTOS.GDL,
    awb: "999-74567802",
    hawb: "MXD-004611",
    pedimento: "26 47 9003 6001211",
    descripcion: "Instrumentos musicales",
    consignatario: "Música Ejemplo de Jalisco, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9003",
    piezas: 2,
    pesoKg: 54,
    diasEnAlmacen: 1,
  },
  {
    id: "c17",
    aeropuerto: AEROPUERTOS.MTY,
    awb: "999-75678912",
    descripcion: "Piezas de aluminio para ensamble",
    consignatario: "Metalúrgica Prueba Industrial, S.A. de C.V.",
    agenteAduanal: "Agente aduanal ficticio · patente 9001",
    piezas: 11,
    pesoKg: 1500,
    diasEnAlmacen: 8,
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
