import { memo, useRef, useState } from "react";
import type { AdministrativeResult, ResultTable } from "../services/chatbotResultsContract";
import type { AccesosMap } from "@/features/roles/utils/roles";
import type { Screen } from "@/shared/utils/screen";
import { labelChatbotPermission } from "../services/chatbotNavigation";
import ChatbotGuide from "./ChatbotGuide";
import ChatbotReport from "./ChatbotReport";
import ChatbotRestriction from "./ChatbotRestriction";
import ChatbotResponseText from "./ChatbotResponseText";
import ChatbotResultsTable from "./ChatbotResultsTable";
import { formatAmount, formatDate, formatPeriod, numbers } from "./chatbotFormat";

type IndicatorsData = NonNullable<AdministrativeResult["indicadores"]>;
type ComparisonData = NonNullable<AdministrativeResult["comparacion"]>;
type SeriesData = NonNullable<AdministrativeResult["serie"]>;

function Indicators({ items, summary }: { items: IndicatorsData; summary: string }) {
  const definition = items.every((item) => item.definicion === items[0].definicion)
    ? items[0].definicion : undefined;
  return (
    <section aria-label="Indicadores">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2">
        {items.map((item, index) => (
          <div key={item.id + index} className="rounded-lg bg-muted/50 p-2">
            <dt className="font-medium">{item.etiqueta}</dt>
            <dd className="text-base font-semibold tabular-nums">{formatAmount(item.valor, item.moneda, item.unidad)}</dd>
            {item.periodo && <dd className="text-muted-foreground">{formatPeriod(item.periodo)}</dd>}
            {!definition && <dd className="text-muted-foreground">{item.definicion}</dd>}
          </div>
        ))}
      </dl>
      {definition && definition !== summary && <p className="mt-1 text-muted-foreground">{definition}</p>}
    </section>
  );
}

function variationLabel(value: ComparisonData) {
  if (!value.mismaDuracion) return "No disponible porque los periodos tienen distinta duración.";
  if (value.variacionPorcentual !== null) return numbers.format(value.variacionPorcentual) + " %";
  if (value.valores[1] !== null && Number(value.valores[1]) === 0) return "No disponible porque el segundo periodo tiene valor cero.";
  return "No disponible con los datos recibidos.";
}

function Comparison({ value }: { value: ComparisonData }) {
  return (
    <section aria-label="Comparación" className="rounded-lg border border-border bg-muted/20 p-2.5">
      <h3 className="mb-1 font-semibold">Comparación</h3>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2">
        {value.periodos.map((item, index) => (
          <div key={index}>
            <dt className="text-muted-foreground">
              {index === 0 ? "Primer periodo" : "Segundo periodo"} · {formatPeriod(item)}
            </dt>
            <dd className="font-medium tabular-nums">{formatAmount(value.valores[index], value.moneda, value.unidad)}</dd>
          </div>
        ))}
      </dl>
      {value.estado === "disponible" && (
        <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-2 border-t pt-2">
          <div><dt>Diferencia</dt><dd className="font-medium">{formatAmount(value.diferencia, value.moneda, value.unidad)}</dd></div>
          <div><dt>Variación</dt><dd>{variationLabel(value)}</dd></div>
        </dl>
      )}
      {value.estado === "sin_datos" && (
        <p className="mt-1 text-muted-foreground">
          No hay datos suficientes para comparar.
          {!value.mismaDuracion && " Los periodos tienen distinta duración."}
        </p>
      )}
    </section>
  );
}

function Series({ value }: { value: SeriesData }) {
  const max = Math.max(0, ...value.puntos.map(({ total }) => Math.abs(Number(total))));
  return (
    <section aria-label="Serie de ventas" className="rounded-lg border border-border bg-muted/20 p-2.5">
      <h3 className="font-semibold">Ventas por día</h3>
      <p className="text-muted-foreground">{formatPeriod(value.periodo)}</p>
      {value.puntos.length === 0 ? <p>Sin ventas para mostrar.</p> : (
        <ul className="mt-2 space-y-2">
          {value.puntos.map(({ fecha, total, cantidad }) => (
            <li key={fecha}>
              <p className="flex flex-wrap justify-between gap-x-2">
                <span><time dateTime={fecha}>{formatDate(fecha)}</time> · {numbers.format(cantidad)} {cantidad === 1 ? "venta" : "ventas"}</span>
                <strong className="tabular-nums">{formatAmount(total, value.moneda)}</strong>
              </p>
              <span aria-hidden="true" className="block h-1.5 rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ width: (max ? Math.abs(Number(total)) / max * 100 : 0) + "%" }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function isSeriesPreview(table: ResultTable, series: SeriesData) {
  return table.columnas.length === 3 &&
    table.columnas.every(({ id }) => id === "fecha" || id === "cantidad" || id === "total") &&
    table.filas.length === Math.min(series.puntos.length, table.limite) &&
    table.filas.every((row, index) => table.columnas.every(({ id }, column) =>
      row[column] === series.puntos[index][id as keyof SeriesData["puntos"][number]]));
}

function splitRowText(text: string, rowCount: number | undefined) {
  const paragraphs = text.trim().split(/\r?\n(?:[ \t]*\r?\n)+/);
  const rows = paragraphs[paragraphs.length - 1].split(/\r?\n/);
  if (paragraphs.length < 2 || rowCount !== rows.length) return { summary: text };
  return { summary: paragraphs.slice(0, -1).join("\n\n"), rows };
}

function removeRepeatedText(text: string, { guia, restriccion, reporte }: AdministrativeResult) {
  if (reporte) {
    text = text.replace(" Archivo: " + reporte.nombre + ".", "");
    if (reporte.registros !== undefined) {
      text = text.replace(" Filas de detalle: " + reporte.registros + ".", "");
      if (reporte.truncado && reporte.limite !== undefined) {
        const truncation = " Se exportaron " + reporte.registros + " filas de detalle y se alcanzó el límite de " + reporte.limite + ".";
        text = text.replace(truncation, "");
      }
    }
  }
  if (!guia && !restriccion) return text;
  const repeated = new Set<string>();
  if (guia) {
    guia.pasos.forEach((step, index) => repeated.add((index + 1) + ". " + step));
    repeated.add("Permisos requeridos · " + guia.permisos.map(labelChatbotPermission).join(", "));
    if (guia.camposObligatorios?.length) repeated.add("Datos obligatorios · " + guia.camposObligatorios.join(", "));
    if (guia.estados?.length) repeated.add("Estados · " + guia.estados.join(", "));
  }
  restriccion?.condiciones.forEach(({ explicacion }) => repeated.add(explicacion));
  restriccion?.alternativas?.forEach((alternative) => repeated.add(alternative));
  return text.split(/\r?\n/).filter((line) => !repeated.has(line.trim())).join("\n").trim();
}

export const AdministrativeResponse = memo(function AdministrativeResponse({
  result, text, rowCount, access, currentAccess, navigateTo, sessionToken, downloadDisabled,
}: {
  result: AdministrativeResult;
  text: string;
  rowCount?: number;
  access: AccesosMap;
  currentAccess: boolean;
  navigateTo?: (screen: Screen) => void;
  sessionToken?: string;
  downloadDisabled: boolean;
}) {
  const visible = useRef<HTMLDivElement>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const { indicadores, comparacion, serie, tabla, reporte, guia, restriccion } = result;
  const { summary, rows } = splitRowText(text, tabla || serie ? rowCount ?? tabla?.filas.length : undefined);
  const seriesPreview = tabla && serie && isSeriesPreview(tabla, serie);
  const summaryTable = tabla && comparacion && indicadores?.length &&
    tabla.columnas.every(({ id }) => ["periodo", "cantidad", "total", "promedio"].includes(id));
  const hasData = !!(indicadores?.length || comparacion || serie || tabla);
  const summaryText = removeRepeatedText(summary, result);

  async function copy() {
    if (!visible.current) return;
    try {
      await navigator.clipboard.writeText(visible.current.innerText.trim());
      setCopyStatus("Respuesta copiada.");
    } catch {
      setCopyStatus("No se pudo copiar la respuesta.");
    }
  }

  return (
    <>
      <div ref={visible} className="space-y-2">
        {summaryText && <ChatbotResponseText text={summaryText} rowCount={rows ? undefined : rowCount} />}
        {reporte && <ChatbotReport key={reporte.id} report={reporte} sessionToken={sessionToken} disabled={downloadDisabled} />}
        {guia && <ChatbotGuide guide={guia} access={access} navigateTo={navigateTo} />}
        {restriccion && <ChatbotRestriction restriction={restriccion} showAlternatives={currentAccess} />}
        {hasData && (
          <section aria-label="Consulta administrativa" className="space-y-2 border-t pt-2 text-xs leading-relaxed">
            {!!indicadores?.length && <Indicators items={indicadores} summary={summary} />}
            {comparacion && <Comparison value={comparacion} />}
            {serie && <Series value={serie} />}
            {tabla && !seriesPreview && (summaryTable ? (
              <details>
                <summary className="cursor-pointer rounded font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ver tabla por periodo</summary>
                <ChatbotResultsTable table={tabla} />
              </details>
            ) : <ChatbotResultsTable table={tabla} />)}
            {rows && (
              <details>
                <summary className="cursor-pointer rounded font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Ver detalle del asistente</summary>
                <ul className="mt-1 list-disc space-y-1 ps-4">
                  {rows.map((row, index) => <li key={index}>{row}</li>)}
                </ul>
              </details>
            )}
          </section>
        )}
      </div>
      {hasData && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={() => void copy()}
            className="rounded px-1 py-1 font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            Copiar respuesta
          </button>
          <span role="status">{copyStatus}</span>
        </div>
      )}
    </>
  );
});
