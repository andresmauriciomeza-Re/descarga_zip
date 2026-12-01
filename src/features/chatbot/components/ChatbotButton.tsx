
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
      aria-controls="sivpro-chatbot"
      className="
        sivpro-chatbot-toggle
        fixed bottom-6 right-6 z-50
        flex items-center justify-center gap-3
        rounded-full bg-primary px-6 py-4
        text-primary-foreground shadow-lg
        transition-all hover:opacity-90
        focus-visible:outline-none
        focus-visible:ring-2 focus-visible:ring-ring
        focus-visible:ring-offset-2
      "
    >
      {isOpen ? <X size={24} /> : <MessageCircle size={24} />}

      <span className="text-base font-semibold">
        {isOpen ? "Cerrar" : "Asistente"}
      </span>
    </button>
  );
}
