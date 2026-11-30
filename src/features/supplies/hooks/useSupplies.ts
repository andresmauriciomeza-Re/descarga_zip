import { normalizarTexto, ordenarPorRelevancia } from "@/shared/utils/names";
import { useState, useMemo, useEffect } from "react";
import { ordenarPorIdDescendente } from "@/shared/utils/sortById";
import { estadoStock, ordenarInsumosPorStock } from "@/features/supplies/utils/supplies";
import type { Insumo } from "@/features/supplies/utils/supplies";
import { usePaginaValida, REGISTROS_POR_PAGINA } from "@/shared/components/panel/LargePaginator";

const formatearId = (id: string): string => {
  const match = id.match(/(\d+)$/);
  return match ? match[1] : id;
};

/** Búsqueda, filtros, paginación y stock bajo de insumos. */
export function useSupplies(insumos: Insumo[], categoriaNombre: (id: string) => string) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "activos" | "inactivos">("todos");
  const [filtroTipo, setFiltroTipo] = useState<"todos" | "insumos" | "productos">("todos");
  // A5.5 — Aviso de stock bajo: al apretar el aviso el listado queda
  // mostrando SOLO esos insumos; el segundo clic lo apaga (el aviso se
  // mantiene visible mientras el filtro esté activo, para poder salir).
  const [filtroStockBajo, setFiltroStockBajo] = useState(false);
  /** "" = todas las categorías. */
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const filtered = useMemo(() => {
    const q = normalizarTexto(search);
    let result = insumos;
    if (filtroEstado === "activos") result = result.filter(i => i.estado === "activo");
    if (filtroEstado === "inactivos") result = result.filter(i => i.estado === "inactivo");
    if (filtroTipo === "insumos") result = result.filter(i => i.tipo !== "ProductoInsumo");
    if (filtroTipo === "productos") result = result.filter(i => i.tipo === "ProductoInsumo");
    // A5.5: filtro del aviso de stock bajo (solo activos, igual que el aviso).
    if (filtroStockBajo)
      result = result.filter(i => i.estado === "activo" && estadoStock(i) !== "ok");
    if (filtroCategoria) result = result.filter(i => i.categoriaId === filtroCategoria);
    if (q) {
      result = result.filter(i =>
        normalizarTexto(i.nombre).includes(q) ||
        normalizarTexto(i.id).includes(q) ||
        normalizarTexto(formatearId(i.id)).includes(q) ||
        normalizarTexto(categoriaNombre(i.categoriaId)).includes(q)
      );
    }
    return q
      ? ordenarPorRelevancia(ordenarPorIdDescendente(result, (insumo) => insumo.id), search, (i) => i.nombre)
      : ordenarInsumosPorStock(result);
  }, [insumos, search, filtroEstado, filtroTipo, filtroStockBajo, filtroCategoria, categoriaNombre]);
  const PER_PAGE = REGISTROS_POR_PAGINA;
  const pageActual = usePaginaValida(page, setPage, filtered.length, PER_PAGE);
  useEffect(() => {
    if (filtered.length === 0 && page > 1) setPage(1);
  }, [filtered.length, page]);
  const paged = filtered.slice((pageActual - 1) * PER_PAGE, pageActual * PER_PAGE);
  /** A5.5 — Insumos activos que hoy están en "Sin stock" o "Stock bajo":
      los que cuentan el aviso del listado y los que muestra su filtro. */
  const insumosStockBajo = useMemo(
    () => insumos.filter(i => i.estado === "activo" && estadoStock(i) !== "ok"),
    [insumos],
  );

  return { search, setSearch, page: pageActual, setPage, filtroEstado, setFiltroEstado, filtroTipo, setFiltroTipo, filtroStockBajo, setFiltroStockBajo, filtroCategoria, setFiltroCategoria, filtered, paged, insumosStockBajo };
}
