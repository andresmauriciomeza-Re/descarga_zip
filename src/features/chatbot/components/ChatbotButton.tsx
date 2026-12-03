
import { MessageCircle, X } from "lucide-react";

interface ChatbotButtonProps {
  isOpen: boolean;
  onClick: () => void;
}

export default function ChatbotButton({
  isOpen,
  onClick,
}: ChatbotButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isOpen ? "Cerrar asistente" : "Abrir asistente"}
      aria-expanded={isOpen}
      aria-controls={isOpen ? "sivpro-chatbot" : undefined}
      className="
        sivpro-chatbot-toggle
        fixed bottom-[calc(.75rem+env(safe-area-inset-bottom))] right-3 z-50
        sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] sm:right-6
        flex items-center justify-center gap-3
        rounded-full bg-[var(--rojo)] px-6 py-4
        text-white shadow-lg
        transition-all hover:opacity-90
        focus-visible:outline-none
        focus-visible:ring-2 focus-visible:ring-ring
        focus-visible:ring-offset-2
      "
    >
      {isOpen ? <X size={24} aria-hidden="true" /> : <MessageCircle size={24} aria-hidden="true" />}

      <span className="text-base font-semibold">
        {isOpen ? "Cerrar" : "Asistente"}
      </span>
    </button>
  );
}
