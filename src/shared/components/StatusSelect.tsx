import React from "react";
import { Check, ChevronDown } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import type { ReactNode } from "react";

/**
 * Colores compartidos para el pill de estado "Activo"/"Inactivo" (diseño de
 * Proveedores) con su variante dark: fondo translúcido oscuro y texto claro
 * del mismo tono. Los módulos multiestado conservan su propio mapa de
 * colores pero deben incluir las variantes `dark:` equivalentes.
 */
export const ESTADO_ACTIVO_COLOR =
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300";
export const ESTADO_INACTIVO_COLOR =
  "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300";

export interface EstadoOption<T extends string> {
  value: T;
  label: string;
  color: string; // clases Tailwind para el badge
  disabled?: boolean;
  help?: string;
}

interface EstadoSelectProps<T extends string> {
  value: T;
  /** Opcional: las pastillas de solo lectura (Ver detalle, modal de
      confirmación) no cambian nada y se quedan sin menú. */
  onChange?: (value: T) => void;
  options: EstadoOption<T>[];
  disabled?: boolean;
  className?: string;
  triggerContent?: ReactNode;
  triggerTitle?: string;
  triggerAriaLabel?: string;
}

export function EstadoSelect<T extends string>({
  value,
  onChange,
  options,
  disabled = false,
  className = "",
  triggerContent,
  triggerTitle,
  triggerAriaLabel = "Estado",
}: EstadoSelectProps<T>) {
  const seleccionada = options.find((o) => o.value === value);

  return (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger
        aria-label={triggerAriaLabel}
        title={triggerTitle}
        className={`${triggerContent
          ? "inline-flex h-8 w-8 max-md:h-11 max-md:w-11 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          : `inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border-0 max-md:relative max-md:after:absolute max-md:after:-inset-2 max-md:after:content-[''] ${
              seleccionada?.color || "bg-gray-100 text-gray-700"
            }`} focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors ${
          disabled ? "opacity-70 cursor-not-allowed" : "cursor-pointer"
        } ${className}`}
      >
        {triggerContent ?? <Select.Value placeholder={seleccionada?.label || value} />}
        {!disabled && !triggerContent && <ChevronDown className="w-3 h-3 shrink-0" />}
      </Select.Trigger>
      <Select.Portal>
        {/* z-[100]: el menú va en un portal al <body>, por encima de los overlays
            de los modales (z-50), de ConfirmModal (z-[70]) y de NuevoProveedorModal
            (z-[80]). Con z-50 quedaba DETRÁS del fondo y los clics no llegaban. */}
        {/* bg-popover/text-popover-foreground: en claro son #ffffff/#1a1a1a
            (igual que antes) y en oscuro toman el tema (--popover: #1c1c1c),
            así el menú de estado deja de verse blanco en modo oscuro. */}
        <Select.Content
          className="pn-desplegable pn-desplegable--radix z-[100] bg-popover text-popover-foreground rounded-xl shadow-xl border border-border overflow-hidden min-w-[9.375rem]"
          sideOffset={6}
          collisionPadding={8}
          position="popper"
        >
          <Select.Viewport className="p-1">
            {options.map((opt) => {
              const esSeleccionada = opt.value === value;
              const puntoColor = opt.color.match(/bg-[\w-]+/)?.[0] ?? "bg-gray-300";
              return (
                <Select.Item
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                  title={opt.help}
                  className={`relative flex w-full select-none items-center gap-2 rounded-lg px-2.5 py-2 max-md:min-h-11 text-xs font-medium outline-none cursor-pointer transition-colors data-[highlighted]:bg-primary/10 data-[highlighted]:text-primary data-[disabled]:opacity-50 ${
                    esSeleccionada ? "bg-primary/10 text-primary" : "text-foreground"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${puntoColor}`} />
                  <Select.ItemText>{opt.label}</Select.ItemText>
                  {esSeleccionada && <Check className="w-3.5 h-3.5 ml-auto shrink-0 text-primary" />}
                </Select.Item>
              );
            })}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
