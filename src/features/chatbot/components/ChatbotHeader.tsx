
import { Bot, X } from "lucide-react";

interface ChatbotHeaderProps {
  onClose: () => void;
}

export default function ChatbotHeader({
  onClose,
}: ChatbotHeaderProps) {
  return (
    <header
      className="
        flex shrink-0 items-center justify-between
        gap-3 border-b bg-primary px-4 py-2 sm:py-4
        [@media(max-height:520px)]:py-1
        text-primary-foreground
      "
    >
      <div className="flex items-center gap-3">
        <div className="rounded-full bg-white/15 p-2 sm:p-3">
          <Bot size={26} aria-hidden="true" />
        </div>

        <div>
          <h2
            id="chatbot-title"
            className="text-lg font-semibold"
          >
            Asistente SIVPRO
          </h2>

          <p className="text-sm opacity-90">
            Tu asistente administrativo
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar conversación"
        className="
          rounded-lg p-3 transition-colors
          hover:bg-white/20
          focus-visible:outline-none
          focus-visible:ring-2 focus-visible:ring-white
        "
      >
        <X size={22} aria-hidden="true" />
      </button>
    </header>
  );
}
