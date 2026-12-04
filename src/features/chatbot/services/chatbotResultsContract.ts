import { isRecord } from "./chatbotOrderContract";
import { readGuide, readReport, readRestriction } from "./chatbotSupportContract";

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const number = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const decimal = (value: unknown): value is number | string => number(value) ||
  (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value) && Number.isFinite(Number(value)));
const date = (value: unknown): value is string => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const currency = (value: unknown): value is "COP" | undefined => value === undefined || value === "COP";
const nullable = <T,>(value: unknown, check: (value: unknown) => value is T): value is T | null =>
  value === null || check(value);

function readArray<T>(value: unknown, parse: (item: unknown) => T | undefined, limit = Infinity): T[] | undefined {
  if (!Array.isArray(value) || value.length > limit) return;
  const items = value.map(parse);
  if (items.every((item): item is T => item !== undefined)) return items;
}

function period(value: unknown) {
  if (isRecord(value) && nullable(value.desde, date) && nullable(value.hasta, date)) {
    return { desde: value.desde, hasta: value.hasta };
  }
}
export type ResultPeriod = NonNullable<ReturnType<typeof period>>;

function indicator(value: unknown) {
  if (!isRecord(value)) return;
  const { id, etiqueta, valor, unidad, moneda, definicion } = value;
  const dates = period(value.periodo);
  if (text(id) && text(etiqueta) && decimal(valor) && text(unidad) && currency(moneda) &&
      text(definicion) && (value.periodo === undefined || dates)) {
    return { id, etiqueta, valor, unidad, moneda, definicion, periodo: dates };
  }
}

function column(value: unknown) {
  if (!isRecord(value)) return;
  const { id, etiqueta, tipo, moneda } = value;
  if (text(id) && text(etiqueta) && currency(moneda) &&
      (tipo === "texto" || tipo === "numero" || tipo === "decimal" || tipo === "booleano")) {
    return { id, etiqueta, tipo, moneda };
  }
}

type Cell = string | number | boolean | null;
function cell(value: unknown, tipo: string): value is Cell {
  if (value === null) return true;
  if (typeof value === "string" && value.length > 300) return false;
  if (tipo === "decimal") return decimal(value);
  if (tipo === "numero") return number(value);
  if (tipo === "booleano") return typeof value === "boolean";
  return typeof value === "string" || number(value) || typeof value === "boolean";
}

function table(value: unknown) {
  if (!isRecord(value)) return;
  const { limite } = value;
  const columnas = readArray(value.columnas, column, 16);
  if (!columnas?.length || new Set(columnas.map(({ id }) => id)).size !== columnas.length ||
      !number(limite) || !Number.isInteger(limite) || limite < 1 || limite > 20) return;
  const filas = readArray(value.filas, (row): Cell[] | undefined => {
    if (Array.isArray(row) && row.length === columnas.length &&
        row.every((entry, index) => cell(entry, columnas[index].tipo))) return row;
  }, limite);
  if (filas) return { columnas, filas, limite };
}
export type ResultTable = NonNullable<ReturnType<typeof table>>;

function comparison(value: unknown) {
  if (!isRecord(value)) return;
  const { unidad, moneda, mismaDuracion, estado, diferencia, variacionPorcentual } = value;
  const periodos = readArray(value.periodos, period, 2);
  const valores = readArray(value.valores, (item) => nullable(item, decimal) ? item : undefined, 2);
  if (periodos?.length === 2 && valores?.length === 2 && text(unidad) && currency(moneda) &&
      typeof mismaDuracion === "boolean" && (estado === "disponible" || estado === "sin_datos") &&
      nullable(diferencia, decimal) && nullable(variacionPorcentual, number)) {
    return { periodos, valores, unidad, moneda, mismaDuracion, estado, diferencia, variacionPorcentual };
  }
}

function series(value: unknown) {
  if (!isRecord(value)) return;
  const { id, granularidad, moneda } = value;
  const dates = period(value.periodo);
  const puntos = readArray(value.puntos, (item) => {
    if (isRecord(item) && date(item.fecha) && number(item.cantidad) && decimal(item.total)) {
      return { fecha: item.fecha, cantidad: item.cantidad, total: item.total };
    }
  }, 31);
  if (text(id) && granularidad === "dia" && moneda === "COP" && dates && puntos) {
    return { id, moneda: "COP" as const, periodo: dates, puntos };
  }
}

function suggestion(value: unknown) {
  if (isRecord(value) && text(value.etiqueta) && text(value.pregunta) && value.pregunta.trim().length <= 500) {
    return { etiqueta: value.etiqueta.trim(), pregunta: value.pregunta.trim() };
  }
}

export function readAdministrativeResult(value: unknown, type: string) {
  if (!isRecord(value)) return;
  const restriccion = readRestriction(value.restriccion);
  const isResult = type === "success" || type === "clarification" || type === "empty";
  if (!isResult && !restriccion) return;
  const candidates = type === "clarification" && value.estado === undefined
    ? readArray(value.alternativas, (name) => text(name) && name.length <= 300 ? name : undefined, 5)
    : undefined;
  const suggestions = isResult ? readArray(value.sugerencias, suggestion, 3) : undefined;
  const seen = new Set<string>();
  const result = {
    tabla: isResult ? table(value.tabla) : undefined,
    indicadores: isResult ? readArray(value.indicadores, indicator) : undefined,
    comparacion: isResult ? comparison(value.comparacion) : undefined,
    serie: isResult ? series(value.serie) : undefined,
    reporte: type === "success" || type === "empty" ? readReport(value.reporte) : undefined,
    guia: isResult ? readGuide(value.guia) : undefined,
    restriccion,
    sugerencias: [...(suggestions ?? []), ...(candidates ?? []).map((name) => ({
      etiqueta: name, pregunta: '"' + name + '"',
    }))].filter(({ pregunta }) => {
      const key = pregunta.toLocaleLowerCase("es-CO");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
  if (result.tabla || result.indicadores?.length || result.comparacion || result.serie ||
      result.reporte || result.guia || result.restriccion || result.sugerencias.length) {
    return result;
  }
}

export type AdministrativeResult = NonNullable<ReturnType<typeof readAdministrativeResult>>;
