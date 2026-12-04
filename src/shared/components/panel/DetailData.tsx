import { useEffect, useId, type ReactNode } from "react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { VentanaAccesible } from "@/shared/components/panel/ConfirmDialog";

/** Ventana grande de «Ver detalle», encima del listado: cabecera con «Cerrar»,
 *  cuerpo en una o dos columnas y pie solo si hay acciones propias.
 *  Los hijos son `ColumnaDetalle`. */
export function VentanaDetalle({
  titulo,
  subtitulo,
  antes,
  insignia,
  pie,
  onCerrar,
  unaColumna = false,
  className = "",
  children,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  /** Avatar o dibujo a la izquierda del título. */
  antes?: ReactNode;
  /** Estado u otras etiquetas junto al título. */
  insignia?: ReactNode;
  pie?: ReactNode;
  onCerrar: () => void;
  unaColumna?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const idTitulo = useId();
  // El listado de atrás no se desplaza: al cerrar está donde se dejó.
  useEffect(() => {
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previo;
    };
  }, []);

  return (
    <VentanaAccesible onCerrar={onCerrar} etiquetadoPor={idTitulo} className="pn-ventana-fondo fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className={`pn-ventana-detalle bg-card rounded-2xl w-full max-w-[1152px] shadow-2xl border border-border max-h-[calc(100dvh-1.5rem)] flex flex-col ${className}`.trim()}>
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="min-w-0 flex items-center gap-4">
            {antes}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 id={idTitulo} className="pn-ventana-detalle__titulo">{titulo}</h2>
                {insignia}
              </div>
              {subtitulo && <p className="pn-ventana-detalle__subtitulo">{subtitulo}</p>}
            </div>
          </div>
          <BotonAccion variante="normal" className="shrink-0" data-foco-inicial onClick={onCerrar}>Cerrar</BotonAccion>
        </div>
        <div className={`pn-ventana-detalle__cuerpo${unaColumna ? "" : " pn-ventana-detalle__cuerpo--dos"}`}>
          {children}
        </div>
        {pie && <div className="shrink-0 px-5 py-3 border-t border-border flex gap-3">{pie}</div>}
      </div>
    </VentanaAccesible>
  );
}

export function ColumnaDetalle({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`pn-ventana-detalle__col ${className}`.trim()}>{children}</div>;
}

/** Lista de datos en grilla: etiqueta pequeña arriba, valor en negrita. */
export function DatosDetalle({ datos }: { datos: { etiqueta: string; valor: ReactNode }[] }) {
  return (
    <dl className="pn-datos">
      {datos.map((d) => (
        <div key={d.etiqueta}>
          <dt>{d.etiqueta}</dt>
          <dd>{d.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Línea de tiempo: punto verde si ya pasó, gris si falta. */
export function Historial({
  pasos,
}: {
  pasos: { titulo: string; hora?: string; hecho: boolean }[];
}) {
  return (
    <ol className="pn-historial">
      {pasos.map((p) => (
        <li key={p.titulo} data-hecho={p.hecho}>
          <span className="pn-historial__punto" aria-hidden="true" />
          <div className="pn-historial__titulo">
            {p.titulo}
            <span className="sr-only">{p.hecho ? " (ya pasó)" : " (falta)"}</span>
          </div>
          {p.hora && <div className="pn-historial__hora">{p.hora}</div>}
        </li>
      ))}
    </ol>
  );
}
