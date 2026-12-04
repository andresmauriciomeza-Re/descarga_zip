import { type OrdenCompra, type GestionCompra, type OrdenItem, calcTotal, type EstadoOrden, fmtCOP, totalLineaOrden } from "@/features/purchase-orders/utils/purchase-orders";
import { useState, useMemo } from "react";
import { formatearFechaHora } from "@/shared/utils/time";
import { type TonoPill, EstadoPill } from "@/shared/components/panel/StatusPill";
import { SeccionFormulario } from "@/shared/components/panel/FormSection";
import { etiquetaModoIvaSimple } from "@/features/purchases/services/vat";
import { esEmpaque, etiquetaPresentacion } from "@/shared/utils/units";
import { ColumnaDetalle, DatosDetalle, Historial, VentanaDetalle } from "@/shared/components/panel/DetailData";

export function OrdenDetallePageContenido({
  orden,
  gestiones,
  onBack,
  onVerFactura,
}: {
  orden: OrdenCompra;
  gestiones: GestionCompra[];
  onBack: () => void;
  onVerFactura?: (gestion: GestionCompra) => void;
}) {
  const facturas = gestiones.filter(g => g.ordenId === orden.id && (g.numeroFactura ?? "") !== "");
  // Sólo las compras NO anuladas dejan un insumo "Facturado": una factura
  // anulada devuelve sus insumos a pendientes (respaldo cuando la línea no
  // trae `facturado` del backend).
  const insumosFacturados = new Set(
    facturas.filter(g => g.estado !== "Anulado").flatMap(g => (g.items ?? []).map(i => i.idInsumo))
  );
  const [facturaSeleccionada, setFacturaSeleccionada] = useState<string | null>(facturas[0]?.id ?? null);

  const facturaActual = facturas.find(f => f.id === facturaSeleccionada) ?? facturas[0];

  /**
   * Regla del módulo: un insumo es "solicitado" si su id está en el detalle de
   * la Orden de Compra; todo lo que no esté (llegó de más en la recepción) es
   * "no solicitado". El `esNoSolicitado` del guardado queda como respaldo para
   * datos viejos sin id comparable.
   */
  const idsOrden = useMemo(() => new Set(orden.items.map(i => i.idInsumo)), [orden.items]);
  const esSolicitado = (i: OrdenItem) =>
    idsOrden.has(i.idInsumo) || (i.esNoSolicitado === false && idsOrden.size === 0);

  const itemsFactura = facturaActual?.items ?? [];
  const solicitados = itemsFactura.filter(i => esSolicitado(i));
  const noSolicitados = itemsFactura.filter(i => !esSolicitado(i));
  const totalPagado = calcTotal(itemsFactura);

  /** Fecha y hora del último cambio de estado (sin prefijos). */
  const historial = orden.historialEstados ?? [];
  const ultimoCambio = historial[historial.length - 1];
  const fechaEstado = formatearFechaHora(
    ultimoCambio?.fechaHora ?? orden.recepcion?.fechaRecepcion ?? orden.fecha
  );


  const tonoEstado: Record<EstadoOrden, TonoPill> = { Borrador: "gris", Enviado: "azul", Completado: "verde", Anulado: "rojo" };
  const numero = orden.id.replace(/^\D+-?0*/, "") || orden.id;

  /** Filas de una factura (solicitados / no solicitados): mismos valores de siempre. */
  const filasFactura = (items: OrdenItem[], noPedido: boolean) => (
    <div className="pn-permisos">
      {items.map(item => (
        <div key={item.rowId} className="pn-permisos__fila pn-oc-linea">
          <strong>{item.nombre}</strong>
          <strong>{fmtCOP(totalLineaOrden(item))}</strong>
          <span>{item.cantidad} {item.unidad} · {fmtCOP(item.costoUnitario)}</span>
          {noPedido ? <EstadoPill tono="ambar">No se pidió</EstadoPill> : <span />}
        </div>
      ))}
    </div>
  );

  return (
    <VentanaDetalle
      onCerrar={onBack}
      titulo={<>Orden de compra #{numero}</>}
      insignia={<EstadoPill tono={tonoEstado[orden.estado]}>{orden.estado}</EstadoPill>}
      subtitulo={<>{orden.proveedor} · {orden.fecha} · {orden.estado} el {fechaEstado}</>}
    >
      <ColumnaDetalle className="pn-oc-pedido">
        {orden.estado === "Anulado" && orden.motivoAnulacion && (
          <div className="pn-dialogo__caja pn-dialogo__caja--ambar">
            <strong>Por qué se anuló:</strong>
            {orden.motivoAnulacion}
          </div>
        )}
        <SeccionFormulario titulo="Qué se pidió">
          <div className="pn-permisos pn-oc-lista">
            {orden.items.map(item => {
              const facturado = item.facturado ?? insumosFacturados.has(item.idInsumo);
              return (
                <div key={item.rowId} className="pn-permisos__fila pn-oc-linea">
                  <div>
                    <strong>{item.nombre}</strong>
                    <div style={{ fontSize: "1rem", color: "var(--gris-texto)" }}>{etiquetaModoIvaSimple(item.modoIva ?? "incluido")}</div>
                  </div>
                  <strong>{fmtCOP(item.subtotal ?? item.cantidad * item.precioUnitario)}</strong>
                  <span>
                    {item.cantidad}
                    {esEmpaque(item.unidad)
                      ? ` · ${etiquetaPresentacion(item.unidad, item.factorPresentacion, item.unidadBase)}`
                      : ` ${item.unidad}`}
                    {" · "}{fmtCOP(item.precioUnitario)}
                  </span>
                  <EstadoPill tono={facturado ? "verde" : "ambar"}>{facturado ? "Completo" : "Falta"}</EstadoPill>
                </div>
              );
            })}
          </div>
          <p className="pn-oc-total tabular-nums">
            Total con IVA: {fmtCOP(orden.total ?? calcTotal(orden.items))}
          </p>
        </SeccionFormulario>
      </ColumnaDetalle>

      <ColumnaDetalle>
        <SeccionFormulario titulo="Facturas">
          {facturas.length === 0 ? (
            <p className="pn-seccion__ayuda">Todavía no hay facturas de esta orden.</p>
          ) : (
            <>
              <div className="pn-opciones" role="group" aria-label="Facturas de la orden" style={{ marginBottom: "1rem" }}>
                {facturas.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    className="pn-opcion"
                    aria-pressed={f.id === facturaSeleccionada}
                    onClick={() => setFacturaSeleccionada(f.id)}
                  >
                    Factura {f.numeroFactura}
                  </button>
                ))}
              </div>
              {facturaActual && (
                <div className="grid gap-4">
                  <DatosDetalle datos={[
                    { etiqueta: "Número de factura", valor: facturaActual.numeroFactura },
                    { etiqueta: "Fecha en que llegó", valor: facturaActual.fechaFactura },
                    { etiqueta: "Estado", valor: <EstadoPill tono={facturaActual.estado === "Recibido" ? "verde" : "rojo"}>{facturaActual.estado}</EstadoPill> },
                    { etiqueta: "Total", valor: fmtCOP(facturaActual.valorTotal) },
                  ]} />
                  <div>
                    <h3 className="pn-resumen__area">Lo que se pidió y llegó</h3>
                    {filasFactura(solicitados, false)}
                    <p style={{ textAlign: "right", fontWeight: 700, fontSize: "1.1875rem", margin: "0.5rem 0 0" }}>
                      Subtotal de lo pedido: {fmtCOP(calcTotal(solicitados))}
                    </p>
                  </div>
                  {noSolicitados.length > 0 && (
                    <div>
                      <h3 className="pn-resumen__area">Llegó algo que no se pidió</h3>
                      {filasFactura(noSolicitados, true)}
                      <p style={{ textAlign: "right", fontWeight: 700, fontSize: "1.1875rem", margin: "0.5rem 0 0" }}>
                        Subtotal de lo que no se pidió: {fmtCOP(calcTotal(noSolicitados))}
                      </p>
                    </div>
                  )}
                  <p className="pn-oc-total tabular-nums" style={{ margin: 0 }}>
                    Total pagado: {fmtCOP(totalPagado)}
                  </p>
                </div>
              )}
            </>
          )}
        </SeccionFormulario>

        {historial.length > 0 && (
          <SeccionFormulario titulo="Historial">
            <Historial
              pasos={historial.map(h => ({
                titulo: h.estado + (h.motivo ? ` · ${h.motivo}` : ""),
                hora: formatearFechaHora(h.fechaHora),
                hecho: true,
              }))}
            />
          </SeccionFormulario>
        )}
      </ColumnaDetalle>
    </VentanaDetalle>
  );
}
