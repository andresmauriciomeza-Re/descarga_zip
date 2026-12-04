
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { KEY, type AccesosMap } from "@/features/roles/utils/roles";
import { obtenerToken } from "@/shared/services/authService";
import type { Screen } from "@/shared/utils/screen";

import ChatbotButton from "./ChatbotButton";
import ChatbotHeader from "./ChatbotHeader";
import ChatbotMessages from "./ChatbotMessages";
import ChatbotInput from "./ChatbotInput";
import { orderButton } from "./ChatbotOrder";
import SuggestedQuestions from "./SuggestedQuestions";

import { CHATBOT_MAX_QUESTION_LENGTH } from "../services/chatbotApi";
import useChatbot from "../hooks/useChatbot";

interface ChatbotProps {
  isAuthorized: boolean;
  sessionKey: string | null;
  access: AccesosMap;
  closeRef?: Ref<() => void>;
  maxQuestionLength?: number;
  navigateTo?: (screen: Screen) => void;
}

type ChatbotPanelProps = Omit<ChatbotProps, "sessionKey">;

function ChatbotPanel({
  isAuthorized,
  maxQuestionLength,
  access,
  closeRef,
  navigateTo,
}: ChatbotPanelProps) {
  const accessKey = JSON.stringify(Object.keys(access).sort().map((key) => [key, [...access[key]].sort()]));
  const permissions = access[KEY("Ventas", "Ventas")];
  const canOrder = isAuthorized && permissions?.includes("Ver") === true && permissions.includes("Crear");
  const {
    isOpen,
    question,
    messages,
    sessionToken,
    isLoading,
    setQuestion,
    openChatbot,
    closeChatbot,
    sendQuestion,
    operation,
    activeOrder,
    proposalStatus,
    expiredProposal,
    pending,
    canRetry,
    chooseAlternative,
    cancelProposal,
    resolveConfirmation,
  } = useChatbot(canOrder, accessKey, maxQuestionLength);

  useLayoutEffect(() => {
    if (!isAuthorized) closeChatbot();
  }, [isAuthorized, closeChatbot]);

  useImperativeHandle(closeRef, () => closeChatbot, [closeChatbot]);

  const panelRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (isOpen) {
      panelRef.current?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      launcherRef.current
        ?.querySelector("button")
        ?.focus({ preventScroll: true });
    }

    wasOpen.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) {
        event.preventDefault();
        closeChatbot();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, closeChatbot]);

  useEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!isOpen || !panel || !viewport) return;

    const adjustToViewport = () => {
      // En móvil el teclado puede reducir solo el área visible, no 100dvh.
      const keyboardIsVisible = viewport.scale === 1 && window.innerHeight - viewport.height > 100;
      panel.toggleAttribute("data-keyboard", keyboardIsVisible);
      if (keyboardIsVisible) {
        const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        panel.style.setProperty("--chatbot-visible-bottom", bottom + "px");
        panel.style.setProperty("--chatbot-visible-height", viewport.height + "px");
      }
    };

    adjustToViewport();
    viewport.addEventListener("resize", adjustToViewport);
    viewport.addEventListener("scroll", adjustToViewport);
    return () => {
      viewport.removeEventListener("resize", adjustToViewport);
      viewport.removeEventListener("scroll", adjustToViewport);
    };
  }, [isOpen]);

  const hasUserMessages = messages.some(
    (message) => message.role === "user"
  );

  if (!isAuthorized) return null;

  return (
    <>
      {isOpen && (
        <section
          ref={panelRef}
          id="sivpro-chatbot"
          role="dialog"
          aria-labelledby="chatbot-title"
          aria-modal="false"
          tabIndex={-1}
          className="
            fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-3 z-50
            sm:bottom-[calc(6rem+env(safe-area-inset-bottom))] sm:right-6
            grid h-[650px] max-h-[calc(100dvh-5.75rem-env(safe-area-inset-bottom))]
            sm:max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))]
            data-[keyboard]:bottom-[calc(var(--chatbot-visible-bottom)+.75rem)]
            data-[keyboard]:max-h-[calc(var(--chatbot-visible-height)-1.5rem)]
            w-[420px] max-w-[calc(100vw-1.5rem)] grid-rows-[auto_minmax(0,1fr)_auto]
            overflow-hidden rounded-2xl border border-border bg-background shadow-xl outline-none
            focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-ring!
          "
        >
          <ChatbotHeader onClose={closeChatbot} />

          <ChatbotMessages
            messages={messages}
            access={access}
            accessKey={accessKey}
            sessionToken={sessionToken}
            downloadDisabled={!!pending}
            navigateTo={navigateTo && ((screen) => {
              if (sessionToken && sessionToken === obtenerToken()) navigateTo(screen);
            })}
            isLoading={isLoading}
            followUp={pending ? undefined : (text) => {
              panelRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
              void sendQuestion(text);
            }}
            operation={operation}
            renderOrder={{ activeOrder, proposalStatus, expiredProposal, enabled: canOrder && !isLoading && !pending,
              chooseAlternative, cancelProposal, confirm: (id) => {
                panelRef.current?.focus({ preventScroll: true });
                void resolveConfirmation("confirm", id);
              },
              modify: () => panelRef.current?.querySelector("textarea")?.focus({ preventScroll: true }),
            }}
          >
            {!hasUserMessages && !pending && (
              <SuggestedQuestions
                access={access}
                onSelect={(text) => {
                  panelRef.current?.focus({ preventScroll: true });
                  void sendQuestion(text);
                }}
              />
            )}
          </ChatbotMessages>

          <ChatbotInput
            value={question}
            onChange={setQuestion}
            onSend={() => {
              void sendQuestion();
            }}
            isLoading={isLoading}
            recovery={pending && (
              <section aria-label="Resultado de la confirmación" className="space-y-2">
                <p className="text-sm" role="status">
                  {canOrder ? "El resultado del registro está pendiente de verificar."
                    : "Necesitas permiso para crear pedidos y comprobar el resultado."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={orderButton} disabled={isLoading || !canOrder}
                    onClick={() => {
                      panelRef.current?.focus({ preventScroll: true });
                      void resolveConfirmation("recover");
                    }}>Comprobar resultado</button>
                  {canRetry && (
                    <button type="button" className={orderButton} disabled={isLoading}
                      onClick={() => {
                        panelRef.current?.focus({ preventScroll: true });
                        void resolveConfirmation("confirm", pending.proposalId);
                      }}>Reintentar confirmación</button>
                  )}
                </div>
              </section>
            )}
            maxLength={maxQuestionLength}
          />
        </section>
      )}

      <div ref={launcherRef}>
        <ChatbotButton
          isOpen={isOpen}
          onClick={isOpen ? closeChatbot : openChatbot}
        />
      </div>
    </>
  );
}

export default function Chatbot({
  isAuthorized,
  sessionKey,
  access,
  closeRef,
  navigateTo,
  maxQuestionLength = CHATBOT_MAX_QUESTION_LENGTH,
}: ChatbotProps) {
  if (!sessionKey) {
    return null;
  }

  return (
    <ChatbotPanel
      key={sessionKey}
      isAuthorized={isAuthorized}
      access={access}
      closeRef={closeRef}
      navigateTo={navigateTo}
      maxQuestionLength={Math.min(maxQuestionLength, CHATBOT_MAX_QUESTION_LENGTH)}
    />
  );
}
