import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Permite builds de verificación en un directorio aislado cuando OneDrive mantiene
  // archivos de `.next` bloqueados. Vercel usa el `.next` predeterminado.
  distDir: process.env.PAYLOAD_NEXT_DIST_DIR?.trim() || ".next",
};

export default nextConfig;
