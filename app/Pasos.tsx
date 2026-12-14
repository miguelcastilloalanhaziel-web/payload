// Indicador del flujo de pago: 1 Consulta · 2 Pago · 3 Pase.

const PASOS = ["Consulta", "Pago", "Pase"] as const;

/** `actual` es el paso en curso (1, 2 o 3). Los anteriores se muestran como hechos. */
export default function Pasos({ actual }: { actual: 1 | 2 | 3 }) {
  return (
    <ol className="pasos" aria-label={`Paso ${actual} de 3: ${PASOS[actual - 1]}`}>
      {PASOS.map((nombre, i) => {
        const n = i + 1;
        const estado = n < actual ? "hecho" : n === actual ? "actual" : "pendiente";
        return (
          <li key={nombre} className={estado} aria-current={estado === "actual" ? "step" : undefined}>
            <span className="circulo" aria-hidden="true">
              {estado === "hecho" ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                n
              )}
            </span>
            <span className="texto">{nombre}</span>
          </li>
        );
      })}
    </ol>
  );
}
