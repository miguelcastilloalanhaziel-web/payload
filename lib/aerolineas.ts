// Guías aéreas (AWB) reales: los 3 primeros dígitos son el prefijo IATA de la aerolínea y los
// 8 siguientes el número de guía. El último de esos 8 es un dígito verificador (los 7 previos
// módulo 7), así que se detectan errores de captura sin consultar a nadie.
//
// Payload NO lee las páginas de las aerolíneas: solo manda al usuario a su página OFICIAL de
// seguimiento para que vea ahí el estatus. Prefijos y enlaces verificados en fuentes públicas
// (sitios oficiales de cada aerolínea) el 11 dic 2026. Solo se arma el enlace "con guía" donde
// ese formato aparece en enlaces oficiales; en las demás se abre la página y se copia la guía.
// Para los demás prefijos (lib/prefijos-iata.ts) se sabe la aerolínea pero no hay página verificada:
// el botón busca su página de rastreo en lugar de inventar una dirección.

import { PREFIJOS_IATA } from "./prefijos-iata";

export interface Aerolinea {
  prefijo: string;
  nombre: string;
  /** Página oficial de seguimiento de carga. */
  rastreo: string;
  /** Si la página acepta la guía en el enlace: usa {prefijo} y {numero}. */
  rastreoConGuia?: string;
}

const AEROLINEAS: Aerolinea[] = [
  // México
  { prefijo: "139", nombre: "Aeroméxico Cargo", rastreo: "https://amcargo.aeromexico.com/track/",
    rastreoConGuia: "https://amcargo.aeromexico.com/seguimiento/resultado/{prefijo}-{numero}" },
  { prefijo: "865", nombre: "Mas (MasAir)", rastreo: "https://masair.smartkargo.com/TrackFrame.aspx" },
  { prefijo: "036", nombre: "Volaris Cargo", rastreo: "https://volarisy4.smartkargo.com/Login.aspx" },
  { prefijo: "621", nombre: "Volaris Cargo", rastreo: "https://volarisq6.smartkargo.com/" },
  { prefijo: "370", nombre: "Volaris Cargo", rastreo: "https://volarisn3.smartkargo.com/Login.aspx" },
  { prefijo: "873", nombre: "AeroUnión", rastreo: "https://www.aviancacargomexico.com/icargoauportal/portal/loginFlow" },
  { prefijo: "355", nombre: "Estafeta Carga Aérea", rastreo: "https://www.estafeta.com/rastrear-carga-aerea" },
  // América
  { prefijo: "001", nombre: "American Airlines Cargo", rastreo: "https://www.aacargo.com/AACargo/tracking",
    rastreoConGuia: "https://www.aacargo.com/mobile/tracking-details.html?awb={prefijo}{numero}" },
  { prefijo: "016", nombre: "United Cargo", rastreo: "https://www.unitedcargo.com/en/us/track",
    rastreoConGuia: "https://www.unitedcargo.com/en/us/track/awb/{prefijo}-{numero}" },
  { prefijo: "006", nombre: "Delta Cargo", rastreo: "https://www.deltacargo.com/Cargo/" },
  { prefijo: "014", nombre: "Air Canada Cargo", rastreo: "https://www.aircanada.com/cargo/tracking" },
  { prefijo: "230", nombre: "Copa Cargo", rastreo: "https://www.copacargo.com/" },
  { prefijo: "729", nombre: "Avianca Cargo", rastreo: "https://www.aviancacargo.com/" },
  { prefijo: "045", nombre: "LATAM Cargo", rastreo: "https://www.latamcargo.com/en/trackshipment" },
  { prefijo: "145", nombre: "LATAM Cargo", rastreo: "https://www.latamcargo.com/en/trackshipment" },
  { prefijo: "549", nombre: "LATAM Cargo", rastreo: "https://www.latamcargo.com/en/trackshipment" },
  { prefijo: "023", nombre: "FedEx", rastreo: "https://www.fedex.com/en-us/tracking.html" },
  // Europa
  { prefijo: "020", nombre: "Lufthansa Cargo", rastreo: "https://www.lufthansa-cargo.com/en/eservices/etracking",
    rastreoConGuia: "https://www.lufthansa-cargo.com/en/eservices/etracking/tracking/-/awb/{prefijo}/{numero}" },
  { prefijo: "057", nombre: "Air France Cargo", rastreo: "https://www.afklcargo.com/mycargo/shipment/singlesearch" },
  { prefijo: "074", nombre: "KLM Cargo", rastreo: "https://www.afklcargo.com/mycargo/shipment/singlesearch" },
  { prefijo: "075", nombre: "Iberia (IAG Cargo)", rastreo: "https://www.iagcargo.com/" },
  { prefijo: "125", nombre: "British Airways (IAG Cargo)", rastreo: "https://www.iagcargo.com/" },
  { prefijo: "172", nombre: "Cargolux", rastreo: "https://www.cargolux.com/track-and-trace/" },
  { prefijo: "235", nombre: "Turkish Cargo", rastreo: "https://www.turkishcargo.com/en/cargo-tracking" },
  // Medio Oriente y Asia
  { prefijo: "176", nombre: "Emirates SkyCargo", rastreo: "https://www.skycargo.com/shipping-services/track-shipments",
    rastreoConGuia: "https://www.skycargo.com/shipping-services/track-shipments?type=AWB&id={prefijo}-{numero}" },
  { prefijo: "157", nombre: "Qatar Airways Cargo", rastreo: "https://www.qrcargo.com/s/track-your-shipment" },
  { prefijo: "160", nombre: "Cathay Cargo", rastreo: "https://www.cathaycargo.com/en-us/track-and-trace.html" },
  { prefijo: "180", nombre: "Korean Air Cargo", rastreo: "https://cargo.koreanair.com/en/tracking" },
  { prefijo: "784", nombre: "China Southern Cargo", rastreo: "https://tang.csair.com/EN/WebFace/Tang.WebFace.Cargo/AgentAwbBrower.aspx" },

  // Segunda verificación (11 dic 2026): aerolíneas con carga hacia México. Enlaces tomados de sitios
  // oficiales o de URLs oficiales indexadas. Sin incluir por no poder confirmarlos: JetBlue, Condor,
  // Air Transat, ABX, Sky Airline, Arajet, Viva Aerobus y Western Global.
  { prefijo: "205", nombre: "ANA Cargo", rastreo: "https://www.anacargo.jp/en/int/" },
  { prefijo: "131", nombre: "JAL Cargo (Japan Airlines)", rastreo: "https://www.jal.co.jp/en/jalcargo/inter/awb/" },
  { prefijo: "999", nombre: "Air China Cargo", rastreo: "https://www.airchinacargo.com/cargo_en/gzcx/hkyd/list/index_pc.html" },
  { prefijo: "112", nombre: "China Cargo Airlines (China Eastern)", rastreo: "https://www.ckair.com/" },
  { prefijo: "297", nombre: "China Airlines Cargo", rastreo: "https://cargo.china-airlines.com/CCNetv2/content/manage/ShipmentTracking.aspx" },
  { prefijo: "695", nombre: "EVA Air Cargo", rastreo: "https://www.brcargo.com/NEC_WEB/Tracking/QuickTracking/" },
  { prefijo: "988", nombre: "Asiana Cargo (AirZeta)", rastreo: "https://portal.airzetacargo.com/tracking/viewTraceAirWaybill.do?lang=en" },
  { prefijo: "618", nombre: "Singapore Airlines Cargo", rastreo: "https://www.siacargo.com/ccn/ShipmentTrack.aspx" },
  { prefijo: "607", nombre: "Etihad Cargo", rastreo: "https://www.etihadcargo.com/content/eag/egcmc/etihadcargo/global/en/e-services.html" },
  { prefijo: "065", nombre: "Saudia Cargo", rastreo: "https://www.saudiacargo.com/en/digital-services?tab=trackShipment" },
  { prefijo: "071", nombre: "Ethiopian Cargo", rastreo: "https://cargo.ethiopianairlines.com/my-cargo/track-your-shipment" },
  { prefijo: "501", nombre: "Silk Way West", rastreo: "https://www.silkwaywest.com/e-services/shipment-tracking/" },
  { prefijo: "724", nombre: "Swiss WorldCargo", rastreo: "https://www.swissworldcargo.com/en/track_trace_backup" },
  { prefijo: "996", nombre: "Air Europa Cargo", rastreo: "http://www.aireuropacargo.com/index.asp",
    rastreoConGuia: "http://www.aireuropacargo.com/index.asp?prefix={prefijo}&serial={numero}" },
  { prefijo: "047", nombre: "TAP Air Cargo", rastreo: "https://www.tapcargo.com/en/e-tracking-results" },
  { prefijo: "044", nombre: "Aerolíneas Argentinas Cargo", rastreo: "https://cargo.aerolineas.com.ar/es-ar" },
  { prefijo: "134", nombre: "Avianca", rastreo: "https://www.aviancacargo.com/index.aspx" },
  { prefijo: "027", nombre: "Alaska Air Cargo", rastreo: "https://www.alaskacargo.com/" },
  { prefijo: "526", nombre: "Southwest Cargo", rastreo: "https://www.swacargo.com/swacargo_com_ui/manage/tracking" },
  { prefijo: "838", nombre: "WestJet Cargo", rastreo: "https://www.westjetcargo.com/en-ca/shipment-services/track-shipment" },
  { prefijo: "489", nombre: "Cargojet", rastreo: "https://km.cargojet.com/ords/f?p=102:857" },
  { prefijo: "272", nombre: "Kalitta Air", rastreo: "https://www.kalittaair.com/utilities/track-cargo" },
  { prefijo: "810", nombre: "Amerijet", rastreo: "https://amerijet.com/air-waybill-tracking/" },
  { prefijo: "416", nombre: "National Airlines", rastreo: "https://www.nationalaircargo.com/track-your-shipment/" },
  { prefijo: "403", nombre: "Polar Air Cargo", rastreo: "https://polaraircargo.com/TrackAndTraceUI/WebForm1.aspx",
    rastreoConGuia: "https://polaraircargo.com/TrackAndTraceUI/WebForm1.aspx?pe={prefijo}&se={numero}" },
  { prefijo: "369", nombre: "Atlas Air", rastreo: "https://jumpseat.atlasair.com/aa/tracktracehtml/TrackTrace.html",
    rastreoConGuia: "https://jumpseat.atlasair.com/aa/tracktracehtml/TrackTrace.html?pe={prefijo}&se={numero}" },
  { prefijo: "936", nombre: "DHL Aviation", rastreo: "https://aviationcargo.dhl.com/track/",
    rastreoConGuia: "https://aviationcargo.dhl.com/track/{prefijo}-{numero}" },
  // Dato proporcionado por el equipo (11 dic 2026): DHL Aéreo Expreso (DHL de Guatemala), prefijo 947.
  { prefijo: "947", nombre: "DHL Aéreo Expreso", rastreo: "https://www.dhl.com/mx-en/home/tracking.html" },
  { prefijo: "406", nombre: "UPS Airlines", rastreo: "https://www.aircargo.ups.com/en-US/Tracking",
    rastreoConGuia: "https://www.aircargo.ups.com/en-US/Tracking?awbPrefix={prefijo}&awbNumber={numero}" },
];


export interface InfoGuia {
  prefijo: string;
  numero: string;
  /** Número capturado, normalizado sin completar dígitos faltantes. */
  awb: string;
  /** null cuando solo se pudo identificar el prefijo. */
  digitoValido: boolean | null;
  /** Guía ficticia de la demo de Payload: no se manda a ninguna aerolínea. */
  demo: boolean;
  aerolinea?: { nombre: string; prefijo: string; codigo?: string };
  rastreoUrl?: string;
  /**
   * prellenado: página oficial que abre ya con la guía.
   * oficial: página oficial de rastreo (la guía se copia).
   * busqueda: no hay página verificada; el enlace busca la página de rastreo de esa aerolínea.
   */
  rastreoTipo?: "prellenado" | "oficial" | "busqueda";
}

/** El prefijo identifica al transportista incluso si aún falta parte del número. */
export function analizarGuia(texto: string): InfoGuia | null {
  const limpio = texto.trim().replace(/[‐‑‒–—−]/g, "-");
  if (!/^[\d\s-]+$/.test(limpio)) return null;
  const d = limpio.replace(/\D/g, "");
  if (d.length < 3 || d.length > 11) return null;

  const prefijo = d.slice(0, 3);
  const numero = d.slice(3);
  const digitoValido = numero.length === 8
    ? Number(numero.slice(0, 7)) % 7 === Number(numero[7])
    : null;
  const info: InfoGuia = {
    prefijo,
    numero,
    awb: numero ? `${prefijo}-${numero}` : prefijo,
    digitoValido,
    demo: false,
  };

  const iata = PREFIJOS_IATA[prefijo];
  const a = AEROLINEAS.find((x) => x.prefijo === prefijo);
  if (a) {
    info.aerolinea = { nombre: a.nombre, prefijo, codigo: iata?.codigo };
    const plantilla = digitoValido && a.rastreoConGuia;
    info.rastreoTipo = plantilla ? "prellenado" : "oficial";
    info.rastreoUrl = plantilla
      ? plantilla.replace("{prefijo}", prefijo).replace("{numero}", numero)
      : a.rastreo;
  } else if (iata) {
    info.aerolinea = { nombre: iata.nombre, prefijo, codigo: iata.codigo };
    info.rastreoTipo = "busqueda";
    info.rastreoUrl =
      "https://www.google.com/search?q=" + encodeURIComponent(`${iata.nombre} cargo tracking AWB ${prefijo}`);
  }
  return info;
}

/** Las guías de la demo son ficticias: se muestran como demo y nunca se mandan a una aerolínea. */
export function comoGuiaDemo(info: InfoGuia | null): InfoGuia | null {
  if (!info) return null;
  return { ...info, demo: true, aerolinea: undefined, rastreoUrl: undefined, rastreoTipo: undefined };
}

export function todasLasAerolineas(): Aerolinea[] {
  return AEROLINEAS;
}

export function totalPrefijosConocidos(): number {
  return new Set([...Object.keys(PREFIJOS_IATA), ...AEROLINEAS.map((a) => a.prefijo)]).size;
}
