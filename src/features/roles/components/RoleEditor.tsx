import { type AccesosMap, type Rol, KEY, accionesDeSub, type Accion, type Celda, subsDeCelda, MENU_TREE, COLUMNAS_MATRIZ, ETIQUETA_COLUMNA, AREAS_MATRIZ, frasePermisos } from "@/features/roles/utils/roles";
import { useEffect, useRef, useState } from "react";
import { claveGeneroRol, sugerenciaGenerica, formaDobleGenerica, formatearNombreRol } from "@/shared/utils/roleName";
import { validarNombre } from "@/shared/components/FormInputs";
import { CampoFormulario, Asterisco } from "@/shared/components/panel/FormField";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { OpcionesBotones } from "@/shared/components/buttons/OptionButtons";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { DialogoConfirmacion } from "@/shared/components/panel/ConfirmDialog";

const ENCABEZADOS_CORTOS: Record<Accion, string> = {
  Ver: "Ver",
  Crear: "Crear",
  Editar: "Editar",
  Eliminar: "Borrar",
  "Descargar Excel": "Excel",
};

// ── Formulario crear / cambiar cargo ─────────────────────────────────
export function EditorCargo({ title, initialNombre, initialDesc, initialActivo, initialAccesos, onClose, onSave, roles, rolId, accesosPropios }: {
  title: string;
  initialNombre: string; initialDesc: string; initialActivo: boolean; initialAccesos: AccesosMap;
  onClose: () => void;
  onSave: (nombre: string, desc: string, activo: boolean, accesos: AccesosMap) => Promise<void>;
  roles: Rol[];
  rolId?: string;
  accesosPropios?: AccesosMap;
}) {
  const [nombre,     setNombre]     = useState(initialNombre);
  const [desc,       setDesc]       = useState(initialDesc);
  const [activo,     setActivo]     = useState(initialActivo);
  const [accesos,    setAccesos]    = useState<AccesosMap>({ ...initialAccesos });
  const [errors,     setErrors]     = useState<{ nombre?: string; modulos?: string }>({});
  const [revisar, setRevisar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, []);

  // ── P3 — Validación en tiempo real del nombre del rol ──────────────────
  // Se deriva del valor mientras se escribe (no al enviar), igual que en los
  // demás módulos: formato razonable con `validarNombre` (letras y espacios)
  // y duplicado por CLAVE DE GÉNERO contra `roles` (un solo rol agrupa a
  // hombres y mujeres: "Mesero" y "Mesera" son el mismo rol), excluyendo el
  // rol que se está editando (`rolId`). También rechaza formas femeninas
  // (con su sugerencia genérica) y formas dobles ("Mesero o mesera").
  // El campo vacío sin tocar no muestra error: el envío (handleSave) sigue
  // siendo la red de seguridad para ese caso.
  const nombreTrim = nombre.trim();
  const claveNueva = nombreTrim ? claveGeneroRol(nombreTrim) : "";
  const rolExistente = claveNueva
    ? roles.find(r => r.id !== rolId && claveGeneroRol(r.nombre) === claveNueva)
    : undefined;
  const sugerida = nombreTrim ? sugerenciaGenerica(nombreTrim) : null;
  const errFemenina = sugerida
    ? `Usa la forma genérica del cargo: «${sugerida}»`
    : null;
  const doble = nombreTrim ? formaDobleGenerica(nombreTrim) : null;
  const nombreErrorTiempoReal =
    !nombreTrim
      ? undefined
      : validarNombre(nombreTrim)
        ? "Usa solo letras y espacios, sin espacios dobles"
        : rolExistente
          ? `Ya existe el rol «${rolExistente.nombre}». Un solo rol agrupa a hombres y mujeres.`
          : doble
            ? `Un solo nombre agrupa a todos: usa «${doble}»`
            : errFemenina ?? undefined;
  // Lo que se pinta bajo el campo: el error en tiempo real manda; si no hay,
  // el que quedó del último intento de guardar.
  const nombreError = nombreErrorTiempoReal ?? errors.nombre;
  // P3: el botón queda bloqueado mientras el nombre tenga cualquiera de estos
  // errores (formato, duplicado, forma doble o femenina); nunca sin
  // explicación visible.
  const guardarNombreBloqueado = !!nombreErrorTiempoReal || !!errors.modulos;
  /** Reemplaza el texto del campo por su forma genérica (botón "Usar «…»"). */
  const aplicarSugerencia = () => {
    if (!sugerida) return;
    setNombre(sugerida);
    setErrors(p => ({ ...p, nombre: undefined }));
  };

  const isSubOn = (m: string, s: string) => {
    const k = KEY(m, s);
    return k in accesos && accesos[k].length > 0;
  };
  // Un módulo está "completo" cuando cada sub-opción tiene TODAS las acciones
  // que le tocan, y eso depende del sub-módulo: "Descargar Excel" solo existe en
  // los 6 sub-módulos de `SUBS_CON_EXCEL`.
  const isAllMod = (m: string, subs: string[]) =>
    subs.every(s => accionesDeSub(m, s).every(a => (accesos[KEY(m, s)] ?? []).includes(a)));

  // ¿El usuario con sesión tiene este privilegio concreto? Si no, el rol no
  // puede asignárselo (evita que un rol suplente parcial conceda más de lo
  // que su propio usuario tiene). Un Administrador suplente con todos los
  // privilegios sí puede asignar cualquiera.
  const puedeAsignar = (m: string, s: string, accion: Accion) =>
    accesosPropios === undefined || (accesosPropios[KEY(m, s)] ?? []).includes(accion);

  const toggleAccion = (m: string, s: string, accion: Accion) => {
    const k = KEY(m, s);
    setErrors(p => ({ ...p, modulos: undefined }));
    if (!puedeAsignar(m, s, accion)) return;
    setAccesos(prev => {
      const cur = prev[k] ?? [];
      return { ...prev, [k]: cur.includes(accion) ? cur.filter(a => a !== accion) : [...cur, accion] };
    });
  };

  const toggleCelda = (celda: Celda) => {
    const subs = subsDeCelda(celda);
    const allOn = isAllMod(celda.modulo, subs);
    setAccesos(prev => {
      const next = { ...prev };
      subs.forEach(sub => {
        next[KEY(celda.modulo, sub)] = allOn
          ? []
          : accionesDeSub(celda.modulo, sub).filter(a => puedeAsignar(celda.modulo, sub, a));
      });
      return next;
    });
    setErrors(p => ({ ...p, modulos: undefined }));
  };

  const selectedSubs = MENU_TREE.flatMap(({ modulo, subs }) =>
    subs.filter(sub => isSubOn(modulo, sub)).map(sub => ({ modulo, sub }))
  );

  const handleSave = () => {
    const errs: { nombre?: string; modulos?: string } = {};
    const aGuardar = nombre.trim();
    if (!aGuardar) errs.nombre = "Escribe el nombre del cargo para poder guardarlo";
    else if (validarNombre(aGuardar)) errs.nombre = "Usa solo letras y espacios, sin espacios dobles";
    else if (rolExistente) errs.nombre = `Ya existe el rol «${rolExistente.nombre}». Un solo rol agrupa a hombres y mujeres.`;
    else if (doble) errs.nombre = `Un solo nombre agrupa a todos: usa «${doble}»`;
    else if (errFemenina) errs.nombre = errFemenina;
    if (selectedSubs.length === 0) errs.modulos = "Marca al menos una casilla para que el cargo pueda hacer algo.";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setRevisar(true);
  };

  return (
    <>
      <div className="pn-contenido pn-editor-rol">
        <header className="pn-encabezado pn-editor-rol__cab">
          <h1 ref={titulo} tabIndex={-1}>{title}</h1>
          <BotonAccion icono={ArrowLeft} disabled={guardando} onClick={onClose}>Volver a Roles</BotonAccion>
        </header>

        <section className="pn-seccion pn-editor-rol__datos" aria-label="Datos del cargo">
          <div className="pn-editor-rol__campos">
            <div>
              <CampoFormulario
                etiqueta="Nombre del cargo"
                obligatorio
                ayuda="Usa un nombre para todos, por ejemplo Mesero"
                error={nombreError}
              >
                {(p) => (
                  <input
                    {...p}
                    value={nombre}
                    onChange={e => {
                      setNombre(e.target.value);
                      if (errors.nombre) setErrors(prev => ({ ...prev, nombre: undefined }));
                    }}
                    placeholder="Ej: Cajero"
                  />
                )}
              </CampoFormulario>
              {sugerida && nombreError === errFemenina && (
                <BotonAccion className="mt-1" onClick={aplicarSugerencia}>Usar «{sugerida}»</BotonAccion>
              )}
            </div>
            <CampoFormulario etiqueta="Descripción">
              {(p) => (
                <textarea
                  {...p}
                  value={desc}
                  onChange={e => setDesc(e.target.value)}
                  rows={2}
                  placeholder="Ej: Atiende la caja y cobra los pedidos"
                />
              )}
            </CampoFormulario>
            {!rolId && (
              <div className="pn-editor-rol__estado">
                <p className="pn-etiqueta">Estado del cargo</p>
                <OpcionesBotones
                  etiqueta="Estado del cargo"
                  valor={activo ? "activo" : "inactivo"}
                  onChange={v => setActivo(v === "activo")}
                  opciones={[
                    { valor: "activo", etiqueta: "Encendido" },
                    { valor: "inactivo", etiqueta: "Apagado" },
                  ]}
                />
              </div>
            )}
          </div>
        </section>

        <section className="pn-seccion pn-editor-rol__privilegios" aria-labelledby="titulo-privilegios-cargo">
          <h2 id="titulo-privilegios-cargo">Asignar privilegios<Asterisco /></h2>
          {errors.modulos && (
            <p className="pn-campo__error" role="alert">
              <AlertCircle size={20} aria-hidden="true" />
              <span>{errors.modulos}</span>
            </p>
          )}
          <div className="pn-matriz-caja overflow-auto" role="region" aria-label="Tabla de privilegios" tabIndex={0}>
            <table className="pn-matriz">
              <thead>
                <tr>
                  <th scope="col">Opción del menú</th>
                  {COLUMNAS_MATRIZ.map(a => (
                    <th key={a} scope="col" aria-label={ETIQUETA_COLUMNA[a]}>
                      <span className="pn-matriz__etiqueta" aria-hidden="true">{ETIQUETA_COLUMNA[a]}</span>
                      <span className="pn-matriz__etiqueta-corta" aria-hidden="true">{ENCABEZADOS_CORTOS[a]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {AREAS_MATRIZ.map(({ modulo, subs }) => {
                const todo = isAllMod(modulo, subs);
                return (
                  <tbody key={modulo}>
                    <tr className="pn-matriz__area">
                      <th scope="rowgroup" colSpan={COLUMNAS_MATRIZ.length + 1}>
                        <span>{modulo}</span>
                        <button
                          type="button"
                          className="pn-chip"
                          onClick={() => toggleCelda({ nombre: modulo, modulo })}
                        >
                          {todo ? `Quitar todo de ${modulo}` : `Marcar todo en ${modulo}`}
                        </button>
                      </th>
                    </tr>
                    {subs.map(sub => {
                      const k = KEY(modulo, sub);
                      const marcadas = accesos[k] ?? [];
                      const disponibles = accionesDeSub(modulo, sub);
                      return (
                        <tr key={sub}>
                          <th scope="row">{sub}</th>
                          {COLUMNAS_MATRIZ.map(a => {
                            if (!disponibles.includes(a)) {
                              return (
                                <td key={a} className="pn-matriz__na">
                                  <span aria-hidden="true">—</span>
                                  <span className="sr-only">{`${sub}: ${ETIQUETA_COLUMNA[a]} no aplica`}</span>
                                </td>
                              );
                            }
                            const permitido = puedeAsignar(modulo, sub, a);
                            return (
                              <td key={a}>
                                <input
                                  type="checkbox"
                                  checked={marcadas.includes(a)}
                                  disabled={!permitido}
                                  onChange={() => toggleAccion(modulo, sub, a)}
                                  aria-label={`${sub}: ${ETIQUETA_COLUMNA[a]}`}
                                  title={permitido ? undefined : "No tienes este permiso para poder darlo"}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          </div>
        </section>

        <footer className="pn-editor-rol__pie">
          <BotonAccion variante="normal" disabled={guardando} onClick={onClose}>Cancelar</BotonAccion>
          <BotonAccion
            variante="principal"
            onClick={handleSave}
            disabled={guardando || guardarNombreBloqueado}
            title={guardarNombreBloqueado ? "Corrige lo que está en rojo para guardar" : undefined}
          >
            {guardando ? "Guardando…" : "Guardar cargo"}
          </BotonAccion>
        </footer>
      </div>
      {revisar && (
        <DialogoConfirmacion
          abierto
          onCambiarAbierto={setRevisar}
          titulo={`Revisar permisos de ${formatearNombreRol(nombre)}`}
          queVaAPasar={selectedSubs.map(({ modulo, sub }) => `${sub}: ${frasePermisos(accesos[KEY(modulo, sub)] ?? [])}`)}
          textoSeguro="Volver"
          textoAccion="Confirmar"
          onConfirmar={() => {
            setGuardando(true);
            void onSave(formatearNombreRol(nombre), desc.trim(), activo, accesos).finally(() => setGuardando(false));
          }}
        />
      )}
    </>
  );
}
