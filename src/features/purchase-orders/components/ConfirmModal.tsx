import React from "react";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { VentanaAccesible } from "@/shared/components/panel/ConfirmDialog";

// ��������� CONFIRM MODAL ������������������������������������������������������������������������������������������������������������������������������������������������������������������������������������

export function ConfirmModal({
  title, body, detail, confirmLabel = "Confirmar", danger = false, icon, onConfirm, onCancel, showMotivo = false, motivo, onMotivoChange, loading = false,
}: {
  // `body` es opcional: hay confirmaciones que solo llevan `detail` como
  // advertencia (p. ej. "¿Está seguro de los cambios?"). Antes era obligatorio y
  // esas 3 llamadas fallaban el typecheck mientras en runtime pintaban un <p> vacío.
  title: string; body?: string; detail?: string; confirmLabel?: string;
  danger?: boolean; icon?: React.ReactNode; onConfirm: () => void; onCancel: () => void;
  showMotivo?: boolean; motivo?: string; onMotivoChange?: (value: string) => void;
  loading?: boolean;
}) {
  // Punto 6: sin motivo no hay anulación. Mientras el campo esté vacío el botón
  // de confirmación queda bloqueado y el aviso se mantiene visible (no aparece
  // solo tras un clic fallido).
  const motivoVacio = showMotivo && !(motivo ?? "").trim();

  return (
    <VentanaAccesible onCerrar={loading ? undefined : onCancel} className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm">
      <div className="pn-dialogo">
        {icon && <div className="mb-3">{icon}</div>}
        <h2>{title}</h2>
        {(body || detail) && (
          <div className="pn-dialogo__caja">
            {body && <p className="m-0">{body}</p>}
            {detail && <p className={`m-0 font-semibold ${danger ? "text-red-600" : "text-amber-600"}`}>{detail}</p>}
          </div>
        )}
        {showMotivo && (
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Motivo de anulación</label>
            <textarea
              value={motivo || ""}
              onChange={e => onMotivoChange?.(e.target.value)}
              placeholder="Escribe el motivo de la anulación..."
              className="w-full px-3 py-2 max-md:min-h-11 bg-muted border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              rows={3}
            />
            {/* Punto 6: aviso permanente mientras el motivo siga vacío. */}
            {motivoVacio && (
              <p className="text-xs font-semibold text-red-600 mt-1.5">
                Debes escribir el motivo de la anulación
              </p>
            )}
          </div>
        )}
        <div className="pn-dialogo__botones">
          <BotonAccion data-foco-inicial variante="oscuro" onClick={onCancel} disabled={loading}>Cancelar</BotonAccion>
          <BotonAccion
            variante={danger ? "peligro" : "bien"}
            onClick={onConfirm}
            disabled={motivoVacio || loading}
            aria-disabled={motivoVacio || loading}
          >
            {loading ? "Guardando…" : confirmLabel}
          </BotonAccion>
        </div>
      </div>
    </VentanaAccesible>
  );
}
