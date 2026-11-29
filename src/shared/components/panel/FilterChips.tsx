import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, Funnel, Shapes, type LucideIcon } from "lucide-react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";

export interface OpcionFiltro {
  valor: string;
  etiqueta: string;
  /** Cantidad opcional: se muestra como «(2)». */
  contador?: number;
}

/** Panel que reúne el buscador y los grupos de chips de un listado. */
export function BarraFiltros({
  activos,
  onLimpiar,
  children,
}: {
  /** Cuántos criterios (búsqueda o grupos) no están en su valor inicial. */
  activos: number;
  onLimpiar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="pn-barra-filtros">
      {children}
      <div className="pn-barra-filtros__activos" aria-live="polite">
        {activos > 0 && (
          <>
            <span>{activos === 1 ? "1 filtro activo" : `${activos} filtros activos`}</span>
            <BotonAccion
              onClick={() => {
                onLimpiar();
                // El botón desaparece: el foco pasa al buscador.
                ref.current?.querySelector("input")?.focus({ preventScroll: true });
              }}
            >
              Limpiar
            </BotonAccion>
          </>
        )}
      </div>
    </div>
  );
}

const ICONO_GRUPO: Record<string, LucideIcon> = { "Ordenar por": ArrowUpDown, Clase: Shapes };
/** Ancho del degradado: un chip enfocado o activo no debe quedar debajo. */
const MARGEN = 32;

/** «Mostrar:» + botones tipo píldora. El activo va en negro con texto blanco. */
export function FiltrosChips({
  opciones,
  valor,
  onChange,
  titulo = "Mostrar:",
  desplazable = false,
}: {
  opciones: OpcionFiltro[];
  valor: string;
  onChange: (valor: string) => void;
  titulo?: string;
  /** Muchas opciones: siempre en una fila, con botones ‹ › si no caben. */
  desplazable?: boolean;
}) {
  const nombre = titulo.replace(/:$/, "");
  const Icono = ICONO_GRUPO[nombre] ?? Funnel;
  const marco = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const [mas, setMas] = useState({ desborda: false, izquierda: false, derecha: false });

  const medir = () => {
    const p = pista.current;
    const m = marco.current;
    if (!p || !m) return;
    // Se compara con el marco (incluye los botones) para que no parpadeen.
    const desborda = p.scrollWidth > m.clientWidth + 1;
    const izquierda = p.scrollLeft > 1;
    const derecha = p.scrollLeft + p.clientWidth < p.scrollWidth - 1;
    setMas((a) => a.desborda === desborda && a.izquierda === izquierda && a.derecha === derecha ? a : { desborda, izquierda, derecha });
  };
  /** Desplaza solo la fila (nunca la página) hasta dejar el chip a la vista. */
  const ver = (chip: Element) => {
    const p = pista.current;
    if (!p || p.scrollWidth <= p.clientWidth) return;
    const c = chip.getBoundingClientRect();
    const r = p.getBoundingClientRect();
    if (c.left < r.left + MARGEN) p.scrollLeft -= r.left + MARGEN - c.left;
    else if (c.right > r.right - MARGEN) p.scrollLeft += c.right - (r.right - MARGEN);
  };

  useEffect(medir);
  useEffect(() => {
    if (!marco.current || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(marco.current);
    if (pista.current) observador.observe(pista.current);
    return () => observador.disconnect();
  }, []);
  // Al entrar (y al cargar las opciones o cambiar de filtro) se ve el activo.
  useEffect(() => {
    const activo = pista.current?.querySelector('[aria-pressed="true"]');
    if (activo) ver(activo);
  }, [valor, opciones.length, mas.desborda]);

  const flecha = (sentido: -1 | 1) => {
    const hay = sentido < 0 ? mas.izquierda : mas.derecha;
    const Flecha = sentido < 0 ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        className="pn-filtros__flecha"
        aria-label={`Ver más categorías a la ${sentido < 0 ? "izquierda" : "derecha"}`}
        aria-disabled={!hay}
        tabIndex={hay ? 0 : -1}
        onMouseDown={(e) => { if (!hay) e.preventDefault(); }}
        onClick={() => { if (hay && pista.current) pista.current.scrollBy({ left: sentido * pista.current.clientWidth * 0.7, behavior: "smooth" }); }}
      >
        <Flecha size={20} aria-hidden="true" />
      </button>
    );
  };

  return (
    <div className={`pn-filtros${desplazable ? " pn-filtros--desplazable" : ""}`} role="group" aria-label={nombre}>
      <span className="pn-filtros__titulo">
        <Icono size={16} aria-hidden="true" />
        {titulo}
      </span>
      <div ref={marco} className="pn-filtros__marco">
        {desplazable && mas.desborda && flecha(-1)}
        <div
          ref={pista}
          className="pn-filtros__pista"
          data-izquierda={mas.izquierda || undefined}
          data-derecha={mas.derecha || undefined}
          onScroll={medir}
          // Solo con teclado: mover la fila al hacer clic haría perder el clic.
          onFocus={(e: FocusEvent) => { if (e.target.matches(":focus-visible")) ver(e.target); }}
        >
          {opciones.map((o) => (
            <button
              key={o.valor}
              type="button"
              className="pn-chip"
              aria-pressed={o.valor === valor}
              onClick={() => onChange(o.valor)}
            >
              {o.etiqueta}
              {o.contador !== undefined && ` (${o.contador})`}
            </button>
          ))}
        </div>
        {desplazable && mas.desborda && flecha(1)}
      </div>
    </div>
  );
}
