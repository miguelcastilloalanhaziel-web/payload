"use client";

import { useState } from "react";

export default function Confirmar({ token, awb }: { token: string; awb: string }) {
  const [abierto, abrir] = useState(false);
  if (!abierto) return <button className="boton grande ancho" onClick={() => abrir(true)}>Registrar salida</button>;
  return (
    <form className="tarjeta columna confirmar" action="/panel/confirmar" method="post">
      <input type="hidden" name="pase" value={token} />
      <input type="hidden" name="confirmar" value="si" />
      <div>
        <h2>¿Confirmas el retiro de la guía {awb}?</h2>
        <p>Solo para personal del recinto. Al confirmar, el pase quedará utilizado y no podrá volver a dar salida.</p>
      </div>
      <div className="acciones">
        <button className="boton" type="submit">Confirmar salida</button>
        <button className="boton claro" type="button" onClick={() => abrir(false)}>Cancelar</button>
      </div>
    </form>
  );
}
