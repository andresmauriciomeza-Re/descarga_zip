import { ChartNoAxesColumn, ClipboardList } from "lucide-react";

interface SuggestedQuestionsProps {
  onSelect: (question: string) => void;
}

const questions = [
  {
    icon: ChartNoAxesColumn,
    title: "Ventas de hoy",
    question: "¿Cuánto vendimos hoy?",
  },
  {
    icon: ClipboardList,
    title: "Pedidos pendientes",
    question: "¿Cuántos pedidos tenemos pendientes?",
  },
] as const;

export default function SuggestedQuestions({ onSelect }: SuggestedQuestionsProps) {
  return (
    <section className="border-t pt-3" aria-labelledby="chatbot-suggestions">
      <h3 id="chatbot-suggestions" className="mb-3 text-sm font-semibold text-foreground">
        ¿Qué deseas consultar?
      </h3>

      <div className="grid grid-cols-2 gap-2">
        {questions.map(({ icon: Icon, title, question }) => (
          <button
            key={question}
            type="button"
            onClick={() => onSelect(question)}
            className="
              flex min-h-12 items-center gap-2
              rounded-xl border bg-background p-2 sm:p-3
              text-left text-sm font-medium
              text-foreground transition-colors
              hover:border-primary hover:bg-primary/5
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-ring
            "
          >
            <Icon size={19} className="shrink-0 text-primary" aria-hidden="true" />
            <span>{title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
