import { ArrowUpRight, BookOpen } from "lucide-react";
import type { AccesosMap } from "@/features/roles/utils/roles";
import type { Screen } from "@/shared/utils/screen";
import type { ChatbotGuideData } from "../services/chatbotSupportContract";
import { guideDestination, labelChatbotPermission } from "../services/chatbotNavigation";

export default function ChatbotGuide({ guide, access, navigateTo }: {
  guide: ChatbotGuideData;
  access: AccesosMap;
  navigateTo?: (screen: Screen) => void;
}) {
  const { modulo, menu, pasos, permisos, accion } = guide;
  const destination = guideDestination(guide, access);
  const details = [
    { label: "Permisos requeridos", values: permisos.map(labelChatbotPermission) },
    { label: "Campos obligatorios", values: guide.camposObligatorios },
    { label: "Estados", values: guide.estados },
    { label: "Relaciones", values: guide.relaciones },
  ].filter(({ values }) => values?.length);
  return (
    <section aria-label={"Guía de " + modulo} className="min-w-0 space-y-2 rounded-lg border border-border p-2.5 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <BookOpen aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>{guide.tipo === "procedimiento" ? "Guía de uso" : "Guía de navegación"} · {modulo}</span>
      </h3>
      <p className="text-xs text-muted-foreground">{menu.join(" → ")}</p>
      <ol className="list-decimal space-y-1 ps-5">
        {pasos.map((paso, index) => <li key={index}>{paso}</li>)}
      </ol>
      {details.length > 0 && (
        <dl className="space-y-1 text-xs">
          {details.map(({ label, values }) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd>{values?.join(" · ")}</dd>
            </div>
          ))}
        </dl>
      )}
      {accion && destination && navigateTo && (
        <button type="button" onClick={() => {
          const current = guideDestination(guide, access);
          if (current) navigateTo(current);
        }}
          className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-left font-medium text-primary hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          {accion.etiqueta} <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </button>
      )}
    </section>
  );
}
