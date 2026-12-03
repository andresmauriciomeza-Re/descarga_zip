import { useId } from "react";
import type { ResultTable } from "../services/chatbotResultsContract";
import { formatAmount, formatDate, PickupTime } from "./chatbotFormat";

type Column = ResultTable["columnas"][number];
type Cell = ResultTable["filas"][number][number];
const pickupPattern = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
const wallDatePattern = /^(\d{4}-\d{2}-\d{2})(?:T((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d))?$/;

function formatCell(column: Column, value: Cell) {
  if (value === null) return "Sin dato";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "number" || column.tipo === "decimal") {
    return formatAmount(value, column.moneda);
  }
  if (column.id === "horaRecogida" && pickupPattern.test(value)) {
    return <PickupTime value={value} />;
  }
  if (column.id === "fecha") {
    const parts = value.match(wallDatePattern);
    if (parts && Number.isFinite(Date.parse(parts[1])) && new Date(parts[1]).toISOString().slice(0, 10) === parts[1]) {
      return <time dateTime={value}>{formatDate(parts[1])}{parts[2] && " · " + parts[2]}</time>;
    }
  }
  return value;
}

export default function ChatbotResultsTable({ table }: { table: ResultTable }) {
  const tableId = useId();
  const { columnas, filas, limite } = table;
  const compact = columnas.length <= 3;
  return (
    <div className="@container">
      <table role="table" aria-label="Resultados" className="block w-full table-fixed text-left data-[compact]:@min-[16rem]:table"
        data-compact={compact || undefined}>
        <caption className={"mb-1 block caption-top text-left text-xs text-muted-foreground" +
          (compact ? " @min-[16rem]:table-caption" : "")}>
          {filas.length === 0 ? "Sin registros" : filas.length === limite
            ? "Se muestran " + filas.length + " registros (límite de la consulta)"
            : filas.length + (filas.length === 1 ? " registro" : " registros")}
        </caption>
        <thead role="rowgroup" className={compact ? "sr-only @min-[16rem]:not-sr-only @min-[16rem]:table-header-group" : "sr-only"}>
          <tr role="row" className="border-b border-border bg-muted/40">
            {columnas.map(({ id, etiqueta }) => (
              <th key={id} id={tableId + id} scope="col" role="columnheader" className="px-2 py-1.5 font-medium">{etiqueta}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className={compact ? "grid gap-2 @min-[16rem]:table-row-group" : "grid gap-2"}>
          {filas.map((row, index) => (
            <tr key={index} role="row" className={
              "grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-x-3 gap-y-1.5 rounded-md border border-border p-2 odd:bg-muted/20" +
              (compact ? " @min-[16rem]:table-row @min-[16rem]:border-0 @min-[16rem]:border-b" : "")
            }>
              {row.map((value, cellIndex) => {
                const column = columnas[cellIndex];
                return (
                  <td key={column.id} role="cell" headers={tableId + column.id}
                    className={compact ? "align-top @min-[16rem]:px-2 @min-[16rem]:py-1.5" : "align-top"}>
                    <span aria-hidden="true" className={compact ? "block font-medium @min-[16rem]:hidden" : "block font-medium"}>
                      {column.etiqueta}
                    </span>
                    {formatCell(column, value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
