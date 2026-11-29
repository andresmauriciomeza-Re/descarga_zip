import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/components/ui/tooltip";
import type { TonoPill } from "@/shared/components/panel/StatusPill";

const COLOR_TONO: Record<TonoPill, string> = {
  verde: "var(--verde-texto)",
  ambar: "var(--ambar-borde)",
  azul: "var(--azul-texto)",
  rojo: "var(--rojo)",
  gris: "var(--gris-texto)",
  morado: "var(--morado-texto)",
};

/** Texto largo y no crítico (listas de productos): dos líneas y, si queda algo
 *  sin ver, el texto completo en un tooltip con mouse y teclado. No usar con
 *  cifras, fechas, documentos, estados ni advertencias. */
export function TextoRecortado({ texto, completo = texto }: { texto: string; completo?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [cortado, setCortado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const medir = () => setCortado(el.scrollHeight > el.clientHeight + 1);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [texto]);
  const falta = cortado || completo !== texto;
  return (
    <Tooltip open={falta && abierto} onOpenChange={setAbierto}>
      <TooltipTrigger asChild>
        <span ref={ref} className="pn-recorte" tabIndex={falta ? 0 : undefined}>{texto}</span>
      </TooltipTrigger>
      <TooltipContent className="pn-tooltip" sideOffset={6}>{completo}</TooltipContent>
    </Tooltip>
  );
}

/** Reemplaza una fila de tabla: identificación, 1 a 3 datos, estado y acciones. */
export function TarjetaFila({
  avatar,
  centro,
  pre,
  nombre,
  detalle,
  datos = [],
  estado,
  acciones,
  resaltada,
}: {
  /** Círculo con iniciales u otra imagen, a la izquierda de todo. */
  avatar?: ReactNode;
  /** Bloque ancho en medio de la tarjeta (p. ej. una barra de stock). */
  centro?: ReactNode;
  /** Texto pequeño sobre el nombre (p. ej. «Orden #12»). */
  pre?: ReactNode;
  nombre: ReactNode;
  detalle?: ReactNode;
  datos?: { etiqueta: string; valor: ReactNode }[];
  /** Normalmente un <EstadoPill>. */
  estado?: ReactNode;
  /** Iconos en una fila, alineados a la derecha: primero el paso principal. */
  acciones?: ReactNode;
  /** Borde de 3px del color del estado. */
  resaltada?: TonoPill;
}) {
  // Con acciones es un listado: cada parte ocupa una columna de ancho fijo.
  // `acciones={null}` reserva la columna en las filas que no tienen ninguna.
  const enColumnas = acciones !== undefined;
  const columnas = [
    avatar ? "auto" : "",
    "minmax(0, var(--pn-fr-nombre))",
    centro ? "minmax(0, 1.2fr)" : "",
    ...datos.slice(0, 3).map((_, i) => `minmax(var(--pn-col-dato), ${i === 0 ? "var(--pn-fr-primero)" : "1fr"})`),
    estado ? "var(--pn-col-estado)" : "",
    "var(--pn-col-acciones)",
  ].filter(Boolean).join(" ");
  return (
    <article
      className={`pn-fila${enColumnas ? " pn-fila--columnas" : ""}${resaltada ? " pn-fila--resaltada" : ""}`}
      style={{
        ...(enColumnas ? { "--pn-columnas": columnas } : {}),
        ...(resaltada ? { borderColor: COLOR_TONO[resaltada] } : {}),
      } as CSSProperties}
    >
      {avatar}
      <div className="pn-fila__id">
        {pre && <div className="pn-fila__pre">{pre}</div>}
        <div className="pn-fila__nombre">{nombre}</div>
        {detalle && <div className="pn-fila__detalle">{detalle}</div>}
      </div>
      {centro && <div className="pn-fila__centro">{centro}</div>}
      {datos.slice(0, 3).map((d, i) => (
        <dl key={i}className="pn-fila__dato" style={{ margin: 0 }}>
          <dt>{d.etiqueta}</dt>
          <dd>{d.valor}</dd>
        </dl>
      ))}
      {estado && <div className="pn-fila__estado">{estado}</div>}
      {enColumnas && <div className="pn-fila__acciones">{acciones}</div>}
    </article>
  );
}
