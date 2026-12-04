import { ShieldAlert } from "lucide-react";
import type { ChatbotRestrictionData } from "../services/chatbotSupportContract";
import { labelChatbotPermission } from "../services/chatbotNavigation";

export default function ChatbotRestriction({ restriction, showAlternatives }: {
  restriction: ChatbotRestrictionData;
  showAlternatives: boolean;
}) {
  const { modulo, operacion, condiciones, alternativas, permisos, autorizadoOperacion, transiciones } = restriction;
  return (
    <section aria-label={"Restricción en " + modulo} className="min-w-0 space-y-2 rounded-lg border border-border bg-muted/30 p-2.5 text-sm">
      <h3 className="flex items-center gap-2 font-semibold">
        <ShieldAlert aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>Restricción empresarial · {modulo}</span>
      </h3>
      <p>Operación · {operacion}</p>
      <dl className="space-y-2">
        {condiciones.map(({ id, condicion, explicacion }) => (
          <div key={id} className="border-s-2 border-border ps-2">
            <dt className="font-semibold">{condicion}</dt>
            <dd>{explicacion}</dd>
          </div>
        ))}
      </dl>
      {!autorizadoOperacion && permisos.length > 0 && (
        <p className="text-xs text-muted-foreground">Permisos requeridos · {permisos.map(labelChatbotPermission).join(", ")}</p>
      )}
      {showAlternatives && !!alternativas?.length && (
        <div>
          <h4 className="font-semibold">Alternativas autorizadas</h4>
          <ul className="list-disc space-y-1 ps-5">
            {[...new Set(alternativas)].map((alternativa) => <li key={alternativa}>{alternativa}</li>)}
          </ul>
        </div>
      )}
      {!!transiciones?.length && (
        <div>
          <h4 className="font-semibold">Transiciones</h4>
          <ul className="list-disc space-y-1 ps-5">
            {transiciones.map((transicion, index) => <li key={index}>{transicion}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
