import { useEffect, useRef, useSyncExternalStore } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { useIdioma } from "@/shared/i18n";

/** Tamaño de página de los listados del panel. Único lugar donde se define. */
export const REGISTROS_POR_PAGINA = 5;
const TAMANOS = [REGISTROS_POR_PAGINA, 10, 20];

// La elección se guarda por listado; la lee el listado y la cambia el paginador.
const elegidos = new Map<string, number>();
const oyentes = new Set<() => void>();
const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
};
function leerTamano(clave: string): number {
  let tamano = elegidos.get(clave);
  if (tamano === undefined) {
    tamano = REGISTROS_POR_PAGINA;
    try {
      const guardado = Number(localStorage.getItem(`pn-por-pagina:${clave}`));
      if (TAMANOS.includes(guardado)) tamano = guardado;
    } catch { /* sin almacenamiento: se usa el predeterminado */ }
    elegidos.set(clave, tamano);
  }
  return tamano;
}
function guardarTamano(clave: string, tamano: number) {
  elegidos.set(clave, tamano);
  try {
    localStorage.setItem(`pn-por-pagina:${clave}`, String(tamano));
  } catch { /* la elección dura lo que dure la sesión */ }
  oyentes.forEach((oyente) => oyente());
}

/** Registros por página que eligió la persona en este listado. */
export function usePorPagina(clave: string): number {
  return useSyncExternalStore(suscribir, () => leerTamano(clave), () => REGISTROS_POR_PAGINA);
}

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

/** «‹ Anteriores · Página 2 de 9 · 43 registros · Siguientes ›» y, si el
 *  listado tiene `clave`, el selector de cuántos ver por página. */
export function PaginadorGrande({
  pagina,
  total,
  porPagina = REGISTROS_POR_PAGINA,
  onCambiar,
  clave,
}: {
  /** Página actual, desde 1. */
  pagina: number;
  /** Total de registros (no de páginas). */
  total: number;
  porPagina?: number;
  onCambiar: (pagina: number) => void;
  /** Nombre del listado; con él aparece el selector de tamaño. */
  clave?: string;
}) {
  const { t } = useIdioma();
  const ref = useRef<HTMLElement>(null);
  const paginas = Math.max(1, Math.ceil(total / porPagina));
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
      {clave && total > TAMANOS[0] && (
        <Select.Root
          value={String(porPagina)}
          onValueChange={(valor) => { guardarTamano(clave, Number(valor)); onCambiar(1); }}
        >
          <Select.Trigger className="pn-paginador__tamano" aria-label={t("comun.registrosPorPagina")}>
            <Select.Value />
            <ChevronDown size={16} aria-hidden="true" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content
              className="pn-desplegable pn-desplegable--radix z-[100] bg-popover text-popover-foreground rounded-xl shadow-xl border border-border"
              position="popper"
              sideOffset={6}
              collisionPadding={8}
            >
              <Select.Viewport className="p-1">
                {TAMANOS.map((tamano) => (
                  <Select.Item
                    key={tamano}
                    value={String(tamano)}
                    className="flex w-full select-none items-center gap-2 rounded-lg px-2.5 outline-none cursor-pointer data-[highlighted]:bg-primary/10"
                  >
                    <Select.ItemText>{t("comun.porPagina", { n: tamano })}</Select.ItemText>
                    <Select.ItemIndicator className="ml-auto"><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      )}
    </nav>
  );
}
