import api from "./api";
import type {
  ActivacionDatos,
  ActivacionResponse,
  LoginResponse,
  MensajeResponse,
  RegistroRequest,
  RegistroResponse,
  UsuarioApi,
} from "@/types/api";

const TOKEN_KEY = "sivpro.token.v1";

export function obtenerToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    // Almacenamiento bloqueado: se comporta como si no hubiera token.
    return null;
  }
}

export function guardarToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Sin cuota o almacenamiento deshabilitado: la sesión vive en memoria.
  }
}

export function borrarToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Almacenamiento bloqueado: no hay nada que borrar.
  }
}

/** Autentica contra el backend y deja el token guardado en localStorage. */
export async function login(
  correo: string,
  contrasena: string,
): Promise<{ token: string; usuario: UsuarioApi }> {
  const { data } = await api.post<LoginResponse>("/auth/login", {
    correo,
    contrasena,
  });
  if (!data?.token || !data?.usuario) {
    throw new Error("Respuesta de autenticación inválida. Intenta de nuevo.");
  }
  guardarToken(data.token);
  return { token: data.token, usuario: data.usuario };
}

/** Perfil completo del usuario autenticado (GET /auth/me): trae nombre,
 *  correo, teléfono, tipo y número de documento. Nunca la contraseña. */
export async function obtenerPerfil(): Promise<UsuarioApi> {
  const { data } = await api.get<UsuarioApi>("/auth/me");
  return data;
}

/** Guarda SOLO correo y teléfono en el backend (PUT /auth/perfil). */
export async function actualizarPerfil(datos: {
  correo: string;
  telefono: string;
}): Promise<UsuarioApi> {
  const { data } = await api.put<UsuarioApi>("/auth/perfil", datos);
  return data;
}

/** Elimina la cuenta en el backend (DELETE /usuarios/:id). El backend decide:
 *  sin registros asociados la borra de verdad; con ventas o contrataciones
 *  la desactiva en su lugar. `id` es el número de documento (el id real de
 *  la cuenta en tb_usuarios). */
export async function eliminarUsuario(
  id: string,
): Promise<{ accion: "eliminado" | "desactivado"; mensaje: string }> {
  const { data } = await api.delete<{
    accion: "eliminado" | "desactivado";
    mensaje: string;
  }>(`/usuarios/${encodeURIComponent(id)}`);
  return data;
}

export async function cambiarEstadoUsuario(
  id: string,
  estado: boolean,
): Promise<{ mensaje: string }> {
  const { data } = await api.patch<{ mensaje: string }>(
    `/usuarios/${encodeURIComponent(id)}/estado`,
    { estado },
  );
  return data;
}

export interface UsuarioListadoApi {
  id_usuario: string | number;
  tipo_documento: string | null;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  estado: boolean;
  id_rol: string | number | null;
  rol: string;
  rol_estado: boolean | null;
  esCliente: boolean;
  esEmpleado: boolean;
  rolesExtra: string[];
  esSuperAdmin: boolean;
}

export interface ClienteListadoApi {
  id_cliente: string | number;
  id_usuario: string | number;
  cliente_estado: boolean;
  tipo_documento: string | null;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  usuario_estado: boolean;
  id_rol: string | number;
  rol: string;
  rol_estado: boolean;
  cuenta_protegida?: boolean;
  /** Pedidos del cliente (tb_venta sin estado 'Anulado'); los cuenta el backend. */
  pedidos?: number | string | null;
}

export async function listarUsuarios(): Promise<UsuarioListadoApi[]> {
  const { data } = await api.get<UsuarioListadoApi[]>("/usuarios");
  return data;
}

export interface PermisoRolApi {
  id_permiso: number;
  modulo: string;
  nombre: string;
  descripcion: string | null;
  privilegios: { id_privilegio: number; nombre: string; descripcion: string | null }[];
}

export interface RolApi {
  id: string | number;
  nombre: string;
  descripcion: string;
  activo: boolean;
  usuariosAsignados: number;
  accesos: Record<string, string[]>;
}

export interface RolPayloadApi {
  nombre: string;
  descripcion: string;
  activo: boolean;
  accesos: Record<string, string[]>;
}

export async function listarPermisosRoles(): Promise<PermisoRolApi[]> {
  const { data } = await api.get<PermisoRolApi[]>("/permisos");
  return data;
}

export async function listarRoles(): Promise<RolApi[]> {
  const { data } = await api.get<RolApi[]>("/roles");
  return data;
}

export async function crearRol(datos: RolPayloadApi): Promise<RolApi> {
  const { data } = await api.post<RolApi>("/roles", datos);
  return data;
}

export async function editarRol(id: string, datos: RolPayloadApi): Promise<RolApi> {
  const { data } = await api.put<RolApi>(`/roles/${encodeURIComponent(id)}`, datos);
  return data;
}

export async function cambiarEstadoRol(id: string, estado: boolean): Promise<RolApi> {
  const { data } = await api.patch<RolApi>(`/roles/${encodeURIComponent(id)}/estado`, { estado });
  return data;
}

export async function eliminarRol(id: string): Promise<{ mensaje: string }> {
  const { data } = await api.delete<{ mensaje: string }>(`/roles/${encodeURIComponent(id)}`);
  return data;
}

export async function listarClientes(): Promise<ClienteListadoApi[]> {
  const { data } = await api.get<ClienteListadoApi[]>("/clientes");
  return data;
}

export async function crearCliente(datos: {
  tipoDocumento: string; numeroDocumento: string; nombre: string;
  correo: string; telefono: string; estado: boolean;
}): Promise<void> {
  await api.post('/clientes', datos);
}

export async function editarCliente(id: string, datos: {
  nombre: string; correo: string | null; telefono: string | null;
}): Promise<void> {
  await api.put(`/clientes/${encodeURIComponent(id)}`, datos);
}

export async function cambiarEstadoCliente(id: string, estado: boolean): Promise<void> {
  await api.patch(`/clientes/${encodeURIComponent(id)}/estado`, { estado });
}

export async function eliminarCliente(id: string): Promise<void> {
  await api.delete(`/clientes/${encodeURIComponent(id)}`);
}

export interface ClientePorDocumentoApi {
  documento: string | number;
  tipoDocumento: string;
  nombre: string;
  telefono: string | null;
  estado: boolean;
}

export interface ClientePorNombreApi {
  documento: string | number;
  tipoDocumento: string;
  nombre: string;
  estado: boolean;
}

export async function buscarClientePorDocumento(
  documento: string,
  _tipoDocumento?: string,
): Promise<ClientePorDocumentoApi> {
  const { data } = await api.get<ClientePorDocumentoApi>(
    `/clientes/documento/${encodeURIComponent(documento)}`,
  );
  return data;
}

export async function buscarClientesPorNombre(nombre: string): Promise<ClientePorNombreApi[]> {
  const { data } = await api.get<ClientePorNombreApi[]>("/clientes/buscar", {
    params: { q: nombre },
  });
  return data;
}

/** Pide un código de recuperación. El backend responde 200 exista o no el
 *  correo (para no revelar cuentas); 429 si llegan demasiadas solicitudes.
 *  No guarda token: la recuperación ocurre con el código, no con sesión. */
export async function solicitarCodigoRecuperacion(
  correo: string,
): Promise<MensajeResponse> {
  const { data } = await api.post<MensajeResponse>(
    "/auth/recuperar/solicitar",
    { correo },
  );
  return data;
}

/** Confirma que el código de 6 dígitos corresponde a ese correo y sigue vivo. */
export async function verificarCodigoRecuperacion(
  correo: string,
  codigo: string,
): Promise<{ valido: boolean }> {
  const { data } = await api.post<{ valido: boolean }>(
    "/auth/recuperar/verificar",
    { correo, codigo },
  );
  return data;
}

/** Aplica la contraseña nueva con el código ya verificado. */
export async function restablecerContrasena(
  correo: string,
  codigo: string,
  contrasena: string,
): Promise<MensajeResponse> {
  const { data } = await api.post<MensajeResponse>(
    "/auth/recuperar/restablecer",
    { correo, codigo, contrasena },
  );
  return data;
}

/** Crea la cuenta contra POST /auth/register. El endpoint no devuelve token,
 *  así que aquí no se guarda nada en localStorage ni se toca la sesión. */
export async function registrarCliente(
  datos: RegistroRequest,
): Promise<RegistroResponse> {
  const { data } = await api.post<RegistroResponse>("/auth/register", datos);
  return data;
}

// ── Activación de cuenta de empleado (rutas públicas, sin sesión) ─────────

/** Valida el enlace ?activar=<token> del correo de invitación y devuelve solo
 *  el nombre y el correo ENMASCARADO para el saludo del modal. Si el enlace
 *  venció o ya fue usado, el backend responde 400 con el mensaje que se pinta. */
export async function obtenerActivacion(
  token: string,
): Promise<ActivacionDatos> {
  const { data } = await api.get<ActivacionDatos>(
    `/auth/activacion/${encodeURIComponent(token)}`,
  );
  return data;
}

/** Guarda la contraseña creada por el empleado, invalida el enlace y devuelve
 *  el correo real para precargar el inicio de sesión. */
export async function activarCuenta(
  token: string,
  contrasena: string,
): Promise<ActivacionResponse> {
  const { data } = await api.post<ActivacionResponse>("/auth/activacion", {
    token,
    contrasena,
  });
  return data;
}
