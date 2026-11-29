import { normalizarTexto, ordenarPorRelevancia } from "@/shared/utils/names";
import { useEffect, useState, useMemo } from "react";
import { ordenarPorIdDescendente } from "@/shared/utils/sortById";
import type { CategoriaProducto } from "@/features/product-categories/utils/product-categories";
import { REGISTROS_POR_PAGINA } from "@/shared/components/panel/LargePaginator";

/** Búsqueda y paginación de categorías de producto. */
export function useProductCategories(categorias: CategoriaProducto[]) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PER_PAGE = REGISTROS_POR_PAGINA;
  const filtered = useMemo(
    () =>
      ordenarPorRelevancia(ordenarPorIdDescendente(categorias.filter(
        (c) =>
          normalizarTexto(c.id).includes(normalizarTexto(search)) ||
          normalizarTexto(c.nombre).includes(normalizarTexto(search)),
      ), (categoria) => categoria.id), search, (c) => c.nombre),
    [categorias, search],
  );
  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paged = filtered.slice(
    (page - 1) * PER_PAGE,
    page * PER_PAGE,
  );
  // Si el buscador o un borrado reducen el total, `page` puede quedar apuntando
  // más allá de la última página: la tabla salía vacía sin mensaje de "sin
  // resultados" y "Siguiente" ya no avanzaba (hacía `min(totalPages, p + 1)`).
  useEffect(() => {
    setPage((p) => Math.min(p, Math.max(1, totalPages)));
  }, [totalPages]);

  return { search, setSearch, page, setPage, PER_PAGE, filtered, totalPages, paged };
}
