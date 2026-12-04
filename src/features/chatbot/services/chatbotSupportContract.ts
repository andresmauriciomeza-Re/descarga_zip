import { isRecord, isUuid } from "./chatbotOrderContract";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const MAX_REPORT_BYTES = 512 * 1024;

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function strings(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every(text) ? value : undefined;
}

function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === (value.includes(".") ? value : value.slice(0, -1) + ".000Z");
}

export function isReportDownload(id: unknown, path: unknown): path is string {
  return isUuid(id) && path === "/api/chatbot/reportes/" + id;
}

export function readReport(value: unknown) {
  if (!isRecord(value)) return;
  const { id, nombre, mime, estado, descarga, generadoEn, expiraEn, origen, truncado, limite, registros, tamanoBytes } = value;
  if (!isUuid(id) || !isReportDownload(id, descarga) || !text(nombre) ||
      !/^[A-Za-z0-9][A-Za-z0-9._-]{0,175}\.xlsx$/.test(nombre) ||
      mime !== XLSX_MIME || estado !== "listo" || !timestamp(generadoEn) || !timestamp(expiraEn) ||
      Date.parse(expiraEn) <= Date.parse(generadoEn) ||
      (origen !== "resultado_anterior" && origen !== "consulta_actualizada")) return;
  return { id, nombre, mime: XLSX_MIME, estado, descarga, generadoEn, expiraEn, origen,
    truncado: truncado === true,
    limite: integer(limite, 1) ? limite : undefined,
    registros: integer(registros, 0) ? registros : undefined,
    tamanoBytes: integer(tamanoBytes, 1, MAX_REPORT_BYTES) ? tamanoBytes : undefined,
  };
}
export type ChatbotReport = NonNullable<ReturnType<typeof readReport>>;

export type ChatbotPermission = readonly [module: string, name: string, privilege: string];

function permissions(value: unknown): ChatbotPermission[] | undefined {
  if (!Array.isArray(value)) return;
  const result: ChatbotPermission[] = [];
  for (const entry of value) {
    if (!Array.isArray(entry) || (entry.length !== 2 && entry.length !== 3)) return;
    const [module, name, privilege = "Ver"] = entry;
    if (!text(module) || !text(name) || !text(privilege) || module.includes("::") || name.includes("::")) return;
    result.push([module, name, privilege]);
  }
  return result;
}

function navigation(value: unknown) {
  if (isRecord(value) && value.tipo === "navegar" && text(value.ruta) && text(value.etiqueta)) {
    return { ruta: value.ruta, etiqueta: value.etiqueta };
  }
}

export function readGuide(value: unknown) {
  if (!isRecord(value)) return;
  const { version, modulo, tipo } = value;
  const menu = strings(value.menu);
  const pasos = strings(value.pasos);
  const permisos = permissions(value.permisos);
  if (version !== 1 || !text(modulo) || (tipo !== "navegacion" && tipo !== "procedimiento") ||
      !menu?.length || !pasos?.length || !permisos) return;
  return { modulo, tipo, menu, pasos, permisos, accion: navigation(value.accion),
    camposObligatorios: strings(value.camposObligatorios),
    estados: strings(value.estados),
    relaciones: strings(value.relaciones),
  };
}
export type ChatbotGuideData = NonNullable<ReturnType<typeof readGuide>>;

function restrictionCondition(value: unknown) {
  if (!isRecord(value)) return;
  const { id, condicion, explicacion } = value;
  if (text(id) && text(condicion) && text(explicacion)) return { id, condicion, explicacion };
}

export function readRestriction(value: unknown) {
  if (!isRecord(value)) return;
  const { version, modulo, operacion, autorizadoOperacion } = value;
  const permisos = permissions(value.permisos);
  if (version !== 1 || !text(modulo) || !text(operacion) || typeof autorizadoOperacion !== "boolean" ||
      !permisos || !Array.isArray(value.condiciones)) return;
  const condiciones = value.condiciones.map(restrictionCondition);
  if (!condiciones.length || !condiciones.every((condition) => condition !== undefined)) return;
  return { modulo, operacion, autorizadoOperacion, permisos, condiciones,
    alternativas: strings(value.alternativas),
    transiciones: strings(value.transiciones),
  };
}
export type ChatbotRestrictionData = NonNullable<ReturnType<typeof readRestriction>>;
