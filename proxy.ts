import { NextResponse, type NextRequest } from "next/server";
import { accesoRecinto } from "./lib/acceso";

export function proxy(req: NextRequest) {
  return accesoRecinto(req) ?? NextResponse.next();
}

export const config = { matcher: ["/panel", "/panel/:path*"] };
