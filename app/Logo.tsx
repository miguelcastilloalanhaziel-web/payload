// Logo de Payload: una "P" con una flecha de salida recortada y el cuadro verde.
// Redibujado en SVG a partir de los diseños de la carpeta LOGOS para que se vea nítido a cualquier tamaño.
// El hueco de la flecha es transparente (evenodd): funciona sobre fondo claro u oscuro.

export const LOGO_VIEWBOX = "245 240 540 540";
export const LOGO_P =
  "M284 255H541A201 201 0 0 1 541 657H462V768H284Z" +
  "M372 345H462V412H551V358L655 457L551 557V500H462V568H372Z";
export const LOGO_VERDE = "#13b27f";

export default function Logo({ tamano = 30, color = "currentColor" }: { tamano?: number; color?: string }) {
  return (
    <svg width={tamano} height={tamano} viewBox={LOGO_VIEWBOX} aria-hidden="true">
      <path d={LOGO_P} fill={color} fillRule="evenodd" />
      <rect x="394" y="367" width="44" height="44" fill={LOGO_VERDE} />
    </svg>
  );
}
