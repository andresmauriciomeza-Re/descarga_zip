import type { AdministrativeResult } from "../services/chatbotResultsContract";

export default function ChatbotFollowUp({ items, disabled, onSelect }: {
  items: AdministrativeResult["sugerencias"];
  disabled: boolean;
  onSelect: (question: string) => void;
}) {
  if (!items.length) return null;
  return (
    <div aria-label="Sugerencias de seguimiento" role="group" className="mt-2 flex flex-wrap gap-1.5">
      {items.map(({ etiqueta, pregunta }) => (
        <button key={pregunta} type="button" disabled={disabled} onClick={() => onSelect(pregunta)}
          className="min-h-9 max-w-full wrap-anywhere rounded-lg border bg-background px-2 py-1 text-left text-xs font-medium text-primary hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
          {etiqueta}
        </button>
      ))}
    </div>
  );
}
