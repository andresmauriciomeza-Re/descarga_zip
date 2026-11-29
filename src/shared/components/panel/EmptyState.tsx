import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";

/** Pantalla sin resultados: ícono, título y una frase que dice qué hacer. */
export function VacioEstado({
  icono: Icono,
  titulo,
  children,
  accion,
  compacto = false,
}: {
  icono: LucideIcon;
  titulo: string;
  children?: ReactNode;
  accion?: ReactNode;
  /** Versión baja, para una sección dentro de la pantalla. */
  compacto?: boolean;
}) {
  return (
    <section className={`pn-vacio${compacto ? " pn-vacio--compacto" : ""}`}>
      <div className="pn-vacio__icono">
        <Icono size={40} aria-hidden="true" />
      </div>
      <h2>{titulo}</h2>
      {children && <p>{children}</p>}
      {accion}
    </section>
  );
}

/** Hay registros, pero la búsqueda o el filtro no dejan ninguno. */
export function SinResultados({
  icono,
  busqueda = "",
  sinTexto,
  onLimpiar,
  textoBoton = "Limpiar búsqueda y filtros",
  compacto,
}: {
  icono: LucideIcon;
  busqueda?: string;
  /** Título cuando no hay texto escrito y solo es el filtro. */
  sinTexto: string;
  onLimpiar: () => void;
  textoBoton?: string;
  compacto?: boolean;
}) {
  const texto = busqueda.trim();
  return (
    <VacioEstado
      icono={icono}
      compacto={compacto}
      titulo={texto ? `No encontramos resultados para “${texto}”` : sinTexto}
      accion={<BotonAccion onClick={onLimpiar}>{textoBoton}</BotonAccion>}
    >
      {texto ? "Revisa cómo lo escribiste o quita la búsqueda y los filtros." : "Prueba con otro filtro."}
    </VacioEstado>
  );
}

/** Mientras carga: la forma de tres tarjetas. `texto` lo lee el lector de pantalla. */
export function EsqueletoTarjetas({ texto }: { texto: string }) {
  return (
    <div className="pn-lista" role="status">
      <span className="sr-only">{texto}</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="pn-fila pn-esqueleto" aria-hidden="true">
          <div className="pn-esqueleto__nombre">
            <span />
            <span />
          </div>
          <span className="pn-esqueleto__dato" />
          <span className="pn-esqueleto__dato" />
          <span className="pn-esqueleto__accion" />
        </div>
      ))}
    </div>
  );
}
