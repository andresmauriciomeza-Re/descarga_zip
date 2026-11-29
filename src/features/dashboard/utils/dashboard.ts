export interface MesDisponible {
  clave: string;
  etiqueta: string;
}

export const SERIF = "var(--font-titulo)";

/** Solo usa instantes que declaran su zona para evitar edades inferidas. */
export function minutosTranscurridos(timestamp: string | undefined, ahora: number): number | null {
  const texto = timestamp?.trim();
  if (!texto || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}.*(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(texto)) return null;
  const instante = Date.parse(texto.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  return Number.isFinite(instante) && instante <= ahora ? Math.floor((ahora - instante) / 60_000) : null;
}

// ── Build week structure dynamically (datos reales) ──────────────────
export interface DayEntry {
  day: number;
  label: string;
  unidades: number;
  porciones: number;
  revenue: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface WeekEntry {
  idx: number;
  label: string;
  range: string;
  days: DayEntry[];
  totalVentas: number;
  totalUnidades: number;
  totalPorciones: number;
  totalRevenue: number;
  /** true = todos los días de la semana ya pasaron (solo entonces se muestra %). */
  terminada: boolean;
}

// ── Bar color helper ─────────────────────────────────────────────────
export function barFill(d: DayEntry) {
  if (d.isFuture) return "var(--border)";
  if (d.isToday)  return "#ef5350";
  return "#991B1B";
}
