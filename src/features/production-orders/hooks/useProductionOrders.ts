import { normalizarTexto, ordenarPorRelevancia, consultaNumero } from "@/shared/utils/names";
import { useState, useMemo } from "react";
import { ordenarPorIdDescendente } from "@/shared/utils/sortById";
import { type TipoOrden, type EstadoOrden, PER_PAGE } from "@/features/production-orders/utils/production-orders";
import type { OrdenProduccion } from "@/features/production-orders/utils/production-orders";

/** Búsqueda, filtros y paginación de órdenes de producción. */
export function useProductionOrders(ordenes: OrdenProduccion[]) {
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"todos" | TipoOrden>("todos");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | EstadoOrden>("todos");
  const [page, setPage] = useState(1);
  const filtradas = useMemo(() =>
    ordenarPorRelevancia(ordenarPorIdDescendente(ordenes.filter((o) => {
      if (filtroTipo !== "todos" && o.tipo !== filtroTipo) return false;
      if (filtroEstado !== "todos" && o.estadoOrden !== filtroEstado) return false;
      const q = normalizarTexto(search);
      if (!q) return true;
      const numero = consultaNumero(q);
      return normalizarTexto(o.id).includes(numero)
        || normalizarTexto(o.ventaNumero ?? "").includes(numero)
        || normalizarTexto(o.cliente ?? "").includes(q)
        || o.lineas.some((l) => normalizarTexto(l.nombre).includes(q));
    }), (orden) => orden.id), search, (o) => o.lineas.map((l) => l.nombre),
      // Orden de producción (OP-0046 se encuentra con «46») y número del pedido.
      (o) => [o.id, o.id.replace("OP-", ""), o.id.replace(/^OP-0*/, ""), o.ventaNumero]),
    [ordenes, search, filtroTipo, filtroEstado]);
  const totalPages = Math.ceil(filtradas.length / PER_PAGE);
  const paged = filtradas.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return { search, setSearch, filtroTipo, setFiltroTipo, filtroEstado, setFiltroEstado, page, setPage, filtradas };
}
