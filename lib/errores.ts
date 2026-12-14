/** Error con código HTTP pensado para mostrarse al usuario. */
export class ErrorApp extends Error {
  constructor(
    public status: number,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Convierte cualquier error en una respuesta JSON segura (sin filtrar detalles internos). */
export function respuestaDeError(e: unknown): Response {
  if (e instanceof ErrorApp) {
    return Response.json({ error: e.message, ...e.extra }, { status: e.status });
  }
  console.error("[payload] error inesperado:", e);
  return Response.json({ error: "Ocurrió un error inesperado. Intenta de nuevo." }, { status: 500 });
}
