import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { Asterisco } from "@/shared/components/panel/FormField";
import { useIdioma } from "@/shared/i18n";

/* ─────────── Accesibilidad de ventanas hechas a mano ─────────── */

/** Ventanas abiertas, de abajo arriba: solo la última atiende el teclado. */
const pila: HTMLElement[] = [];
const ENFOCABLES = 'a[href], button, input, select, textarea, summary, [tabindex]';
const CAMPOS = 'input:not([type="hidden"]):not([type="file"]), select, textarea';
const OTRA_VENTANA = '[role="alertdialog"], [role="dialog"][aria-modal="true"], .pn-modal[role="dialog"], .pn-dialogo[role="dialog"]';

const usable = (el: HTMLElement) =>
  !el.matches(":disabled") && el.getAttribute("tabindex") !== "-1" && el.getClientRects().length > 0;
const dentroDe = (raiz: HTMLElement, selector: string) =>
  Array.from(raiz.querySelectorAll<HTMLElement>(selector)).filter(usable);

/** Devuelve el foco al botón que abrió la ventana, si el foco quedó suelto. */
function regresarFoco(abridor: Element | null) {
  window.setTimeout(() => {
    const actual = document.activeElement;
    if (actual && actual !== document.body) return;
    if (abridor instanceof HTMLElement && abridor.isConnected && abridor !== document.body) {
      abridor.focus({ preventScroll: true });
    } else {
      pila[pila.length - 1]?.focus({ preventScroll: true });
    }
  }, 0);
}

/** Va dentro del Content de un diálogo Radix sin Trigger (no devuelve el foco solo). */
export function DevolverFoco() {
  const [abridor] = useState(() => document.activeElement);
  useEffect(() => () => regresarFoco(abridor), [abridor]);
  return null;
}

/** Caja de una ventana: Escape, foco inicial, Tab dentro, retorno del foco y
 *  nombre accesible. No cambia el aspecto: usa las clases que se le pasen.
 *  El foco inicial va a [data-foco-inicial] o, si no hay, al primer campo. */
export function VentanaAccesible({
  onCerrar,
  cerrarConEscape = true,
  rol = "dialog",
  etiquetadoPor,
  como: Caja = "div",
  className,
  style,
  children,
}: {
  /** Lo mismo que hace su botón de cancelar. Sin él, Escape no cierra. */
  onCerrar?: () => void;
  cerrarConEscape?: boolean;
  /** "presentation": el hijo ya es un diálogo con nombre; aquí solo el teclado. */
  rol?: "dialog" | "alertdialog" | "presentation";
  /** Id del título; si falta se usa [data-titulo] o el primer encabezado. */
  etiquetadoPor?: string;
  como?: "div" | "section";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [abridor] = useState(() => document.activeElement);
  const idTitulo = useId();
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = cerrarConEscape ? onCerrar : undefined;

  useEffect(() => {
    const caja = ref.current;
    if (!caja) return;
    pila.push(caja);

    if (!etiquetadoPor && rol !== "presentation") {
      const titulo = caja.querySelector<HTMLElement>("[data-titulo]") ?? caja.querySelector<HTMLElement>("h1, h2, h3");
      if (titulo) {
        if (!titulo.id) titulo.id = idTitulo;
        caja.setAttribute("aria-labelledby", titulo.id);
      }
    }
    const seguro = caja.querySelector<HTMLElement>("[data-foco-inicial]:not(:disabled)");
    // Si ya hay un campo con autoFocus, se respeta.
    if (seguro || !caja.contains(document.activeElement)) {
      (seguro ?? dentroDe(caja, CAMPOS)[0] ?? dentroDe(caja, ENFOCABLES)[0] ?? caja).focus({ preventScroll: true });
    }

    // Una lista abierta se cierra antes que la ventana. Se mira al capturar,
    // antes de que la propia lista cambie su estado.
    let listaAbierta = false;
    const alCapturar = (e: KeyboardEvent) => {
      listaAbierta = e.key === "Escape" && e.target instanceof Element && e.target.getAttribute("aria-expanded") === "true";
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (pila[pila.length - 1] !== caja || (e.key !== "Escape" && e.key !== "Tab")) return;
      // Una confirmación o un visor abiertos encima mandan ellos.
      const encima = Array.from(document.querySelectorAll<HTMLElement>(OTRA_VENTANA)).some((otra) =>
        !pila.includes(otra) && !otra.contains(caja) && !caja.contains(otra) &&
        !!(caja.compareDocumentPosition(otra) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (encima) return;

      if (e.key === "Escape") {
        if (e.defaultPrevented || listaAbierta) return;
        e.preventDefault();
        e.stopPropagation();
        cerrarRef.current?.();
        return;
      }
      if (e.defaultPrevented) return;
      const lista = dentroDe(caja, ENFOCABLES);
      const actual = document.activeElement as HTMLElement | null;
      if (!lista.length) { e.preventDefault(); caja.focus(); return; }
      if (!actual || !caja.contains(actual)) {
        // Un desplegable en portal sigue siendo parte de la ventana.
        if (actual?.closest('[data-radix-popper-content-wrapper], [role="listbox"]')) return;
        e.preventDefault();
        lista[0].focus();
      } else if (e.shiftKey && (actual === lista[0] || actual === caja)) {
        e.preventDefault();
        lista[lista.length - 1].focus();
      } else if (!e.shiftKey && actual === lista[lista.length - 1]) {
        e.preventDefault();
        lista[0].focus();
      }
    };
    document.addEventListener("keydown", alCapturar, true);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alCapturar, true);
      document.removeEventListener("keydown", alTeclear);
      const i = pila.indexOf(caja);
      if (i >= 0) pila.splice(i, 1);
      regresarFoco(abridor);
    };
  }, [abridor, etiquetadoPor, idTitulo, rol]);

  return (
    <Caja ref={ref} role={rol} aria-modal={rol === "presentation" ? undefined : true} aria-labelledby={etiquetadoPor} tabIndex={-1} className={className} style={style}>
      {children}
    </Caja>
  );
}

export type TonoAccion = "rojo" | "neutro" | "verde";
const VARIANTE_TONO = { rojo: "peligro", neutro: "normal", verde: "bien" } as const;

interface Base {
  abierto: boolean;
  onCambiarAbierto: (abierto: boolean) => void;
  /** En forma de pregunta: «¿Desactivar a Laura Pérez?». */
  titulo: string;
}
interface Confirmar extends Base {
  variante?: "confirmar";
  /** Viñetas de «Qué va a pasar:». */
  queVaAPasar: string[];
  /** Muestra el campo «Motivo (opcional)». */
  pedirMotivo?: boolean;
  /** Texto del campo de motivo. Por defecto «Motivo (opcional)». */
  etiquetaMotivo?: string;
  /** El botón de la acción queda apagado mientras el motivo esté vacío. */
  motivoObligatorio?: boolean;
  /** Botón seguro, primero. Por defecto «No, dejarlo como está». */
  textoSeguro?: string;
  /** Botón de la acción, p. ej. «Sí, desactivar». */
  textoAccion: string;
  onConfirmar: (motivo: string) => void;
  /** Color de la acción: "rojo" para borrar, anular, rechazar o dar de baja;
   *  "neutro" para desactivar o apagar; "verde" (por defecto) para el resto. */
  tono?: TonoAccion;
}
interface Bloqueo extends Base {
  variante: "bloqueo";
  /** Viñetas de «Por qué no se puede:». */
  porQueNo: string[];
  /** Botón «Entendido». */
  textoEntendido?: string;
  /** Alternativa (p. ej. «Ver los pedidos pendientes»). */
  textoAlternativa?: string;
  onAlternativa?: () => void;
}

/** Diálogo accesible (Radix AlertDialog: foco atrapado y tecla Escape). */
export function DialogoConfirmacion(props: Confirmar | Bloqueo) {
  const { t } = useIdioma();
  const [motivo, setMotivo] = useState("");
  const idMotivo = useId();
  useEffect(() => {
    if (!props.abierto) setMotivo("");
  }, [props.abierto]);
  const cerrar = () => props.onCambiarAbierto(false);

  return (
    <AlertDialog.Root open={props.abierto} onOpenChange={props.onCambiarAbierto}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="pn-dialogo-fondo" />
        <AlertDialog.Content className="pn-dialogo">
          <DevolverFoco />
          <AlertDialog.Title>{props.titulo}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div>
              {props.variante === "bloqueo" ? (
                <div className="pn-dialogo__caja pn-dialogo__caja--ambar">
                  <strong>{t("comun.porQueNo")}</strong>
                  <ul>{props.porQueNo.map((linea) => <li key={linea}>{linea}</li>)}</ul>
                </div>
              ) : (
                <div className="pn-dialogo__caja">
                  <strong>{t("comun.queVaAPasar")}</strong>
                  <ul>{props.queVaAPasar.map((linea) => <li key={linea}>{linea}</li>)}</ul>
                </div>
              )}
            </div>
          </AlertDialog.Description>

          {props.variante !== "bloqueo" && props.pedirMotivo && (
            <div className="pn-campo" style={{ marginBottom: "1rem" }}>
              <label htmlFor={idMotivo} className="pn-etiqueta">{props.etiquetaMotivo ?? t("comun.motivoOpcional")}{props.motivoObligatorio && <Asterisco />}</label>
              <input id={idMotivo} aria-required={props.motivoObligatorio || undefined} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
          )}

          <div className="pn-dialogo__botones">
            {props.variante === "bloqueo" ? (
              <>
                <AlertDialog.Cancel asChild>
                  <BotonAccion variante="oscuro">{props.textoEntendido ?? t("comun.entendido")}</BotonAccion>
                </AlertDialog.Cancel>
                {props.textoAlternativa && (
                  <BotonAccion
                    variante="normal"
                    onClick={() => {
                      cerrar();
                      props.onAlternativa?.();
                    }}
                  >
                    {props.textoAlternativa}
                  </BotonAccion>
                )}
              </>
            ) : (
              <>
                <AlertDialog.Cancel asChild>
                  <BotonAccion variante="oscuro">{props.textoSeguro ?? t("comun.dejarComoEsta")}</BotonAccion>
                </AlertDialog.Cancel>
                <BotonAccion
                  variante={VARIANTE_TONO[props.tono ?? "verde"]}
                  disabled={!!props.motivoObligatorio && !motivo.trim()}
                  onClick={() => {
                    props.onConfirmar(motivo.trim());
                    cerrar();
                  }}
                >
                  {props.textoAccion}
                </BotonAccion>
              </>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
