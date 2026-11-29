import { AlertCircle, CheckCircle2 } from "lucide-react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { VentanaAccesible } from "@/shared/components/panel/ConfirmDialog";

interface ConfirmDeleteModalProps {
  title: string;
  message: React.ReactNode;
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  neutro?: boolean;
  /** Acción que no borra nada (guardar, cambiar): botón e icono verdes. */
  verde?: boolean;
  loading?: boolean;
  /** Modo informativo (punto 3, proveedores): icono ámbar y UN solo botón
   *  "Entendido", sin Cancelar ni confirmación. Es opt-in: el resto de
   *  pantallas siguen recibiendo la alerta de confirmación de siempre. */
  informativo?: boolean;
}

export function ConfirmDeleteModal({
  title,
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Eliminar",
  cancelLabel = "Cancelar",
  neutro = false,
  verde = false,
  loading = false,
  informativo = false,
}: ConfirmDeleteModalProps) {
  return (
    <VentanaAccesible onCerrar={loading ? undefined : onCancel} className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm">
      <div className="pn-dialogo">
        <div className="flex items-center gap-3 mb-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${informativo ? "bg-amber-100" : verde ? "bg-emerald-100" : neutro ? "bg-muted" : "bg-red-100"}`}>
            {(neutro || verde) && !informativo
              ? <CheckCircle2 className={`w-5 h-5 ${verde ? "text-emerald-600" : "text-foreground"}`} />
              : <AlertCircle className={`w-5 h-5 ${informativo ? "text-amber-600" : "text-red-600"}`} />}
          </div>
          <h2 style={{ margin: 0 }}>{title}</h2>
        </div>
        <div className="pn-dialogo__caja">{message}</div>
        <div className="pn-dialogo__botones">
          {informativo ? (
            <BotonAccion data-foco-inicial variante="oscuro" onClick={onCancel} disabled={loading}>Entendido</BotonAccion>
          ) : (
            <>
              <BotonAccion data-foco-inicial variante="oscuro" onClick={onCancel} disabled={loading}>{cancelLabel}</BotonAccion>
              <BotonAccion variante={verde ? "bien" : neutro ? "normal" : "peligro"} onClick={onConfirm} disabled={loading}>
                {loading ? "Guardando…" : confirmLabel}
              </BotonAccion>
            </>
          )}
        </div>
      </div>
    </VentanaAccesible>
  );
}
