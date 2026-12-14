import { RECINTO, todasLasCargas } from "@/lib/cargas";
import Recorrido from "./Recorrido";
import BuscarCarga from "./BuscarCarga";

export default async function Inicio({ searchParams }: { searchParams: Promise<{ guia?: string; metodo?: string }> }) {
  const { guia, metodo } = await searchParams;
  const ejemplos = todasLasCargas().map((c) => c.awb);
  return (
    <>
      <section className="portada">
        <h1>Tu carga, <span>lista para salir.</span></h1>
        <p className="lead">Consulta tu guía. Nosotros te guiamos.</p>
        <BuscarCarga ejemplos={ejemplos} inicial={guia?.slice(0, 40)} preferirCelular={metodo === "push"} />
      </section>

      <section id="como-funciona" className="seccion">
        <div className="contenedor">
          <Recorrido />
          <div className="beneficios revelar">
            <div className="beneficio"><strong>$0</strong><span>de comisión por pagar con CoDi</span></div>
            <div className="beneficio"><strong>Segundos</strong><span>del pago al pase de salida</span></div>
            <div className="beneficio"><strong>24/7</strong><span>pagas a cualquier hora, desde tu banco</span></div>
            <div className="beneficio"><strong>2 formas</strong><span>escanea el QR o recibe el cobro en tu celular</span></div>
          </div>
          <p className="centro sub" style={{ margin: "18px 0 0", fontSize: "0.88rem" }}>
            Demo en {RECINTO.nombre}: {RECINTO.descripcion.toLowerCase()}.
          </p>
        </div>
      </section>
      <div style={{ height: 56 }} />
    </>
  );
}
