
import { SendHorizontal, LoaderCircle } from "lucide-react";

interface ChatbotInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  maxLength?: number;
}

export default function ChatbotInput({
  value,
  onChange,
  onSend,
  isLoading,
  maxLength,
}: ChatbotInputProps) {
  const isInvalid =
    !value.trim() ||
    (maxLength !== undefined && value.length > maxLength);

  return (
    <footer className="shrink-0 border-t bg-background p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();

          if (!isInvalid && !isLoading) {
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
            disabled={isLoading}
            maxLength={maxLength}
            rows={2}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();

                if (!isInvalid && !isLoading) {
                  onSend();
                }
              }
            }}
            className="
              min-h-[56px] min-w-0 flex-1 resize-none
              rounded-xl border border-input
              bg-background px-4 py-3
              text-base text-foreground
              placeholder:text-muted-foreground
              focus:outline-none focus:ring-2
              focus:ring-ring
              disabled:opacity-60
            "
          />

          <button
            type="submit"
            disabled={isLoading || isInvalid}
            aria-label="Enviar pregunta"
            className="
              flex h-14 w-14 shrink-0
              items-center justify-center rounded-xl
              bg-primary text-primary-foreground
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
                className="animate-spin"
              />
            ) : (
              <SendHorizontal size={23} />
            )}
          </button>
        </div>

        <div className="mt-2 flex justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Enter para enviar · Shift + Enter para otra línea
          </p>

          {maxLength !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground">
              {value.length}/{maxLength}
            </span>
          )}
        </div>
      </form>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        Asistente virtual SIVPRO · Consultas administrativas
      </p>
    </footer>
  );
}
