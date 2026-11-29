import { SelectorBuscable } from "@/shared/components/panel/SearchableSelect";
import { useState } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import type { CategoriaProducto } from "@/features/product-categories/utils/product-categories";
import { configDeCategoria } from "@/shared/utils/categoryConfig";
import { mismoNombre, nombreLimpio } from "@/shared/utils/names";
import type { Producto } from "@/features/products/utils/products";
import { mensajeErrorProductos } from "@/features/products/services/productsApi";
import { VentanaAccesible } from "@/shared/components/panel/ConfirmDialog";
import { Asterisco, LeyendaObligatorio, TextoError } from "@/shared/components/panel/FormField";

const SERIF = "var(--font-titulo)";

const iCls =
  "w-full px-3 min-h-[2.875rem] bg-white border-2 border-[var(--pn-borde-campo)] rounded-[0.875rem] text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

/** Datos de una bebida ("Producto terminado") que comparten el Crear de
    Gestión de Productos y el "+ Crear producto" de Compras. */
export interface DatosBebida {
  nombre: string;
  contenido: number | string;
  contenidoUnidad?: string;
  unidadCompra?: string;
  unidadesPorEmpaque?: number | string;
}

/** Errores por campo; el primero de ellos se muestra con toast. */
export interface ErroresBebida {
  nombre?: string;
  contenido?: string;
  contenidoUnidad?: string;
  empaque?: string;
}

/** Bloque 2.3: las reglas de una bebida viven en UN solo lugar — el Crear de
    Gestión de Productos y el "+ Crear producto" de Nueva Compra / Orden de
    Compra / Recepción llaman esta función, así la validación no se duplica:
    nombre único (sin tildes ni mayúsculas de más), contenido obligatorio en
    ml o L y, si se compra en paca o caja, unidades por empaque enteras >= 2.
    `nombreRepetido` lo aporta cada pantalla contra su propio catálogo. */
export function erroresBebida(
  f: DatosBebida,
  nombreRepetido?: (nombre: string) => boolean,
): ErroresBebida {
  const e: ErroresBebida = {};
  if (!nombreLimpio(f.nombre)) {
    e.nombre = "El nombre es obligatorio";
  } else if (nombreRepetido?.(f.nombre)) {
    e.nombre = "Ya existe un producto con ese nombre";
  }
  const contenido = Number(f.contenido);
  if (!Number.isFinite(contenido) || contenido <= 0) {
    e.contenido = "Indica el contenido de la bebida (ej. 400 ml o 1.5 L)";
  }
  if (f.contenidoUnidad !== "ml" && f.contenidoUnidad !== "L") {
    e.contenidoUnidad = "Selecciona la unidad del contenido (ml o L)";
  }
  const uc =
    f.unidadCompra === "paca" || f.unidadCompra === "caja" ? f.unidadCompra : "und";
  if (uc !== "und") {
    const n = Number(f.unidadesPorEmpaque);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 1) {
      e.empaque = `Indica cuántas unidades trae la ${uc === "paca" ? "paca" : "caja"} (mínimo 2)`;
    }
  }
  return e;
}

/**
 * Bloque 2: "+ Crear producto" compartido por Nueva Compra, Orden de Compra y
 * Recepción de compra. Crea un producto "Producto terminado" en memoria —nace
 * con precio 0, sin imagen y estado "No disponible"— que entra al catálogo del
 * panel por el callback `onGuardar` (en App.tsx se agrega con `setProductos`;
 * al conectar la API ese callback será el único punto a cambiar). El precio y
 * la imagen se definen después en Gestión de Productos.
 */
export function CrearProductoModal({
  nombreInicial = "",
  productos,
  categorias,
  onGuardar,
  onClose,
}: {
  /** Texto que ya escribió el usuario en el buscador de Compras. */
  nombreInicial?: string;
  /** Catálogo completo: valida el nombre único y calcula el id PROD-###. */
  productos: Producto[];
  /** Categorías del panel; se filtran a las de tipo "Producto terminado". */
  categorias: CategoriaProducto[];
  onGuardar: (p: Producto) => Promise<Producto>;
  onClose: () => void;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [idCategoria, setIdCategoria] = useState("");
  const [contenido, setContenido] = useState("");
  const [contenidoUnidad, setContenidoUnidad] = useState<"ml" | "L">("ml");
  // La presentación de compra ya no se pide aquí (se elige en cada línea de
  // la compra/orden): la bebida nace comprándose por unidad.
  const unidadCompra = "und" as "und" | "paca" | "caja";
  const unidadesPorEmpaque = "";
  const [tocado, setTocado] = useState({
    nombre: false,
    categoria: false,
    contenido: false,
    empaque: false,
  });
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState("");

  // Sólo categorías de tipo "Producto terminado" (bebidas y reventa): los
  // "Producto insumo" (Pizzas, Lasañas) se producen, no se compran.
  const categoriasTerminadas = categorias.filter(
    (c) => configDeCategoria(c.id, c.nombre)?.tipo === "Producto terminado",
  );

  const errorCategoria = idCategoria ? undefined : "Selecciona una categoría";
  const errores = erroresBebida(
    { nombre, contenido, contenidoUnidad, unidadCompra, unidadesPorEmpaque },
    (n) => productos.some((p) => mismoNombre(p.nombre, n)),
  );
  const formValido =
    !errores.nombre &&
    !errorCategoria &&
    !errores.contenido &&
    !errores.contenidoUnidad &&
    !errores.empaque;

  const marcarTocado = (campo: keyof typeof tocado) =>
    setTocado((t) => ({ ...t, [campo]: true }));

  const submit = async () => {
    setIntentoGuardar(true);
    if (!formValido) return;
    const ucFinal =
      unidadCompra === "paca" || unidadCompra === "caja" ? unidadCompra : "und";
    // Mismo patrón de id que Gestión de Productos: el MAYOR sufijo numérico + 1
    // (con `length + 1` se reutilizaba un id si se había borrado un producto
    // del medio y quedaban dos filas con la misma clave).
    const nextNum =
      productos.reduce((max, p) => {
        const n = parseInt(p.id.replace("PROD-", ""), 10) || 0;
        return Math.max(max, n);
      }, 0) + 1;
    setGuardando(true);
    setErrorServidor("");
    try {
      await onGuardar({
      id: `PROD-${String(nextNum).padStart(3, "0")}`,
      nombre: nombreLimpio(nombre),
      idCategoria,
      tipo: "Producto terminado",
      // El precio de una bebida lo define Compras al facturar la compra
      // (monto + IVA); acá nace en 0. La ganancia NO se calcula en el panel.
      costoUnitario: 0,
      precioUnitario: 0,
      unidadVenta: "und",
      // Sin imagen: se sube después desde Gestión de Productos.
      imagen: "",
      imagenes: [],
      contenido: Number(contenido),
      contenidoUnidad,
      unidadCompra: ucFinal,
      unidadesPorEmpaque:
        ucFinal === "und" ? undefined : Math.trunc(Number(unidadesPorEmpaque)),
      stockDisponible: 0,
      estado: "No disponible",
      });
    } catch (error) {
      setErrorServidor(mensajeErrorProductos(error, "No se pudo crear el producto."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <VentanaAccesible onCerrar={onClose} className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="bg-card rounded-[1.375rem] w-full max-w-xl shadow-2xl border-2 border-border flex flex-col max-h-[calc(100dvh-2rem)]"
      >
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h3
              className="text-lg font-semibold text-foreground"
              style={{ fontFamily: SERIF, letterSpacing: "-0.01em" }}
            >
              Nuevo producto
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Es un producto que compramos ya hecho (como una bebida).
            </p>
          </div>
          <button
            onClick={onClose}
            className="pn-boton pn-boton--normal">
            Cerrar
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="pn-etiqueta">
              Nombre<Asterisco />
            </label>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onBlur={() => marcarTocado("nombre")}
              autoFocus
              aria-required="true"
              placeholder="Nombre del producto"
              className={`${iCls} transition-colors ${
                (tocado.nombre || intentoGuardar) && errores.nombre
                  ? "border-red-400 focus:ring-red-300"
                  : ""
              }`}
            />
            {(tocado.nombre || intentoGuardar) && errores.nombre && (
              <TextoError className="text-base mt-1.5">{errores.nombre}</TextoError>
            )}
            {errorServidor && <TextoError className="text-base mt-1.5">{errorServidor}</TextoError>}
          </div>
          <div>
            <label className="pn-etiqueta">
              Categoría<Asterisco />
            </label>
            <SelectorBuscable
              aria-label="Categoría"
              aria-required="true"
              value={idCategoria}
              placeholder="Seleccionar"
              permiteVaciar
              opciones={categoriasTerminadas.map((c) => ({ value: c.id, label: c.nombre }))}
              onChange={(id) => {
                setIdCategoria(id);
                marcarTocado("categoria");
              }}
              onBlur={() => marcarTocado("categoria")}
              className={`${iCls} transition-colors ${
                (tocado.categoria || intentoGuardar) && errorCategoria
                  ? "border-red-400 focus:ring-red-300"
                  : ""
              }`}
            />
            {(tocado.categoria || intentoGuardar) && errorCategoria && (
              <TextoError className="text-base mt-1.5">{errorCategoria}</TextoError>
            )}
          </div>
          {/* Presentación (bloque 2.3): misma regla que el Crear de Gestión de
              Productos — contenido obligatorio en ml o L. */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="pn-etiqueta">
                Contenido<Asterisco />
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={contenido}
                onChange={(e) => setContenido(e.target.value)}
                onBlur={() => marcarTocado("contenido")}
                placeholder="Ej: 400 o 1.5"
                aria-required="true"
                className={`${iCls} transition-colors ${
                  (tocado.contenido || intentoGuardar) && errores.contenido
                    ? "border-red-400 focus:ring-red-300"
                    : ""
                }`}
              />
              {(tocado.contenido || intentoGuardar) && errores.contenido && (
                <TextoError className="text-base mt-1.5">{errores.contenido}</TextoError>
              )}
            </div>
            <div>
              <label className="pn-etiqueta">
                Unidad
              </label>
              <select
                value={contenidoUnidad}
                onChange={(e) => setContenidoUnidad(e.target.value as "ml" | "L")}
                className={iCls}
              >
                <option value="ml">ml</option>
                <option value="L">L</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            El precio y la imagen se definen después en Gestión de Productos.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 px-6 py-4 border-t border-border shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-border rounded-xl text-sm font-semibold text-foreground hover:bg-muted cursor-pointer transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => void submit()}
            disabled={!formValido || guardando}
            className="pn-boton pn-boton--principal"
          >
            {guardando ? "Guardando…" : "Guardar el producto"}
          </button>
          <LeyendaObligatorio />
        </div>
      </motion.div>
    </VentanaAccesible>
  );
}
