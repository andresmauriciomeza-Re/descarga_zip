
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bot, UserRound, LoaderCircle, AlertCircle, LockKeyhole } from "lucide-react";
import type { AccesosMap } from "@/features/roles/utils/roles";
import type { Screen } from "@/shared/utils/screen";
import type { ChatMessage } from "../hooks/useChatbot";
import { AdministrativeResponse } from "./ChatbotAdministrativeResponse";
import ChatbotFollowUp from "./ChatbotFollowUp";
import ChatbotResponseText from "./ChatbotResponseText";
import { OrderDraft, OrderProposalCard, OrderResult } from "./ChatbotOrder";

interface ChatbotMessagesProps {
  messages: ChatMessage[];
  isLoading: boolean;
  children?: ReactNode;
  operation: string;
  followUp?: (question: string) => void;
  access: AccesosMap;
  accessKey: string;
  sessionToken?: string;
  downloadDisabled: boolean;
  navigateTo?: (screen: Screen) => void;
  renderOrder: {
    activeOrder?: string;
    proposalStatus: Record<string, string>;
    expiredProposal?: string;
    enabled: boolean;
    chooseAlternative: (messageId: string, index: number) => void;
    cancelProposal: (proposalId: string) => void;
    confirm: (proposalId: string) => void;
    modify: () => void;
  };
}

export default function ChatbotMessages({
  messages,
  isLoading,
  children,
  operation,
  followUp,
  access,
  accessKey,
  sessionToken,
  downloadDisabled,
  navigateTo,
  renderOrder,
}: ChatbotMessagesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldScroll = useRef(true);
  const [hasNewMessages, setHasNewMessages] = useState(false);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const hasDialogue = messages.some((message) => message.role === "user");
    if (!hasDialogue && !isLoading) {
      container.scrollTop = 0;
      shouldScroll.current = true;
      setHasNewMessages(false);
    } else if (shouldScroll.current) {
      container.scrollTop = container.scrollHeight;
    } else {
      setHasNewMessages(true);
    }
  }, [messages, isLoading]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Conversación con el asistente"
      tabIndex={0}
      onScroll={() => {
        const container = containerRef.current;

        if (container) {
          shouldScroll.current =
            container.scrollHeight -
              container.scrollTop -
              container.clientHeight < 100;
          if (shouldScroll.current) setHasNewMessages(false);
        }
      }}
      className="
        min-h-0 min-w-0 space-y-3
        overflow-y-auto overflow-x-hidden overscroll-contain
        bg-muted/20 p-3 sm:p-4
        focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring
      "
    >
      <div role="log" aria-label="Mensajes" className="space-y-4">
        {messages.map((message, index) => {
          const isUser = message.role === "user";
          const order = message.order;
          const proposal = order?.estado === "validada" ? order : undefined;
          const active = message.id === renderOrder.activeOrder;
          const hasCard = !!(message.result || message.receipt || order);
          const currentAccess = message.resultAccess === accessKey;

          return (
            <div
              key={message.id}
              className={`flex items-start gap-2 ${
                isUser ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`
                  ${hasCard ? "hidden sm:flex" : "flex"} h-8 w-8 shrink-0
                  items-center justify-center rounded-full
                  ${
                    isUser
                      ? "bg-[var(--rojo)] text-white"
                      : "border bg-background text-primary"
                  }
                `}
              >
                {isUser ? (
                  <UserRound size={18} aria-hidden="true" />
                ) : (
                  <Bot size={20} aria-hidden="true" />
                )}
              </div>

              <div className={hasCard ? "min-w-0 flex-1" : "min-w-0 max-w-[82%]"}>
                <p
                  className={message.kind === "welcome"
                    ? "sr-only"
                    : `mb-1 text-xs font-medium text-muted-foreground ${isUser ? "text-right" : ""}`}
                >
                  {isUser ? "Tú" : "Asistente"}
                </p>

                <div
                  className={`
                    wrap-anywhere
                    rounded-2xl px-3 py-2 sm:px-4 sm:py-3
                    text-[15px] leading-relaxed
                    ${
                      isUser
                        ? "rounded-tr-sm bg-[var(--rojo)] text-white"
                        : "rounded-tl-sm border border-border bg-background text-foreground"
                    }
                    ${
                      message.kind === "error" || message.kind === "report-error"
                        ? "border-destructive/40 bg-destructive/5"
                        : ""
                    }
                  `}
                >
                  {(message.kind === "error" || message.kind === "report-error") && (
                    <div className="mb-2 flex items-center gap-2 text-destructive">
                      <AlertCircle size={18} aria-hidden="true" />
                      <span className="font-medium">
                        {message.kind === "report-error" ? "Error de generación" : "Aviso"}
                      </span>
                    </div>
                  )}

                  {message.kind === "clarification" && !order && (
                    <p className="mb-1 text-xs font-semibold text-primary">Aclaración</p>
                  )}
                  {message.kind === "permission" && (
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <LockKeyhole aria-hidden="true" className="size-4 shrink-0" /> Permisos insuficientes
                    </p>
                  )}
                  {message.kind === "refused" && !message.result?.restriccion && (
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">Solicitud rechazada</p>
                  )}
                  {message.kind === "uncertain" && (
                    <p className="mb-1 text-xs font-semibold text-primary">Registro por comprobar</p>
                  )}
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : proposal ? (
                    <OrderProposalCard proposal={proposal} enabled={active && renderOrder.enabled}
                      status={renderOrder.proposalStatus[proposal.proposalId] ??
                        (renderOrder.expiredProposal === proposal.proposalId ? "Expirada" : "Vigente")}
                      modify={renderOrder.modify}
                      cancel={() => renderOrder.cancelProposal(proposal.proposalId)}
                      confirm={() => renderOrder.confirm(proposal.proposalId)} />
                  ) : message.receipt ? (
                    <OrderResult receipt={message.receipt} />
                  ) : (
                    <>
                      {message.result ? (
                        <AdministrativeResponse result={message.result} text={message.content} rowCount={message.rowCount}
                          access={access} currentAccess={currentAccess} navigateTo={navigateTo}
                          sessionToken={sessionToken} downloadDisabled={downloadDisabled} />
                      ) : <ChatbotResponseText text={message.content} rowCount={message.rowCount} />}
                      {order?.estado === "borrador" && (
                        <OrderDraft draft={order} enabled={active && renderOrder.enabled}
                          choose={(index) => renderOrder.chooseAlternative(message.id, index)} />
                      )}
                    </>
                  )}
                </div>

                {index === messages.length - 1 && followUp && message.result && currentAccess && (
                  <ChatbotFollowUp items={message.result.sugerencias} disabled={isLoading} onSelect={followUp} />
                )}
                {message.kind !== "welcome" && (
                  <p className={`mt-1 text-xs text-muted-foreground ${isUser ? "text-right" : ""}`}>
                    {message.time}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hasNewMessages && (
        <div className="sticky bottom-0 z-10 flex justify-end">
          <button type="button" className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-primary shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              const container = containerRef.current;
              if (!container) return;
              container.scrollTop = container.scrollHeight;
              container.focus({ preventScroll: true });
              setHasNewMessages(false);
            }}>
            Ir al último mensaje
          </button>
        </div>
      )}

      {children}

      {isLoading && (
        <div className="flex items-center gap-3">
          <div className="rounded-full border bg-background p-2 text-primary">
            <Bot size={20} aria-hidden="true" />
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
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />

            {operation}
          </div>
        </div>
      )}
    </div>
  );
}
