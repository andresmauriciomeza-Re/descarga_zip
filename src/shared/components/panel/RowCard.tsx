import { Children, Fragment, createContext, isValidElement, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

type EsquemaListado = {
  nombre: string;
  datos?: readonly string[];
  avatar?: string;
  centro?: string;
};

// El orden de estas etiquetas define las pistas y reserva las celdas sin valor.
const LISTADOS = {
  ventas: { nombre: "Cliente", datos: ["Recoge", "Pago", "Total"] },
  clientes: { nombre: "Cliente", avatar: "56px", datos: ["Pedidos"] },
  empleados: { nombre: "Empleado", avatar: "56px", datos: ["Cargo", "Contrato"] },
  usuarios: { nombre: "Usuario", avatar: "56px", datos: ["Tipo"] },
  roles: { nombre: "Cargo", datos: ["Personas con este cargo"] },
  proveedores: { nombre: "Proveedor", datos: ["Correo", "Hablar con", "Teléfono"] },
  insumos: { nombre: "Insumo", centro: "Stock" },
  productos: { nombre: "Producto", avatar: "5.25rem", datos: ["Precio", "Quedan"] },
  categorias: { nombre: "Categoría", avatar: "2.5rem", datos: ["En el menú"] },
  compras: { nombre: "Proveedor", datos: ["Total pagado"] },
  ordenesCompra: { nombre: "Proveedor", datos: ["Total", "Factura"] },
  produccion: { nombre: "Productos", datos: ["Tiempo"] },
  devoluciones: { nombre: "Cliente" },
  noConformes: { nombre: "Producto", datos: ["Cantidad"] },
} satisfies Record<string, EsquemaListado>;

const EsquemaHoja = createContext<EsquemaListado | null>(null);

function tieneFilas(children: ReactNode): boolean {
  return Children.toArray(children).some((child) =>
    isValidElement<{ children?: ReactNode }>(child) &&
    (child.type === TarjetaFila || (child.type === Fragment && tieneFilas(child.props.children))),
  );
}

export function HojaListado({ listado, className, children, paginacion }: {
  listado: keyof typeof LISTADOS;
  className?: string;
  children: ReactNode;
  paginacion?: ReactNode;
}) {
  const esquema: EsquemaListado = LISTADOS[listado];
  const columnas = [
    ...(esquema.avatar ? [{ etiqueta: "", pista: "var(--pn-col-avatar)" }] : []),
    { etiqueta: esquema.nombre, pista: "minmax(0, var(--pn-fr-nombre, 2fr))" },
    ...(esquema.centro ? [{ etiqueta: esquema.centro, pista: "minmax(0, 1.2fr)" }] : []),
    ...(esquema.datos ?? []).map((etiqueta, i) => ({
      etiqueta,
      pista: i === 0
        ? "minmax(min(12%, var(--pn-col-dato)), var(--pn-fr-primero, 1fr))"
        : "minmax(min(12%, var(--pn-col-dato)), 1fr)",
    })),
    { etiqueta: "Estado", pista: "min(var(--pn-col-estado), 21%)" },
    { etiqueta: "", pista: "min(var(--pn-col-acciones), 27%)" },
  ];
  return (
    <EsquemaHoja.Provider value={esquema}>
      <div className={["pn-hoja", className].filter(Boolean).join(" ")}>
        <div className="pn-lista pn-hoja__cuerpo" style={{
          "--pn-col-avatar": esquema.avatar,
          "--pn-columnas": columnas.map(({ pista }) => pista).join(" "),
        } as CSSProperties}>
          {tieneFilas(children) && (
            <div className="pn-hoja__encabezado" aria-hidden="true">
              {columnas.map(({ etiqueta }, i) => <span key={i}>{etiqueta}</span>)}
            </div>
          )}
          {children}
        </div>
        {paginacion}
      </div>
    </EsquemaHoja.Provider>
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
  /** Color del indicador visual del estado. */
  resaltada?: TonoPill;
}) {
  const esquema = useContext(EsquemaHoja);
  const datosVisibles = esquema
    ? (esquema.datos ?? []).map((etiqueta) => ({
        etiqueta,
        valor: datos.find((dato) => dato.etiqueta === etiqueta)?.valor ?? "—",
      }))
    : datos.slice(0, 3);
  // Con acciones es un listado: cada parte ocupa una columna de ancho fijo.
  // `acciones={null}` reserva la columna en las filas que no tienen ninguna.
  const enColumnas = esquema !== null || acciones !== undefined;
  const columnas = enColumnas && !esquema ? [
    avatar ? "auto" : "",
    "minmax(0, var(--pn-fr-nombre))",
    centro ? "minmax(0, 1.2fr)" : "",
    ...datos.slice(0, 3).map((_, i) => `minmax(var(--pn-col-dato), ${i === 0 ? "var(--pn-fr-primero)" : "1fr"})`),
    estado ? "var(--pn-col-estado)" : "",
    "var(--pn-col-acciones)",
  ].filter(Boolean).join(" ") : undefined;
  return (
    <article
      className={`pn-fila${enColumnas ? " pn-fila--columnas" : ""}${resaltada ? " pn-fila--resaltada" : ""}`}
      style={{
        ...(columnas ? { "--pn-columnas": columnas } : {}),
        ...(resaltada ? (esquema ? { "--pn-fila-marca": COLOR_TONO[resaltada] } : { borderColor: COLOR_TONO[resaltada] }) : {}),
      } as CSSProperties}
    >
      {esquema ? (esquema.avatar && <div className="pn-fila__avatar">{avatar}</div>) : avatar}
      <div className="pn-fila__id">
        {pre && <div className="pn-fila__pre">{pre}</div>}
        <div className="pn-fila__nombre">{nombre}</div>
        {detalle && <div className="pn-fila__detalle">{detalle}</div>}
      </div>
      {(esquema ? esquema.centro : centro) && <div className="pn-fila__centro">{centro}</div>}
      {datosVisibles.map((d, i) => (
        <dl key={i} className="pn-fila__dato" style={{ margin: 0 }}>
          <dt className={esquema ? "min-[1200px]:sr-only" : undefined}>{d.etiqueta}</dt>
          <dd>{d.valor}</dd>
        </dl>
      ))}
      {(esquema || estado) && <div className="pn-fila__estado">{estado}</div>}
      {enColumnas && <div className="pn-fila__acciones">{acciones}</div>}
    </article>
  );
}
