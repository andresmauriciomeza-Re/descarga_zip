import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { useIdioma } from "@/shared/i18n";

/** Tamaño de página de los listados del panel. Único lugar donde se define. */
export const REGISTROS_POR_PAGINA = 5;

/** Si la página actual queda fuera de rango (se borró o se filtró el último
 *  registro), pasa a la última válida. Devuelve la página que se debe mostrar. */
export function usePaginaValida(page: number, setPage: (pagina: number) => void, total: number, porPagina: number): number {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  useEffect(() => {
    // Con total 0 no se toca: puede ser que la lista aún esté cargando.
    if (total > 0 && page > ultima) setPage(ultima);
  }, [page, setPage, total, ultima]);
  return Math.min(Math.max(page, 1), ultima);
}

/** Navegación y conteo de registros, con cinco por página. */
export function PaginadorGrande({
  pagina,
  total,
  onCambiar,
}: {
  /** Página actual, desde 1. */
  pagina: number;
  /** Total de registros (no de páginas). */
  total: number;
  onCambiar: (pagina: number) => void;
}) {
  const { t } = useIdioma();
  const ref = useRef<HTMLElement>(null);
  const paginas = Math.max(1, Math.ceil(total / REGISTROS_POR_PAGINA));
  if (total === 0) return null;

  const cuenta = total === 1 ? t("comun.unRegistro") : t("comun.registros", { total });
  const ir = (destino: number) => {
    onCambiar(destino);
    // El foco y la vista vuelven al comienzo de la lista.
    requestAnimationFrame(() => {
      const contenedor = ref.current?.parentElement;
      const lista = contenedor?.querySelector<HTMLElement>("[data-paginador-inicio]")
        ?? contenedor?.querySelector<HTMLElement>(".pn-lista");
      if (!lista) return;
      lista.tabIndex = -1;
      lista.focus({ preventScroll: true });
      lista.scrollIntoView({ block: "start" });
    });
  };

  return (
    <nav ref={ref} className="pn-paginador" aria-label={t("comun.paginacion")}>
      {paginas > 1 && (
        <BotonAccion icono={ChevronLeft} disabled={pagina <= 1} onClick={() => ir(pagina - 1)}>
          {t("comun.anteriores")}
        </BotonAccion>
      )}
      <span className="pn-paginador__info" aria-live="polite">
        {paginas > 1 ? `${t("comun.pagina", { pagina, paginas })} · ${cuenta}` : cuenta}
      </span>
      {paginas > 1 && (
        <BotonAccion disabled={pagina >= paginas} onClick={() => ir(pagina + 1)}>
          {t("comun.siguientes")}
          <ChevronRight size={22} aria-hidden="true" />
        </BotonAccion>
      )}
    </nav>
  );
}
