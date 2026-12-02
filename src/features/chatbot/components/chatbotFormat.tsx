import type { ResultPeriod } from "../services/chatbotResultsContract";

export const numbers = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 8 });
const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" });
const dates = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "UTC" });

export const formatDate = (value: string) => dates.format(new Date(value));

export function formatAmount(value: string | number | null, moneda?: "COP", unidad?: string) {
  if (value === null) return "Sin dato";
  // Intl conserva la precisión de los decimales que PostgreSQL envía como texto.
  const decimal = value as number;
  if (moneda) return pesos.format(decimal);
  return [numbers.format(decimal), unidad].filter(Boolean).join(" ");
}

export function formatPeriod({ desde, hasta }: ResultPeriod) {
  if (desde && hasta) return desde === hasta ? formatDate(desde) : formatDate(desde) + " a " + formatDate(hasta);
  if (desde) return "Desde " + formatDate(desde);
  if (hasta) return "Hasta " + formatDate(hasta);
  return "Periodo sin límites";
}

export function PickupTime({ value }: { value: string }) {
  return <time dateTime={value}>{value.endsWith(":00") ? value.slice(0, 5) : value}</time>;
}
