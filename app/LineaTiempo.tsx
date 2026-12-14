import { fechaLocal } from "@/lib/fechas";
import type { Seguimiento } from "@/lib/seguimiento";

export default function LineaTiempo({ datos: d }: { datos: Seguimiento }) {
  const impedimento = !d.retirado && d.bloqueo;
  const etapas = [
    { titulo: "Carga recibida", fecha: d.ingreso, nota: "Ingreso estimado · demo" },
    { titulo: "Tarifas calculadas", fecha: d.calculo, nota: "Tarifas de demostración" },
    { titulo: d.pagado ? "Pago confirmado" : "Pago pendiente", fecha: d.pagado,
      nota: d.simulado ? "Pago simulado" : d.pagado ? "CoDi" : d.pendiente?.verificando ? "Verificando solicitud" : d.pendiente ? "Cobro CoDi en curso" : "Paga con CoDi para obtener tu pase" },
    { titulo: "Pase de salida", fecha: d.emitido, nota: d.emitido ? "QR emitido" : "Se genera al confirmar el pago" },
    { titulo: impedimento ? "Salida bloqueada" : d.retirado ? "Validación en caseta" : "Validación del recinto",
      fecha: d.retirado, nota: impedimento || (d.retirado ? "Verificada al retirar · demo" : d.emitido ? "Presenta tu QR en caseta · demo" : "Pendiente · demo") },
    { titulo: d.retirado ? "Carga retirada" : "Retiro de la carga", fecha: d.retirado, nota: d.retirado ? "Pase utilizado" : "Pendiente de salida" },
  ];
  const actual = etapas.findIndex(e => !e.fecha);
  return (
    <section className="seguimiento" aria-label="Seguimiento de la carga">
      <div className="seguimiento-cabecera">
        <h2>Estado de tu carga</h2><small>Hora de CDMX</small>
      </div>
      <ol>
        {etapas.map((e, i) => (
          <li key={i} className={e.fecha ? "completo" : i === 4 && impedimento ? "detenido" : actual === i ? "en-curso" : ""}
            aria-current={actual === i ? "step" : undefined}>
            <span className="hito" aria-hidden="true">{e.fecha ? "✓" : i === 4 && impedimento ? "!" : i + 1}</span>
            <div><strong>{e.titulo}</strong><small>{e.nota}</small></div>
            {e.fecha && <time dateTime={new Date(e.fecha).toISOString()}>{fechaLocal(e.fecha)}</time>}
          </li>
        ))}
      </ol>
    </section>
  );
}
