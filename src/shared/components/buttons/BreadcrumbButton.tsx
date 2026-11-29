import type { ReactNode } from "react";

/**
 * Botón de salida de una pantalla («Volver a la lista», «Salir sin guardar»):
 * va arriba del título, alineado a la izquierda. Ponlo antes del encabezado:
 * <BotonRuta><BotonAccion>Volver a la lista</BotonAccion></BotonRuta>.
 */
export function BotonRuta({ children }: { children: ReactNode }) {
  return <div className="pn-volver">{children}</div>;
}
