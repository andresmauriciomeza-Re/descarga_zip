
import {
  ShoppingCart,
  ChartNoAxesColumn,
  Package,
  ClipboardList,
  Factory,
  Undo2,
} from "lucide-react";

export type SuggestedModule =
  | "ventas"
  | "compras"
  | "insumos"
  | "pedidos"
  | "produccion"
  | "devoluciones";

interface SuggestedQuestionsProps {
  onSelect: (question: string) => void;
  disabled: boolean;
  allowedModules: SuggestedModule[];
}

const questions = [
  {
    id: 1,
    module: "ventas",
    icon: ChartNoAxesColumn,
    title: "Ventas de hoy",
    question: "¿Cuánto vendimos hoy?",
  },
  {
    id: 2,
    module: "compras",
    icon: ShoppingCart,
    title: "Compras del mes",
    question: "¿Cuánto gastamos en compras este mes?",
  },
  {
    id: 3,
    module: "insumos",
    icon: Package,
    title: "Consultar insumos",
    question: "¿Qué insumos tienen pocas existencias?",
  },
  {
    id: 4,
    module: "pedidos",
    icon: ClipboardList,
    title: "Pedidos pendientes",
    question: "¿Cuántos pedidos están pendientes?",
  },
  {
    id: 5,
    module: "produccion",
    icon: Factory,
    title: "Producción",
    question: "¿Cuántas órdenes de producción tenemos hoy?",
  },
  {
    id: 6,
    module: "devoluciones",
    icon: Undo2,
    title: "Devoluciones",
    question: "¿Cuántas devoluciones se registraron este mes?",
  },
] as const;

export default function SuggestedQuestions({
  onSelect,
  disabled,
  allowedModules,
}: SuggestedQuestionsProps) {
  const availableQuestions = questions.filter((question) =>
    allowedModules.includes(question.module)
  );

  if (availableQuestions.length === 0) {
    return null;
  }

  return (
    <section className="shrink-0 border-t bg-background px-4 py-3">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        ¿Qué deseas consultar?
      </h3>

      <div className="grid grid-cols-2 gap-2">
        {availableQuestions.map((question) => {
          const Icon = question.icon;

          return (
            <button
              key={question.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(question.question)}
              className="
                flex min-h-12 items-center gap-2
                rounded-xl border bg-background p-3
                text-left text-sm font-medium
                text-foreground transition-colors
                hover:border-primary hover:bg-primary/5
                disabled:cursor-not-allowed
                disabled:opacity-50
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-ring
              "
            >
              <Icon
                size={19}
                className="shrink-0 text-primary"
                aria-hidden="true"
              />

              <span>{question.title}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
