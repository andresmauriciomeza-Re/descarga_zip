import { normalizarTexto, ordenarPorRelevancia } from "@/shared/utils/names";
import { useState, useMemo } from "react";
import { ordenarPorIdDescendente } from "@/shared/utils/sortById";
import { type EstadoNC, type Tipo } from "@/features/non-conforming-products/utils/non-conforming-products";
import type { NoConformidad } from "@/features/non-conforming-products/utils/non-conforming-products";
import { usePaginaValida, REGISTROS_POR_PAGINA } from "@/shared/components/panel/LargePaginator";

/** Búsqueda, filtros y paginación de productos no conformes. */
export function useNonConformingProducts(noConformidades: NoConformidad[]) {
  const [search, setSearch] = useState("");
  const [filterEst, setFilterEst] = useState<EstadoNC | "">("");
  /** Botón de origen: de la cocina, de un pedido o de un insumo. */
  const [filtroOrigen, setFiltroOrigen] = useState<Tipo | "">("");
  const [page, setPage] = useState(1);
  // Todo viene de la API: las pérdidas en venta son registros tipo "Venta" que
  // crea el backend al resolver una devolución con «Producto malo».
  const allItems = useMemo(() =>
    [...noConformidades]
      .sort((a, b) => {
        if (b.fechaRegistro !== a.fechaRegistro) return b.fechaRegistro.localeCompare(a.fechaRegistro);
        return parseInt(b.id, 10) - parseInt(a.id, 10);
      }),
  [noConformidades]);
  const filtered = useMemo(() =>
    ordenarPorRelevancia(ordenarPorIdDescendente(allItems.filter(i => {
      const q = normalizarTexto(search);
      const matchQ = !q ||
        normalizarTexto(i.id).includes(q) ||
        normalizarTexto(i.nombre).includes(q) ||
        normalizarTexto(i.responsable).includes(q) ||
        normalizarTexto(i.tipoNoConformidad).includes(q);
      const matchEst = !filterEst || i.estado === filterEst;
      return matchQ && matchEst && (!filtroOrigen || i.tipo === filtroOrigen);
    }), (item) => item.id), search, (i) => i.nombre),
  [allItems, search, filterEst, filtroOrigen]);
  const PER_PAGE = REGISTROS_POR_PAGINA;
  const pageActual = usePaginaValida(page, setPage, filtered.length, PER_PAGE);
  const paged = filtered.slice((pageActual - 1) * PER_PAGE, pageActual * PER_PAGE);

  return { PER_PAGE, search, setSearch, filterEst, setFilterEst, filtroOrigen, setFiltroOrigen, page, setPage, allItems, filtered, paged };
}
