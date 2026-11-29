import { useId, type HTMLAttributes, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { useIdioma } from "@/shared/i18n";

export interface PropsControl {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  "aria-required"?: boolean;
}

/** Asterisco de campo obligatorio. Es solo visual: el control lleva `aria-required`. */
export function Asterisco() {
  return <span className="text-red-500" aria-hidden="true"> *</span>;
}

/** Línea «* Obligatorio»; va en la fila de botones, así no agrega alto. */
export function LeyendaObligatorio() {
  const { t } = useIdioma();
  return (
    <span className="pn-leyenda-obligatorio">
      <span className="text-red-500" aria-hidden="true">*</span> {t("comun.leyendaObligatorio")}
    </span>
  );
}

/** Error con icono. No fija tamaño ni márgenes: los pone cada formulario con `className`. */
export function TextoError({ children, className = "", ...resto }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p {...resto} className={`pn-error ${className}`.trim()}>
      <AlertCircle aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/**
 * Etiqueta arriba + control + ayuda + error. `children` puede ser un nodo
 * (si le pones tú el id) o una función que recibe los atributos de accesibilidad:
 *   <CampoFormulario etiqueta="Nombre">{(p) => <input {...p} />}</CampoFormulario>
 */
export function CampoFormulario({
  etiqueta,
  obligatorio,
  ayuda,
  error,
  children,
}: {
  etiqueta: string;
  /** Pinta el asterisco y pasa `aria-required` al control. No valida nada. */
  obligatorio?: boolean;
  ayuda?: string;
  /** Una frase que diga cómo arreglarlo. */
  error?: string;
  children: ReactNode | ((p: PropsControl) => ReactNode);
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const describe = [ayuda ? idAyuda : "", error ? idError : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`pn-campo${error ? " pn-campo--error" : ""}`}>
      <label htmlFor={id} className="pn-etiqueta">
        {etiqueta}
        {obligatorio && <Asterisco />}
      </label>
      {typeof children === "function"
        ? children({ id, "aria-describedby": describe, "aria-invalid": error ? true : undefined, "aria-required": obligatorio || undefined })
        : children}
      {ayuda && <p id={idAyuda} className="pn-campo__ayuda">{ayuda}</p>}
      {error && (
        <p id={idError} className="pn-campo__error" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
