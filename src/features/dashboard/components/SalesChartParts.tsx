import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Bar, BarChart, CartesianGrid, Customized, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { type DayEntry } from "@/features/dashboard/utils/dashboard";
import type { Venta } from "@/features/sales/utils/sales";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { useIdioma } from "@/shared/i18n";
import { DevolverFoco } from "@/shared/components/panel/ConfirmDialog";

// ── Gráfica «Ventas del periodo» del Dashboard ───────────────────────
/** Una columna: una hora (Hoy), un día (Esta semana) o una semana (Este mes). */
export interface ColumnaVentas {
  etiqueta: string;
  /** Nombre completo para el globo, el lector de pantalla y la ventana. */
  titulo: string;
  // null = todavía no llega: se dibuja vacío (no como $0).
  ingresos: number | null;
  unidades: number | null;
  porciones: number | null;
  ventas: Venta[];
}
export type Serie = "unidades" | "porciones";

export const COLOR_SERIE: Record<Serie, string> = { unidades: "var(--rojo)", porciones: "#B7791F" };
const SERIES: Serie[] = ["unidades", "porciones"];
/** Ancho del eje Y y margen derecho: la capa de columnas se alinea con ellos. */
const EJE_Y = 36;
const MARGEN_DER = 8;

// Misma geometría y relleno que el cursor por defecto de Recharts en BarChart.
function FondoColumna({ columna, total, offset }: {
  columna: number;
  total: number;
  offset?: { left: number; top: number; width: number; height: number };
}) {
  if (!offset || total === 0) return null;
  const ancho = offset.width / total;
  return <rect aria-hidden="true" pointerEvents="none" fill="#ccc" x={offset.left + columna * ancho}
    y={offset.top + 0.5} width={ancho} height={Math.max(0, offset.height - 1)} />;
}

export function GraficaVentasPeriodo({ datos, ocultas, onOcultas, sinVentas, ejeX, cop }: {
  datos: ColumnaVentas[];
  /** Series escondidas desde la leyenda; vive en el Dashboard para que se
      mantenga al cambiar de periodo. */
  ocultas: Serie[];
  onOcultas: (series: Serie[]) => void;
  /** Frase para una columna sin ventas (según sea hora, día o semana). */
  sinVentas: string;
  ejeX: { angle: number; textAnchor: "end"; height: number } | null;
  cop: (v: number) => string;
}) {
  const { t } = useIdioma();
  const [activa, setActiva] = useState<number | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  /** Columna con el foco de teclado (solo una entra en el orden de Tab). */
  const [foco, setFoco] = useState(0);
  const columnas = useRef<(HTMLButtonElement | null)[]>([]);
  const toque = useRef({ esToque: false, yaActiva: false });
  const [tactil, setTactil] = useState(false);

  const [sinMovimiento, setSinMovimiento] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const actualizar = () => setSinMovimiento(preferencia.matches);
    preferencia.addEventListener("change", actualizar);
    return () => preferencia.removeEventListener("change", actualizar);
  }, []);

  const sumar = (k: "ingresos" | Serie) => datos.reduce((s, d) => s + (d[k] ?? 0), 0);
  const unidades = (n: number) => t(n === 1 ? "dashboard.n.unidad" : "dashboard.n.unidades", { n });
  const porciones = (n: number) => t(n === 1 ? "dashboard.n.porcion" : "dashboard.n.porciones", { n });
  const resumen = (d: ColumnaVentas) =>
    d.ingresos === null
      ? `${d.titulo}: ${t("dashboard.g.aunNo")}`
      : `${d.titulo}: ${unidades(d.unidades ?? 0)}, ${porciones(d.porciones ?? 0)}, ${cop(d.ingresos)}`;

  const teclas = (e: KeyboardEvent, i: number) => {
    toque.current.esToque = false;
    if (e.key === "Escape") { setActiva(null); return; }
    const paso = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    columnas.current[Math.min(datos.length - 1, Math.max(0, i + paso))]?.focus();
  };

  const alternar = (serie: Serie) => {
    if (ocultas.includes(serie)) onOcultas(ocultas.filter((s) => s !== serie));
    // Siempre queda al menos una serie a la vista.
    else if (ocultas.length < SERIES.length - 1) onOcultas([...ocultas, serie]);
  };

  const salirDelLienzo = () => {
    const indice = columnas.current.findIndex((columna) =>
      columna === document.activeElement && columna?.matches(":focus-visible"));
    setActiva((actual) => actual !== null && indice >= 0 ? indice : null);
  };

  const elegida = activa !== null ? datos[activa] : undefined;
  const centro = activa !== null ? (activa + 0.5) / datos.length : 0;
  const enfocable = Math.min(foco, datos.length - 1);

  return (
    <div className="pn-grafica">
      <p className="pn-grafica__totales">
        <strong>{t("dashboard.g.ingresosPeriodo", { v: cop(sumar("ingresos")) })}</strong>
        <span>{unidades(sumar("unidades"))} · {porciones(sumar("porciones"))}</span>
      </p>

      <div className="pn-grafica__lienzo" onMouseLeave={salirDelLienzo}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ left: 0, right: MARGEN_DER, bottom: 4, top: 4 }}>
            {activa !== null && <Customized component={<FondoColumna columna={activa} total={datos.length} />} />}
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis dataKey="etiqueta" tick={{ fontSize: 12 }} interval={0} {...ejeX} />
            <YAxis width={EJE_Y} allowDecimals={false} tick={{ fontSize: 12 }} />
            {SERIES.map((s) => (
              <Bar key={s} dataKey={s} hide={ocultas.includes(s)} fill={COLOR_SERIE[s]} radius={[4, 4, 0, 0]} isAnimationActive={!sinMovimiento} />
            ))}
          </BarChart>
        </ResponsiveContainer>

        <div
          className="pn-grafica__capa"
          role="group"
          aria-label={t("dashboard.g.ventas")}
          style={{ left: EJE_Y, right: MARGEN_DER }}
          onBlur={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) setActiva(null); }}
        >
          {datos.map((d, i) => (
            <button
              key={i}
              ref={(el) => { columnas.current[i] = el; }}
              type="button"
              className="pn-grafica__col"
              data-ventas={d.ventas.length > 0}
              tabIndex={i === enfocable ? 0 : -1}
              aria-label={resumen(d)}
              onFocus={() => { setFoco(i); setActiva(i); }}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") { setTactil(false); setActiva(i); } }}
              onPointerDown={(e) => {
                toque.current = { esToque: e.pointerType !== "mouse", yaActiva: activa === i };
                setTactil(e.pointerType !== "mouse");
              }}
              onKeyDown={(e) => teclas(e, i)}
              onClick={() => {
                // En táctil el primer toque muestra el globo y el segundo abre.
                if (toque.current.esToque && !toque.current.yaActiva) { setActiva(i); return; }
                if (d.ventas.length > 0) setAbierta(i);
              }}
            />
          ))}
        </div>

        {elegida && elegida.ingresos !== null && (
          <div
            className={`pn-grafica__globo${tactil ? " pn-grafica__globo--tactil" : ""}`}
            // Pegado a su columna sin salirse de la tarjeta.
            style={centro < 0.34 ? { left: EJE_Y } : centro > 0.66 ? { right: MARGEN_DER } : { left: "50%", transform: "translateX(-50%)" }}
          >
            <p className="pn-grafica__fecha">{elegida.titulo}</p>
            {SERIES.map((s) => (
              <p key={s}>
                <span aria-hidden="true" className="pn-grafica__marca" style={{ backgroundColor: COLOR_SERIE[s], borderColor: COLOR_SERIE[s] }} />
                {t(`dashboard.serie.${s}`)}: <strong>{elegida[s] ?? 0}</strong>
              </p>
            ))}
            <p>{t("dashboard.serie.ingresos")}: <strong>{cop(elegida.ingresos)}</strong></p>
            <p className="pn-grafica__pista">{elegida.ventas.length > 0 ? t("dashboard.g.clicDetalle") : sinVentas}</p>
            {tactil && elegida.ventas.length > 0 && (
              <BotonAccion onClick={() => setAbierta(activa)}>{t("dashboard.g.verDetalle")}</BotonAccion>
            )}
          </div>
        )}
      </div>

      <div className="pn-grafica__leyenda">
        {SERIES.map((s) => {
          const oculta = ocultas.includes(s);
          const unica = !oculta && ocultas.length === SERIES.length - 1;
          return (
            <button
              key={s}
              type="button"
              className="pn-grafica__serie"
              aria-pressed={!oculta}
              aria-disabled={unica || undefined}
              onClick={() => alternar(s)}
            >
              <span aria-hidden="true" style={{ background: oculta ? "transparent" : COLOR_SERIE[s], borderColor: COLOR_SERIE[s] }} />
              {t(`dashboard.serie.${s}`)}
            </button>
          );
        })}
      </div>

      {abierta !== null && datos[abierta] && (
        <DetalleColumna columna={datos[abierta]} resumen={resumen(datos[abierta])} cop={cop} onCerrar={() => setAbierta(null)} />
      )}
    </div>
  );
}

/** Productos vendidos en la columna elegida, con cantidades y dinero. */
function DetalleColumna({ columna, resumen, cop, onCerrar }: { columna: ColumnaVentas; resumen: string; cop: (v: number) => string; onCerrar: () => void }) {
  const { t } = useIdioma();
  const productos = new Map<string, { nombre: string; porcion: boolean; cantidad: number; dinero: number }>();
  const sumar = (nombre: string, porcion: boolean, cantidad: number, dinero: number) => {
    const p = productos.get(`${nombre}|${porcion}`) ?? { nombre, porcion, cantidad: 0, dinero: 0 };
    p.cantidad += cantidad;
    p.dinero += dinero;
    productos.set(`${nombre}|${porcion}`, p);
  };
  for (const venta of columna.ventas) {
    if (!venta.detalle?.length) { sumar(venta.productos, false, venta.cantidad || 0, venta.total); continue; }
    for (const d of venta.detalle) {
      const porcion = d.tamaño === "Mediana" || d.tamaño === "Grande";
      sumar(d.tamaño ? `${d.nombre} · ${d.tamaño}` : d.nombre, porcion, d.cantidad, d.precio * d.cantidad);
    }
  }
  const lista = [...productos.values()].sort((a, b) => b.dinero - a.dinero);

  return (
    <Dialog.Root open onOpenChange={(abierto) => { if (!abierto) onCerrar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-dialogo-fondo" />
        <Dialog.Content className="pn-modal pn-modal--medio" aria-describedby={undefined}>
          <DevolverFoco />
          <div className="pn-modal__cab">
            <Dialog.Title className="pn-modal__titulo">{columna.titulo}</Dialog.Title>
          </div>
          <p className="pn-seccion__ayuda">{resumen.slice(columna.titulo.length + 2)}</p>
          <section className="pn-seccion">
            <h2>{t("dashboard.g.productosVendidos")}</h2>
            <div className="pn-permisos" style={{ marginTop: "0.75rem" }}>
              {lista.map((p) => (
                <div key={`${p.nombre}|${p.porcion}`} className="pn-permisos__fila">
                  <strong>{p.nombre}</strong>
                  <span>
                    {t(p.porcion
                      ? (p.cantidad === 1 ? "dashboard.n.porcion" : "dashboard.n.porciones")
                      : (p.cantidad === 1 ? "dashboard.n.unidad" : "dashboard.n.unidades"), { n: p.cantidad })}
                  </span>
                  <strong>{cop(p.dinero)}</strong>
                </div>
              ))}
            </div>
            <p className="pn-grafica__total">{t("dashboard.g.totalCobrado")}: <strong>{cop(columna.ingresos ?? 0)}</strong></p>
          </section>
          <div className="pn-dialogo__botones" style={{ marginTop: "1.125rem" }}>
            <BotonAccion variante="oscuro" onClick={onCerrar}>{t("dashboard.g.cerrar")}</BotonAccion>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ── Shared tooltip ───────────────────────────────────────────────────
export function ChartTooltip({ active, payload, label, isCOP }: { active?: boolean; payload?: { value: number; name?: string; dataKey?: string }[]; label?: string; isCOP?: boolean }) {
  const { t, formatoMoneda } = useIdioma();
  // Moneda COP en el formato del idioma, sin decimales.
  const fmtCOP = (n: number) => formatoMoneda(Math.round(n));
  if (!active || !payload?.length || payload.every((dato) => !dato.value)) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-muted-foreground mb-0.5">{label}</p>
      {payload.map((dato, index) => (
        <p key={index} className="font-bold text-foreground">
          {dato.name ?? dato.dataKey}: {isCOP ? fmtCOP(dato.value) : t(dato.dataKey === "porciones" ? "dashboard.n.porciones" : "dashboard.n.unidades", { n: dato.value })}
        </p>
      ))}
    </div>
  );
}

// ── Custom XAxis tick (hoy en rojo) ──────────────────────────────────
export function WeekTick({ x, y, payload, days }: { x?: number; y?: number; payload?: { index: number; value: string }; days: DayEntry[] }) {
  if (x === undefined || y === undefined || !payload) return null;
  const entry = days[payload?.index ?? 0];
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={14} textAnchor="middle" fill={entry?.isToday ? "#991B1B" : "var(--foreground)"} fontSize={12} fontWeight={entry?.isToday ? "bold" : "normal"}>
        {payload.value}
      </text>
    </g>
  );
}
