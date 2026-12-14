"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

/** El QR del pase es una URL a /caseta: el vigilante lo escanea con la cámara del celular. */
export default function QrPase({ token }: { token: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(`${window.location.origin}/caseta?t=${encodeURIComponent(token)}`);
  }, [token]);

  if (!url) return <div className="qr-caja" />;
  return (
    <>
      <div className="qr-caja">
        <QRCodeSVG value={url} size={220} level="M" marginSize={4} title="QR del pase de salida" />
      </div>
      <a className="enlace-caseta" href={url} target="_blank" rel="noopener noreferrer">Verificar en caseta ↗</a>
    </>
  );
}
