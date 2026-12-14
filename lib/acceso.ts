// Control de acceso al panel del recinto (pagos, montos e incidencias).
// Con la variable PANEL_CLAVE configurada, el navegador pide usuario y contraseña:
//   usuario: recinto · contraseña: el valor de PANEL_CLAVE
// En Vercel, si falta PANEL_CLAVE el panel queda CERRADO (nunca abierto por olvido).
// En tu computadora (npm run dev) sin PANEL_CLAVE queda abierto para trabajar cómodo.
import { NextResponse } from "next/server";

const USUARIO = "recinto";

/** Compara sin revelar por tiempo de respuesta cuántos caracteres coinciden. */
function iguales(a: string, b: string): boolean {
  let diferencia = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diferencia |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diferencia === 0;
}

function credenciales(req: Request): { usuario: string; clave: string } | null {
  const h = req.headers.get("authorization");
  if (!h?.startsWith("Basic ")) return null;
  try {
    const texto = atob(h.slice(6));
    const i = texto.indexOf(":");
    return i < 0 ? null : { usuario: texto.slice(0, i), clave: texto.slice(i + 1) };
  } catch {
    return null;
  }
}

export function accesoRecinto(req: Request) {
  const clave = process.env.PANEL_CLAVE?.trim();

  if (!clave) {
    if (!process.env.VERCEL && (req.method === "GET" || process.env.MODO_SIMULADO === "1")) return null;
    return new NextResponse("Panel cerrado: falta configurar PANEL_CLAVE.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const c = credenciales(req);
  if (c && iguales(c.usuario, USUARIO) && iguales(c.clave, clave)) return null;

  return new NextResponse("Acceso solo para el recinto.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Panel del recinto", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

