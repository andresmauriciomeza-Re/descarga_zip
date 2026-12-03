
import { SendHorizontal, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

interface ChatbotInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  maxLength?: number;
  recovery?: ReactNode;
}

export default function ChatbotInput({
  value,
  onChange,
  onSend,
  isLoading,
  maxLength,
  recovery,
}: ChatbotInputProps) {
  const blocked = !!recovery;
  const isInvalid =
    !value.trim() ||
    (maxLength !== undefined && value.length > maxLength);

  return (
    <footer className="shrink-0 space-y-2 border-t border-border bg-background p-3 [@media(max-height:520px)]:p-2">
      {recovery}
      <form
        onSubmit={(event) => {
          event.preventDefault();

          if (!isInvalid && !isLoading && !blocked) {
            onSend();
          }
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            aria-label="Escribe tu pregunta"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Escribe tu pregunta..."
            readOnly={isLoading || blocked}
            aria-describedby="chatbot-input-instructions"
            maxLength={maxLength}
            rows={1}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();

                if (!isInvalid && !isLoading && !blocked) {
                  onSend();
                }
              }
            }}
            className="
              min-h-12 max-h-24 min-w-0 flex-1 resize-none overflow-y-auto [field-sizing:content]
              rounded-xl border border-input
              bg-muted/30 px-3 py-3
              text-base text-foreground
              placeholder:text-muted-foreground
              focus:outline-none focus:ring-2
              focus:ring-ring
              read-only:opacity-60
            "
          />

          <button
            type="submit"
            disabled={isLoading || blocked || isInvalid}
            aria-label="Enviar pregunta"
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center rounded-xl
              bg-[var(--rojo)] text-white
              transition-opacity hover:opacity-90
              disabled:cursor-not-allowed
              disabled:opacity-40
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-ring
            "
          >
            {isLoading ? (
              <LoaderCircle
                size={23}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <SendHorizontal size={23} aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-2 flex justify-between gap-2">
          <p id="chatbot-input-instructions" className="text-xs text-muted-foreground">
            {blocked ? "Recupera el pedido para continuar." : "Enter para enviar · Shift + Enter para otra línea"}
          </p>

          {maxLength !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {value.length}/{maxLength}
            </span>
          )}
        </div>
      </form>
    </footer>
  );
}
