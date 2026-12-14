import { notFound } from "next/navigation";
import { leerCobro, vistaPublica } from "@/lib/cobros";
import PantallaCobro from "./PantallaCobro";

export default async function PaginaCobro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cobro = await leerCobro(id);
  if (!cobro) notFound();
  return <PantallaCobro key={id} inicial={vistaPublica(cobro)} horaInicial={Date.now()} />;
}
