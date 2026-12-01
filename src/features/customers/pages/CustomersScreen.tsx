import { obtenerVentasPanel } from "@/features/sales/services/salesApi";
import type { Venta } from "@/features/sales/utils/sales";
import { useIdioma } from "@/shared/i18n";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { AvisoBanner } from "@/shared/components/panel/NoticeBanner";
import { BotonAccion, BotonIcono } from "@/shared/components/buttons/ActionButton";
import { BotonRuta } from "@/shared/components/buttons/BreadcrumbButton";
import { BuscadorGrande } from "@/shared/components/panel/LargeSearch";
import { CampoFormulario, LeyendaObligatorio } from "@/shared/components/panel/FormField";
import { DatosDetalle } from "@/shared/components/panel/DetailData";
import { DialogoConfirmacion } from "@/shared/components/panel/ConfirmDialog";
import { EncabezadoPagina } from "@/shared/components/panel/PageHeader";
import { EstadoPill } from "@/shared/components/panel/StatusPill";
import { BarraFiltros, FiltrosChips } from "@/shared/components/panel/FilterChips";
import { OpcionesBotones } from "@/shared/components/buttons/OptionButtons";
import { PaginadorGrande, REGISTROS_POR_PAGINA } from "@/shared/components/panel/LargePaginator";
import { SeccionFormulario } from "@/shared/components/panel/FormSection";
import { HojaListado, TarjetaFila } from "@/shared/components/panel/RowCard";
import { VacioEstado, SinResultados, EsqueletoTarjetas } from "@/shared/components/panel/EmptyState";
import { DOC_TIPOS, fmtDoc } from "@/features/users/utils/users";
import type { Usuario } from "@/features/users/utils/users";
import type { Rol } from "@/features/roles/utils/roles";
import { filtrarCorreo, filtrarNombre, normalizarNombre, soloDigitos, validarCorreoBasico, validarDocumento, validarNombre, validarTelefono } from "@/shared/components/FormInputs";
import { cambiarEstadoCliente, crearCliente, editarCliente, eliminarCliente } from "@/shared/services/authService";
import { useCustomers } from "@/features/customers/hooks/useCustomers";
import type { Cliente } from "@/features/customers/utils/customers";
import { DevolverFoco } from "@/shared/components/panel/ConfirmDialog";

const SERIF = "var(--font-titulo)";
const MONO  = "var(--font-texto)";


export function GestionClientesScreen({ canCreate = true, canEdit = true, puedeVerPedidos = false, onVerPedido, canDelete = true, clientes: _clientes, setClientes: _setClientes, usuarios, roles = [], sesionCorreo = "" }: {
  puedeVerPedidos?: boolean;
  onVerPedido?: (venta: Venta) => void;
  canCreate?: boolean; canEdit?: boolean; canDelete?: boolean;
  clientes: Cliente[];
  setClientes: React.Dispatch<React.SetStateAction<Cliente[]>>;
  usuarios: Usuario[];
  /** Roles del sistema: con ellos se dice quién es Administrador. */
  roles?: Rol[];
  /** Correo de la cuenta con la que se abrió la sesión (su propio cliente). */
  sesionCorreo?: string;
}) {
  const { clientes, cargando, errorCarga, cargarClientes, search, setSearch, filterEstado, setFiltro, sortBy, setSortBy, setPage, total, inact, filtered, pageActual, paged } = useCustomers();
  const [detailItem,   setDetailItem] = useState<Cliente | null>(null);
  const [showCreate,   setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState<Cliente | null>(null);
  const [deleteItem, setDeleteItem] = useState<Cliente | null>(null);
  const [operando, setOperando] = useState(false);
  const [newNombre,    setNewNombre]  = useState("");
  const [newCorreo,    setNewCorreo]  = useState("");
  const [newTelefono,  setNewTelefono]= useState("");
  const [newTipoDoc,   setNewTipoDoc] = useState("CC");
  const [newDocumento, setNewDocumento] = useState("");
  const [newActivo,    setNewActivo]  = useState(true);
  const [createErrors, setCreateErrors] = useState<{ nombre?: string; correo?: string; tipoDocumento?: string; numeroDocumento?: string; telefono?: string }>({});





  // ── Bloqueos del estado de un cliente ─────────────────────────────────
  // Dos cuentas no se pueden apagar: la del administrador (si no, nadie
  // entraría al panel) y la propia (el usuario se dejaría fuera de su sesión).
  const rolDeCorreo = (correo: string): Rol | null => {
    const em = correo.trim().toLowerCase();
    // Un correo vacío nunca coincide con otro vacío: si no, todos los clientes
    // sin correo (p. ej. los creados desde una venta) tomarían el rol del
    // primer usuario también sin correo.
    if (!em) return null;
    const u = usuarios.find((x) => x.correo.trim().toLowerCase() === em);
    if (!u) return null;
    return roles.find((r) => r.id === u.rolId) ?? null;
  };
  /** ¿El cliente es una cuenta con rol "Administrador"? Se compara por el
      NOMBRE del rol y no por su id, porque el módulo de Roles permite
      renombrar los roles: si mañana "Administrador" se llama distinto, el
      id fijo ya no significaría nada. */
  const esAdministrador = (c: Cliente) => rolDeCorreo(c.correo)?.nombre === "Administrador";
  /** ¿Es la cuenta con la que se abrió la sesión? */
  const esCuentaPropia = (c: Cliente) =>
    !!sesionCorreo &&
    c.correo.trim().toLowerCase() === sesionCorreo.trim().toLowerCase();
  /** Mensaje de error si el estado de este cliente no se puede tocar. */
  const bloqueoEstado = (c: Cliente): string | null =>
    esAdministrador(c)
      ? "No es posible cambiar el estado del administrador"
      : esCuentaPropia(c)
        ? "No es posible cambiar el estado de tu propia cuenta"
        : null;
  /** Tooltip del control de la lista: el del administrador explica la regla. */
  const tooltipEstado = (c: Cliente) =>
    esAdministrador(c) ? "El administrador no puede ser inactivado" : bloqueoEstado(c);

  const toggleEstado = async (id: string) => {
    if (!canEdit || operando) return;
    const cliente = clientes.find(c => c.id === id);
    const motivo = cliente ? bloqueoEstado(cliente) : null;
    if (motivo) { toast.error(motivo); return; }
    if (!cliente) return;
    setOperando(true);
    try {
      await cambiarEstadoCliente(cliente.numeroDocumento, !cliente.activo);
      await cargarClientes();
      toast.success("Estado del cliente actualizado");
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo cambiar el estado."); }
    finally { setOperando(false); }
  };

  const resetCreate = () => {
    setNewNombre(""); setNewCorreo(""); setNewTelefono(""); setNewTipoDoc("CC"); setNewDocumento("");
    setNewActivo(true); setCreateErrors({});
  };

  // ── P1 — Validación en tiempo real del alta de cliente ─────────────────
  // Mientras se escribe ya se comprueba el formato (con los helpers de
  // `campo.tsx`) Y que el dato no pertenezca ya a otra persona: el duplicado
  // se busca en las tres colecciones (clientes, empleados y usuarios), igual
  // que en el envío, para que el botón quede bloqueado en cuanto el usuario
  // pega un documento o correo ya registrado. Se usan las MISMAS funciones en
  // onChange y en handleCreate, así no puede existir un duplicado que el
  // envío detecte pero el tiempo real no.
  const correoDuplicado = (correo: string): boolean => {
    const em = correo.trim().toLowerCase();
    // Un correo vacío nunca coincide con otro correo vacío.
    if (!em) return false;
    return (
      clientes.some(c => c.id !== editItem?.id && c.correo.trim().toLowerCase() === em) ||
      usuarios.some(u => u.numeroDocumento !== editItem?.numeroDocumento && u.correo.trim().toLowerCase() === em)
    );
  };
  const documentoDuplicado = (tipo: string, numero: string): boolean => {
    const clave = `${tipo}||${numero}`.toLowerCase();
    return (
      clientes.some(c => `${c.tipoDocumento}||${c.numeroDocumento}`.toLowerCase() === clave) ||
      usuarios.some(u => `${u.tipoDocumento}||${u.numeroDocumento}`.toLowerCase() === clave)
    );
  };
  // Devuelve el error del campo, o undefined si está válido (o vacío: el
  // vacío solo se marca en el envío, para no gritar "obligatorio" al abrir
  // el modal).
  const errorCorreoAlta = (correo: string): string | undefined => {
    if (!correo.trim()) return undefined;
    const formato = validarCorreoBasico(correo);
    if (formato) return formato;
    return correoDuplicado(correo) ? "Ya existe un cliente con este correo" : undefined;
  };
  const errorDocumentoAlta = (tipo: string, numero: string): string | undefined => {
    if (!numero.trim()) return undefined;
    const formato = validarDocumento(numero, tipo);
    if (formato) return formato;
    return documentoDuplicado(tipo, numero) ? "Ya existe un cliente con este documento" : undefined;
  };
  // P1: el botón queda bloqueado mientras haya CUALQUIER error en el alta
  // (formato inválido O duplicado de documento/correo).
  const createBloqueado = Object.values(createErrors).some(v => !!v);

  const motivoEdicion = (cliente: Cliente) => !cliente.activo
    ? "Activa el registro primero"
    : cliente.cuentaProtegida ? "Esta cuenta solo puede editarse desde su perfil" : undefined;
  const motivoEliminar = (cliente: Cliente) => motivoEdicion(cliente)
    ?? (esCuentaPropia(cliente) ? "No puedes eliminar tu propia cuenta"
      : cliente.pedidos > 0 ? "El cliente tiene historial de pedidos" : undefined);

  const abrirEdicion = (cliente: Cliente) => {
    if (!canEdit || operando || motivoEdicion(cliente)) return;
    setEditItem(cliente);
    setNewNombre(cliente.nombre);
    setNewCorreo(cliente.correo);
    setNewTelefono(cliente.telefono);
    setNewTipoDoc(cliente.tipoDocumento);
    setNewDocumento(cliente.numeroDocumento);
    setCreateErrors({});
  };
  const guardarCliente = async () => {
    const actual = editItem && clientes.find(c => c.id === editItem.id);
    if (operando || (editItem ? !canEdit || !actual || motivoEdicion(actual) : !canCreate)) return;
    const errs: { nombre?: string; correo?: string; tipoDocumento?: string; numeroDocumento?: string; telefono?: string } = {};
    if (!newNombre.trim()) errs.nombre = "El nombre es obligatorio";
    else { const v = validarNombre(newNombre); if (v) errs.nombre = v; }
    if (!newCorreo.trim() && (!editItem || editItem.correo)) {
      errs.correo = "El correo es obligatorio";
    } else {
      // Reutiliza las mismas funciones del tiempo real: formato + duplicado.
      const v = errorCorreoAlta(newCorreo);
      if (v) errs.correo = v;
    }
    const et = (newTelefono || !editItem || editItem.telefono) ? validarTelefono(newTelefono) : undefined;
    if (et) errs.telefono = et;
    if (!editItem && !newTipoDoc.trim()) {
      errs.tipoDocumento = "Selecciona el tipo de documento";
    }
    const dm = newDocumento.trim();
    if (!editItem && !dm) {
      errs.numeroDocumento = "El número de documento es obligatorio";
    } else if (!editItem) {
      const v = errorDocumentoAlta(newTipoDoc, dm);
      if (v) errs.numeroDocumento = v;
    }
    if (Object.keys(errs).length) { setCreateErrors(errs); return; }

    setOperando(true);
    try {
      const datos = { nombre: normalizarNombre(newNombre), correo: newCorreo.trim(), telefono: newTelefono };
      if (editItem) await editarCliente(editItem.numeroDocumento, { ...datos, correo: datos.correo || null, telefono: datos.telefono || null });
      else await crearCliente({ ...datos, tipoDocumento: newTipoDoc, numeroDocumento: dm, estado: newActivo });
      await cargarClientes();
      cerrarFormulario();
      toast.success(editItem ? "Cliente actualizado" : "Cliente creado");
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : "No se pudo guardar el cliente.";
      if (mensaje.toLowerCase().includes("correo ya está registrado")) setCreateErrors(p => ({ ...p, correo: mensaje }));
      else toast.error(mensaje);
    } finally { setOperando(false); }
  };

  const borrarCliente = async (id: string) => {
    const cliente = clientes.find(c => c.id === id);
    if (!canDelete || operando || !cliente || motivoEliminar(cliente)) return;
    setOperando(true);
    try {
      await eliminarCliente(cliente.numeroDocumento);
      await cargarClientes();
      toast.success("Cliente eliminado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo eliminar el cliente.");
    } finally { setOperando(false); }
  };

  const documentoLegible = (tipo: string, numero: string) =>
    `${tipo ? `${tipo} ` : ""}${/^\d+$/.test(numero) ? Number(numero).toLocaleString("es-CO") : numero}`;
  const Avatar = ({ c, tam }: { c: Cliente; tam: number }) => (
    <div
      className={`${c.avatarColor} text-white font-bold shrink-0 flex items-center justify-center rounded-full`}
      style={{ width: tam, height: tam, fontSize: tam * 0.36 }}
      aria-hidden="true"
    >
      {c.iniciales}
    </div>
  );
  const EstadoCompra = ({ activo }: { activo: boolean }) => (
    <EstadoPill tono={activo ? "verde" : "gris"}>
      {activo ? "Activo · puede comprar" : "Inactivo · no puede comprar"}
    </EstadoPill>
  );

  const [cambioEstado, setCambioEstado] = useState<Cliente | null>(null);
  const cerrarFormulario = () => { setShowCreate(false); setEditItem(null); resetCreate(); };
  const chipEstado = filterEstado === "inactivo" ? "inactivo" : "todos";

  const botonEstado = (c: Cliente) => {
    if (!canEdit) return null;
    return (
      <BotonIcono
        accion={c.activo ? "desactivar" : "activar"}
        deshabilitado={operando || !!bloqueoEstado(c)}
        motivo={tooltipEstado(c) ?? undefined}
        onClick={() => setCambioEstado(c)}
      />
    );
  };

  const dialogoDesactivar = (
    <DialogoConfirmacion
      abierto={!!cambioEstado}
      onCambiarAbierto={a => { if (!a) setCambioEstado(null); }}
      titulo={`¿${cambioEstado?.activo ? "Desactivar" : "Activar"} a ${cambioEstado?.nombre ?? ""}?`}
      queVaAPasar={cambioEstado?.activo ? [
        "Ya no podrá entrar ni comprar por la página",
        "Sus pedidos anteriores no se borran",
        "Lo puedes volver a activar cuando quieras",
      ] : ["Podrá iniciar sesión y volver a comprar."]}
      textoAccion={cambioEstado?.activo ? "Sí, desactivar" : "Sí, activar"}
      tono={cambioEstado?.activo ? "neutro" : "verde"}
      onConfirmar={() => { if (cambioEstado) void toggleEstado(cambioEstado.id); }}
    />
  );

  // ── Detalle de un cliente ──
  if (detailItem) {
    // La lista se recarga al cambiar el estado: se toma la versión más nueva.
    const c = clientes.find(x => x.id === detailItem.id) ?? detailItem;
    return (
      <div className="pn-contenido pn-detalle">
        <BotonRuta>
          <BotonAccion icono={ArrowLeft} onClick={() => setDetailItem(null)}>Volver a la lista</BotonAccion>
        </BotonRuta>
        <div className="flex flex-wrap items-center gap-5 mb-6">
          <Avatar c={c} tam={80} />
          <div className="min-w-0">
            <h1 style={{ font: "600 var(--pn-texto-pagina)/1.15 var(--font-titulo)", letterSpacing: "-0.01em", margin: 0, overflowWrap: "anywhere" }}>{c.nombre}</h1>
            <div className="mt-2"><EstadoCompra activo={c.activo} /></div>
          </div>
        </div>
        <div className="grid gap-5">
          <SeccionFormulario titulo="Sus datos">
            <DatosDetalle datos={[
              { etiqueta: "Documento", valor: documentoLegible(c.tipoDocumento, c.numeroDocumento) },
              { etiqueta: "Correo", valor: c.correo || "—" },
              { etiqueta: "Celular", valor: c.telefono || "—" },
            ]} />
          </SeccionFormulario>
          <SeccionFormulario titulo="Resumen">
            <DatosDetalle datos={[
              { etiqueta: "Pedidos hechos", valor: <span className="tabular-nums" style={{ font: "600 var(--pn-texto-cifra) var(--font-titulo)" }}>{c.pedidos}</span> },
            ]} />
            {puedeVerPedidos && <HistorialPedidos key={c.id} clienteId={c.id} onVerPedido={onVerPedido} />}
          </SeccionFormulario>
        </div>
        {dialogoDesactivar}
      </div>
    );
  }

  // ── Lista ──
  return (
    <div className="pn-contenido">
      <EncabezadoPagina
        titulo="Clientes"
        acciones={canCreate && (
          <BotonAccion variante="principal" icono={UserPlus} onClick={() => setShowCreate(true)}>Agregar un cliente</BotonAccion>
        )}
      />

      <BarraFiltros activos={[search.trim() !== "", filterEstado !== "todos"].filter(Boolean).length} onLimpiar={() => { setSearch(""); setFiltro("todos"); setPage(1); }}>
        <BuscadorGrande
          etiqueta="Buscar un cliente"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Escribe el nombre, la cédula o el correo"
        />
        <FiltrosChips
          valor={chipEstado}
          onChange={v => { setFiltro(v); setPage(1); }}
          opciones={[
            { valor: "todos", etiqueta: "Todos", contador: total },
            { valor: "inactivo", etiqueta: "Inactivos", contador: inact },
          ]}
        />
        <FiltrosChips
          titulo="Ordenar por:"
          valor={sortBy}
          onChange={v => { setSortBy(v); setPage(1); }}
          opciones={[
            { valor: "id", etiqueta: "Los más nuevos" },
            { valor: "nombre", etiqueta: "Nombre" },
            { valor: "pedidos", etiqueta: "Los que más compran" },
          ]}
        />
      </BarraFiltros>

      <HojaListado listado="clientes" className="pn-lista--clientes"
        paginacion={<PaginadorGrande pagina={pageActual} total={filtered.length} onCambiar={setPage} />}
      >
        {cargando ? (
          <EsqueletoTarjetas texto="Cargando los clientes…" />
        ) : errorCarga ? (
          <AvisoBanner
            titulo="No pudimos cargar los clientes"
            boton={<BotonAccion onClick={() => void cargarClientes()}>Intentar de nuevo</BotonAccion>}
          >
            {errorCarga}
          </AvisoBanner>
        ) : paged.length === 0 ? (
          total === 0 ? (
            <VacioEstado icono={Users} titulo="Todavía no hay clientes" accion={canCreate && <BotonAccion variante="principal" icono={UserPlus} onClick={() => setShowCreate(true)}>Agregar un cliente</BotonAccion>}>
              Cuando se registre el primero aparecerá aquí.
            </VacioEstado>
          ) : (
            <SinResultados icono={Users} busqueda={search} sinTexto="No hay clientes con ese filtro" onLimpiar={() => { setSearch(""); setFiltro("todos"); setPage(1); }} />
          )
        ) : (
          paged.map(c => (
            <TarjetaFila
              key={c.id}
              avatar={<Avatar c={c} tam={56} />}
              nombre={c.nombre}
              detalle={
                <>
                  {documentoLegible(c.tipoDocumento, c.numeroDocumento)}{c.telefono ? ` · ${c.telefono}` : ""}
                  <br />{c.correo || "Sin correo"}
                </>
              }
              datos={[{ etiqueta: "Pedidos", valor: <span className="tabular-nums" style={{ font: "600 var(--pn-texto-cifra) var(--font-titulo)" }}>{c.pedidos}</span> }]}
              estado={<EstadoCompra activo={c.activo} />}
              acciones={
                <div className="pn-acciones-icono">
                  <BotonIcono accion="ver" texto="verDatosPedidos" onClick={() => setDetailItem(c)} />
                  {canEdit && <BotonIcono accion="editar" deshabilitado={operando || !!motivoEdicion(c)} motivo={motivoEdicion(c)} onClick={() => abrirEdicion(c)} />}
                  {canDelete && <BotonIcono accion="borrar" deshabilitado={operando || !!motivoEliminar(c)} motivo={motivoEliminar(c)} onClick={() => setDeleteItem(c)} />}
                  {botonEstado(c)}
                </div>
              }
            />
          ))
        )}
      </HojaListado>
      {dialogoDesactivar}
      <DialogoConfirmacion
        abierto={!!deleteItem}
        onCambiarAbierto={abierto => { if (!abierto) setDeleteItem(null); }}
        titulo={`¿Eliminar a ${deleteItem?.nombre ?? ""}?`}
        queVaAPasar={["Se eliminará su ficha y su cuenta si no tienen historial asociado."]}
        textoAccion="Sí, eliminar"
        tono="rojo"
        onConfirmar={() => { if (deleteItem) void borrarCliente(deleteItem.id); }}
      />

      {(showCreate || editItem) && (
        <Dialog.Root open onOpenChange={a => { if (!a && !operando) cerrarFormulario(); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="pn-dialogo-fondo" />
            <Dialog.Content className="pn-modal pn-modal--medio pn-modal--compacto" aria-describedby={undefined}>
              <DevolverFoco />
              <div className="pn-modal__cab">
                <Dialog.Title className="pn-modal__titulo">{editItem ? "Editar cliente" : "Agregar un cliente"}</Dialog.Title>
              </div>
              <SeccionFormulario titulo="Datos del cliente">
                <div className={`pn-grilla pn-grilla--dos pn-campos-identidad${editItem ? " pn-campos-identidad--cinco" : ""}`}>
                  <CampoFormulario etiqueta="Tipo de documento" obligatorio error={createErrors.tipoDocumento}>
                    {(p) => (
                      <select
                        {...p}
                        disabled={!!editItem}
                        value={newTipoDoc}
                        // P1: al cambiar el tipo se revalida el documento en
                        // tiempo real, porque el formato y el duplicado
                        // dependen del tipo (CC 6-10, CE/PP 6-12).
                        onChange={e => { setNewTipoDoc(e.target.value); setCreateErrors(prev => ({ ...prev, tipoDocumento: undefined, numeroDocumento: errorDocumentoAlta(e.target.value, newDocumento) })); }}
                      >
                        {DOC_TIPOS.map(t => <option key={t.code} value={t.code}>{t.label}</option>)}
                      </select>
                    )}
                  </CampoFormulario>
                  <CampoFormulario etiqueta="Número de documento" obligatorio ayuda="Solo números, sin puntos" error={createErrors.numeroDocumento}>
                    {(p) => (
                      <input
                        {...p}
                        type="text"
                        readOnly={!!editItem}
                        inputMode="numeric"
                        value={newDocumento}
                        autoComplete="off"
                        // P1 — tiempo real: solo dígitos y como máximo 10 (CC) o 12.
                        onChange={e => { const v = soloDigitos(e.target.value).slice(0, newTipoDoc === "CC" ? 10 : 12); setNewDocumento(v); setCreateErrors(prev => ({ ...prev, numeroDocumento: errorDocumentoAlta(newTipoDoc, v) })); }}
                        placeholder="12345678"
                      />
                    )}
                  </CampoFormulario>
                  <CampoFormulario etiqueta="Nombre completo" obligatorio ayuda="Solo letras y espacios" error={createErrors.nombre}>
                    {(p) => (
                      <input
                        {...p}
                        type="text"
                        value={newNombre}
                        onChange={e => { const v = filtrarNombre(e.target.value); setNewNombre(v); setCreateErrors(prev => ({ ...prev, nombre: validarNombre(v) ?? undefined })); }}
                        onBlur={() => setNewNombre(normalizarNombre(newNombre))}
                        placeholder="Ej: Laura Martínez"
                        autoFocus
                      />
                    )}
                  </CampoFormulario>
                  <CampoFormulario etiqueta="Correo" obligatorio={!editItem || !!editItem.correo} error={createErrors.correo}>
                    {(p) => (
                      <input
                        {...p}
                        type="email"
                        value={newCorreo}
                        autoComplete="off"
                        onChange={e => { const v = filtrarCorreo(e.target.value); setNewCorreo(v); setCreateErrors(prev => ({ ...prev, correo: undefined })); }}
                        placeholder="correo@gmail.com"
                      />
                    )}
                  </CampoFormulario>
                  <CampoFormulario etiqueta="Celular" obligatorio={!editItem || !!editItem.telefono} ayuda="10 números" error={createErrors.telefono}>
                    {(p) => (
                      <input
                        {...p}
                        type="tel"
                        inputMode="numeric"
                        value={newTelefono}
                        autoComplete="off"
                        onChange={e => {
                          const v = soloDigitos(e.target.value);
                          setNewTelefono(v);
                          setCreateErrors(prev => ({ ...prev, telefono: v ? validarTelefono(v) ?? undefined : undefined }));
                        }}
                        placeholder="3001234567"
                      />
                    )}
                  </CampoFormulario>
                  {!editItem && <div>
                    <p className="pn-etiqueta">¿Puede comprar desde ya?</p>
                    <OpcionesBotones
                      etiqueta="Estado del cliente"
                      valor={newActivo ? "activo" : "inactivo"}
                      onChange={valor => setNewActivo(valor === "activo")}
                      opciones={[{ valor: "activo", etiqueta: "Sí, activo" }, { valor: "inactivo", etiqueta: "No, inactivo" }]}
                    />
                  </div>}
                </div>
              </SeccionFormulario>
              <div className="pn-dialogo__botones pn-pie-fijo" style={{ marginTop: "0.75rem", justifyContent: "flex-start" }}>
                <BotonAccion variante="normal" disabled={operando} onClick={cerrarFormulario}>Cancelar</BotonAccion>
                <BotonAccion
                  variante="principal"
                  // P1: bloqueado mientras haya error de formato o un
                  // documento/correo duplicado.
                  disabled={operando || createBloqueado}
                  onClick={guardarCliente}
                >
                  {operando ? "Guardando…" : editItem ? "Guardar cambios" : "Agregar el cliente"}
                </BotonAccion>
                <LeyendaObligatorio />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}


function HistorialPedidos({ clienteId, onVerPedido }: { clienteId: string; onVerPedido?: (venta: Venta) => void }) {
  const { formatoFecha, formatoMoneda } = useIdioma();
  const [pedidos, setPedidos] = useState<Venta[] | null>(null);
  const [error, setError] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    void obtenerVentasPanel(controller.signal).then((ventas) => {
      if (controller.signal.aborted) return;
      setPedidos(ventas.filter((venta) => venta.clienteId === clienteId));
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [clienteId]);

  if (error) return <p role="alert">No se pudo cargar el historial de pedidos.</p>;
  if (!pedidos) return <p role="status">Cargando historial de pedidos…</p>;
  if (!pedidos.length) return <p className="pn-campo__ayuda">Este cliente no tiene pedidos registrados.</p>;

  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA;
  return (
    <div className="pn-historial-cliente mt-3 grid gap-2">
      <ul className="grid gap-1" aria-label="Historial de pedidos" data-paginador-inicio>
        {pedidos.slice(inicio, inicio + REGISTROS_POR_PAGINA).map((venta) => (
          <li key={venta.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border py-2">
            <strong>#{venta.id}</strong>
            <time dateTime={venta.fecha}>{formatoFecha(venta.fecha)}</time>
            <EstadoPill tono={venta.estado === "Completado" ? "verde" : venta.estado === "Anulado" ? "gris" : venta.estado === "Devolucion" ? "morado" : "ambar"}>
              {venta.estado === "Devolucion" ? "Devuelta" : venta.estado}
            </EstadoPill>
            <span className="tabular-nums">{formatoMoneda(venta.total)}</span>
            {onVerPedido && <BotonIcono accion="ver" onClick={() => onVerPedido(venta)} />}
          </li>
        ))}
      </ul>
      <PaginadorGrande pagina={pagina} total={pedidos.length} onCambiar={setPagina} />
    </div>
  );
}
