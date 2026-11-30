import { useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Ban, Briefcase, CheckCircle2, ChefHat, ClipboardList, Eye, FileText, History, Info, PackageCheck, Pencil, Play, Power, PowerOff, Printer, Send, ShieldCheck, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/components/ui/tooltip";
import { useIdioma } from "@/shared/i18n";

export type VarianteBoton = "principal" | "normal" | "peligro" | "bien" | "oscuro";

type Comun = {
  variante?: VarianteBoton;
  /** Ícono lucide opcional, siempre a la izquierda del texto. */
  icono?: LucideIcon;
  children: ReactNode;
  className?: string;
};
type ComoBoton = Comun & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> & { href?: undefined };
type ComoEnlace = Comun & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "className"> & { href: string };

/** Botón grande con texto siempre visible. Con `href` se pinta como enlace. */
export function BotonAccion(props: ComoBoton | ComoEnlace) {
  const { variante = "normal", icono: Icono, children, className = "", ...resto } = props;
  const clases = `pn-boton pn-boton--${variante} ${className}`.trim();
  const contenido = (
    <>
      {Icono && <Icono size={22} aria-hidden="true" />}
      <span>{children}</span>
    </>
  );
  if ("href" in resto && resto.href !== undefined) {
    return (
      <a className={clases} {...(resto as AnchorHTMLAttributes<HTMLAnchorElement>)}>
        {contenido}
      </a>
    );
  }
  const { type = "button", ...b } = resto as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={clases} {...b}>
      {contenido}
    </button>
  );
}

/** Acciones de un registro: la misma acción lleva el mismo icono y color en todo el panel. */
const ACCIONES = {
  ver: { icono: Eye, tono: "neutro" },
  factura: { icono: FileText, tono: "neutro" },
  motivo: { icono: Info, tono: "neutro" },
  insumos: { icono: ClipboardList, tono: "neutro" },
  historial: { icono: History, tono: "neutro" },
  editar: { icono: Pencil, tono: "azul" },
  borrar: { icono: Trash2, tono: "rojo" },
  quitar: { icono: Trash2, tono: "rojo" },
  desactivar: { icono: PowerOff, tono: "ambar" },
  apagar: { icono: PowerOff, tono: "ambar" },
  activar: { icono: Power, tono: "verde" },
  // Pasos de un flujo: rellenos para distinguirlos; anular y dar de baja, con contorno.
  enviar: { icono: Send, tono: "rojo", estilo: "relleno" },
  invitar: { icono: Send, tono: "rojo", estilo: "relleno" },
  recibir: { icono: PackageCheck, tono: "rojo", estilo: "relleno" },
  entregar: { icono: PackageCheck, tono: "rojo", estilo: "relleno" },
  empezar: { icono: Play, tono: "rojo", estilo: "relleno" },
  listo: { icono: CheckCircle2, tono: "verde", estilo: "relleno" },
  completar: { icono: CheckCircle2, tono: "rojo", estilo: "relleno" },
  resolver: { icono: Undo2, tono: "rojo", estilo: "relleno" },
  contrato: { icono: Briefcase, tono: "rojo", estilo: "relleno" },
  anular: { icono: Ban, tono: "rojo", estilo: "contorno" },
  revisar: { icono: ShieldCheck, tono: "rojo", estilo: "relleno" },
  tanda: { icono: ChefHat, tono: "rojo", estilo: "sin-borde" },
  imprimir: { icono: Printer, tono: "neutro" },
  devolver: { icono: Undo2, tono: "neutro" },
  baja: { icono: Ban, tono: "rojo", estilo: "contorno" },
} satisfies Record<string, { icono: LucideIcon; tono: string; estilo?: "relleno" | "contorno" | "sin-borde" }>;

/** ¿Lo último que hizo la persona fue pulsar Tab? Así se distingue el foco por
 *  teclado del que devuelve un diálogo o un menú al cerrarse (Escape, Enter o clic). */
let llegoConTab = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => { llegoConTab = e.key === "Tab" || (llegoConTab && e.key === "Shift"); }, true);
  document.addEventListener("pointerdown", () => { llegoConTab = false; }, true);
}

/** Acción de fila: solo icono, con tooltip y nombre accesible, en cualquier ancho.
 *  Deshabilitado usa `aria-disabled` para que el tooltip con el motivo se pueda ver. */
export function BotonIcono({
  accion,
  texto = accion,
  valores,
  onClick,
  deshabilitado = false,
  motivo,
  sinTooltip = false,
}: {
  accion: keyof typeof ACCIONES;
  /** Clave en `comun.accion.*`: nombre accesible y tooltip. */
  texto?: string;
  /** Variables del texto, p. ej. los minutos que quedan. */
  valores?: Record<string, string | number>;
  onClick?: () => void;
  deshabilitado?: boolean;
  /** Por qué está deshabilitado (en español; se traduce al mostrarlo). */
  motivo?: string;
  /** Para disparadores que ya abren su propio panel al pasar el mouse. */
  sinTooltip?: boolean;
}) {
  const { t, tf } = useIdioma();
  const { icono: Icono, tono, estilo }: { icono: LucideIcon; tono: string; estilo?: string } = ACCIONES[accion];
  const nombre = t(`comun.accion.${texto}`, valores);
  const [abierto, setAbierto] = useState(false);
  const focoDevuelto = useRef(false);
  const boton = (
    <button
      type="button"
      className={`pn-icono pn-icono--${tono}${estilo ? ` pn-icono--${estilo}` : ""}`}
      aria-label={deshabilitado && motivo ? `${nombre}. ${tf(motivo)}` : nombre}
      aria-disabled={deshabilitado || undefined}
      // Estos corren antes que los del tooltip: deciden si se le deja abrir.
      onFocus={() => { focoDevuelto.current = !llegoConTab; }}
      onBlur={() => { focoDevuelto.current = false; }}
      onPointerMove={() => { focoDevuelto.current = false; }}
      onClick={(e) => {
        if (deshabilitado) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onClick?.();
      }}
    >
      <Icono aria-hidden="true" />
    </button>
  );
  if (sinTooltip) return boton;
  return (
    <Tooltip open={abierto} onOpenChange={(abrir) => setAbierto(abrir && !focoDevuelto.current)}>
      <TooltipTrigger asChild>{boton}</TooltipTrigger>
      <TooltipContent className="pn-tooltip" sideOffset={6}>
        {deshabilitado && motivo ? tf(motivo) : nombre}
      </TooltipContent>
    </Tooltip>
  );
}
