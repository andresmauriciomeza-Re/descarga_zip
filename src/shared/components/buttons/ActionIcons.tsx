import { BotonIcono } from "@/shared/components/buttons/ActionButton";
import { useIdioma } from "@/shared/i18n";

/**
 * Acciones de fila en el orden ver → editar → eliminar. Icono, color, tooltip y
 * estado deshabilitado los pone `BotonIcono`.
 *
 * Cada acción se muestra sólo si su callback existe; los flags `*Disabled` la
 * muestran atenuada y sin acción, con el motivo (`*Title`) en el tooltip.
 */
interface ActionIconsProps {
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  viewDisabled?: boolean;
  editDisabled?: boolean;
  deleteDisabled?: boolean;
  /** Tooltip específico (p. ej. el motivo por el que está deshabilitado). */
  viewTitle?: string;
  editTitle?: string;
  deleteTitle?: string;
  /** Nombre de la acción de eliminar cuando el módulo la usa para otra cosa
   *  (p. ej. Productos la convirtió en "Descontinuar"). */
  deleteLabel?: string;
}

export function ActionIcons({
  onView,
  onEdit,
  onDelete,
  viewDisabled = false,
  editDisabled = false,
  deleteDisabled = false,
  viewTitle,
  editTitle,
  deleteTitle,
  deleteLabel,
}: ActionIconsProps) {
  const { tf } = useIdioma();
  return (
    <div className="pn-acciones-icono">
      {onView && (
        <BotonIcono accion="ver" onClick={onView} deshabilitado={viewDisabled} motivo={viewTitle} />
      )}
      {onEdit && (
        <BotonIcono accion="editar" onClick={onEdit} deshabilitado={editDisabled} motivo={editTitle} />
      )}
      {onDelete && (
        <BotonIcono
          accion="borrar"
          texto="eliminar"
          onClick={onDelete}
          deshabilitado={deleteDisabled}
          motivo={deleteTitle ?? (deleteLabel && tf(deleteLabel))}
        />
      )}
    </div>
  );
}
