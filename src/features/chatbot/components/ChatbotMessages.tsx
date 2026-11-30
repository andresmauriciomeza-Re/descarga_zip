
import { useEffect, useRef } from "react";
import { Bot, UserRound, LoaderCircle, AlertCircle } from "lucide-react";
import type { ChatMessage } from "../hooks/useChatbot";

interface ChatbotMessagesProps {
  messages: ChatMessage[];
  isLoading: boolean;
}

export default function ChatbotMessages({
  messages,
  isLoading,
}: ChatbotMessagesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldScroll = useRef(true);

  useEffect(() => {
    const container = containerRef.current;

    if (container && shouldScroll.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isLoading]);

  return (
    <div
      ref={containerRef}
      role="log"
      aria-label="Conversación con el asistente"
      aria-live="polite"
      aria-relevant="additions text"
      onScroll={() => {
        const container = containerRef.current;

        if (container) {
          shouldScroll.current =
            container.scrollHeight -
              container.scrollTop -
              container.clientHeight < 100;
        }
      }}
      className="
        min-h-0 flex-1 space-y-5
        overflow-y-auto overflow-x-hidden
        bg-muted/20 p-4
      "
    >
      {messages.map((message) => {
        const isUser = message.role === "user";

        return (
          <div
            key={message.id}
            className={`flex items-start gap-2 ${
              isUser ? "flex-row-reverse" : ""
            }`}
          >
            <div
              className={`
                flex h-9 w-9 shrink-0
                items-center justify-center rounded-full
                ${
                  isUser
                    ? "bg-primary text-primary-foreground"
                    : "border bg-background text-primary"
                }
              `}
            >
              {isUser ? (
                <UserRound size={18} />
              ) : (
                <Bot size={20} />
              )}
            </div>

            <div className="min-w-0 max-w-[82%]">
              <p
                className={`mb-1 text-xs font-medium text-muted-foreground ${
                  isUser ? "text-right" : ""
                }`}
              >
                {isUser ? "Tú" : "Asistente"}
              </p>

              <div
                className={`
                  whitespace-pre-wrap break-words
                  rounded-2xl px-4 py-3
                  text-[15px] leading-relaxed
                  ${
                    isUser
                      ? "rounded-tr-sm bg-primary text-primary-foreground"
                      : "rounded-tl-sm border bg-background text-foreground"
                  }
                  ${
                    message.kind === "error"
                      ? "border-destructive/40"
                      : ""
                  }
                `}
              >
                {message.kind === "error" && (
                  <div className="mb-2 flex items-center gap-2 text-destructive">
                    <AlertCircle size={18} />
                    <span className="font-medium">
                      Aviso
                    </span>
                  </div>
                )}

                {message.content}
              </div>

              <p
                className={`mt-1 text-xs text-muted-foreground ${
                  isUser ? "text-right" : ""
                }`}
              >
                {message.time}
              </p>
            </div>
          </div>
        );
      })}

      {isLoading && (
        <div className="flex items-center gap-3">
          <div className="rounded-full border bg-background p-2 text-primary">
            <Bot size={20} />
          </div>

          <div
            role="status"
            className="
              flex items-center gap-2 rounded-xl
              border bg-background px-4 py-3
              text-sm text-muted-foreground
            "
          >
            <LoaderCircle
              size={18}
              className="animate-spin"
            />

            Consultando información...
          </div>
        </div>
      )}
    </div>
  );
}
