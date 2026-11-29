import { useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/shared/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { useIdioma } from "@/shared/i18n";
import { normalizarTexto, ordenarPorRelevancia } from "@/shared/utils/names";

export type OpcionSelector = {
  value: string;
  label: string;
  /** Nombre a secas si `label` lleva datos de más: sirve para ordenar la búsqueda. */
  nombre?: string;
  /** Datos secundarios por los que también se busca (documento, código, NIT…). */
  buscar?: string;
};

/** Con más opciones que estas aparece la caja de búsqueda. */
const SIN_BUSQUEDA_HASTA = 8;
/** `cmdk` no admite un valor vacío. */
const VACIO = "__vacio__";
const clave = (value: string) => value || VACIO;

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange" | "onBlur" | "type"> & {
  value: string;
  onChange: (value: string) => void;
  /** Se llama al salir del campo (no al abrir la lista), como en un `<select>`. */
  onBlur?: () => void;
  opciones: OpcionSelector[];
  /** Texto sin selección. */
  placeholder: string;
  /** El `<select>` anterior dejaba volver a «sin selección». */
  permiteVaciar?: boolean;
};

/** Reemplaza un `<select>` del panel: lista con check, teclado y, si hay muchas
 *  opciones, búsqueda sin distinguir mayúsculas ni tildes. */
export function SelectorBuscable({
  value,
  onChange,
  onBlur,
  opciones,
  placeholder,
  permiteVaciar = false,
  className = "",
  disabled,
  ...boton
}: Props) {
  const { t } = useIdioma();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [resaltado, setResaltado] = useState("");
  const idLista = useId();
  const disparador = useRef<HTMLButtonElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  const abiertoRef = useRef(false);
  /** Por qué se cerró: decide si el foco vuelve al botón. */
  const salida = useRef<"volver" | "fuera" | "tab">("volver");
  /** Letras escritas seguidas en una lista sin caja de búsqueda. */
  const escrito = useRef({ texto: "", hora: 0 });

  const elegida = opciones.find((o) => o.value === value);
  const conBusqueda = opciones.length > SIN_BUSQUEDA_HASTA;
  const todas = permiteVaciar ? [{ value: "", label: placeholder }, ...opciones] : opciones;
  const filtrar = (consulta: string) => {
    const q = normalizarTexto(consulta);
    if (!q) return todas;
    const halladas = opciones.filter((o) => normalizarTexto(`${o.label} ${o.buscar ?? ""}`).includes(q));
    return ordenarPorRelevancia(halladas, consulta, (o) => o.nombre ?? o.label);
  };
  const visibles = filtrar(texto);

  const cambiarAbierto = (abrir: boolean) => {
    abiertoRef.current = abrir;
    if (abrir) {
      salida.current = "volver";
      escrito.current = { texto: "", hora: 0 };
      setTexto("");
      setResaltado(clave(elegida ? value : todas[0]?.value ?? ""));
    }
    setAbierto(abrir);
  };

  /** Como en un `<select>`: escribir resalta la primera opción que empiece así;
   *  repetir la misma letra recorre las que empiezan por ella. */
  const saltarPorLetra = (letra: string) => {
    const ahora = Date.now();
    const previo = ahora - escrito.current.hora < 700 ? escrito.current.texto : "";
    const tecleado = previo + letra;
    escrito.current = { texto: tecleado, hora: ahora };
    // La «x» final evita que se recorte un espacio recién escrito.
    const normal = (s: string) => normalizarTexto(`${s}x`).slice(0, -1);
    const repetida = [...tecleado].every((c) => normal(c) === normal(tecleado[0]));
    const buscado = normal(repetida ? tecleado[0] : tecleado);
    if (!buscado.trim()) return;
    // Con una sola letra (o repetida) se sigue desde la siguiente a la resaltada.
    const actual = todas.findIndex((o) => clave(o.value) === resaltado);
    const desde = repetida ? actual + 1 : Math.max(actual, 0);
    const orden = [...todas.slice(desde), ...todas.slice(0, desde)];
    const hallada = orden.find((o) => normalizarTexto(o.label).startsWith(buscado));
    if (!hallada) return;
    setResaltado(clave(hallada.value));
    requestAnimationFrame(() => contenido.current?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
  };

  const teclas = (e: KeyboardEvent) => {
    if (!conBusqueda && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      saltarPorLetra(e.key);
      return;
    }
    if (e.key !== "Tab") return;
    // Tab sale del campo: se cierra sin cambiar y sigue desde el botón.
    e.stopPropagation();
    salida.current = "tab";
    abiertoRef.current = false;
    setAbierto(false);
    disparador.current?.focus();
  };

  return (
    <Popover open={abierto} onOpenChange={cambiarAbierto}>
      <PopoverTrigger asChild>
        <button
          {...boton}
          ref={disparador}
          type="button"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={idLista}
          disabled={disabled}
          className={`pn-selector ${className}`.trim()}
          onBlur={() => { if (!abiertoRef.current) onBlur?.(); }}
        >
          <span>{elegida?.label ?? placeholder}</span>
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        id={idLista}
        align="start"
        collisionPadding={8}
        className="pn-lista-buscador"
        // Los diálogos bloquean la rueda y el arrastre fuera de su caja: al no
        // dejar subir el evento, la lista (en portal) se puede recorrer.
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const caja = contenido.current;
          (caja?.querySelector<HTMLElement>("input") ?? caja?.querySelector<HTMLElement>("[cmdk-root]"))?.focus();
          requestAnimationFrame(() => caja?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
        }}
        onInteractOutside={() => { salida.current = "fuera"; abiertoRef.current = false; }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (salida.current === "volver") disparador.current?.focus();
          else if (salida.current === "fuera" && document.activeElement !== disparador.current) onBlur?.();
        }}
      >
        {/* La referencia va en este div: los de `ui/*` no la reenvían. */}
        <div ref={contenido}>
        <Command shouldFilter={false} value={resaltado} onValueChange={setResaltado} onKeyDown={teclas}>
          {conBusqueda && (
            <CommandInput
              value={texto}
              onValueChange={(v) => { setTexto(v); setResaltado(clave(filtrar(v)[0]?.value ?? "")); }}
              placeholder={t("comun.buscar")}
              aria-label={t("comun.buscar")}
            />
          )}
          <CommandList>
            <CommandEmpty>{t("comun.sinResultados")}</CommandEmpty>
            {visibles.map((o) => (
              <CommandItem
                key={clave(o.value)}
                value={clave(o.value)}
                title={o.label}
                onSelect={() => {
                  // Igual que un `<select>`: elegir lo mismo no avisa un cambio.
                  if (o.value !== value) onChange(o.value);
                  cambiarAbierto(false);
                }}
              >
                <Check className={o.value === value ? "" : "invisible"} aria-hidden="true" />
                <span className="pn-desplegable__texto">{o.label}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
        </div>
      </PopoverContent>
    </Popover>
  );
}
