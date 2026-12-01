
import { useEffect, useRef } from "react";

import ChatbotButton from "./ChatbotButton";
import ChatbotHeader from "./ChatbotHeader";
import ChatbotMessages from "./ChatbotMessages";
import ChatbotInput from "./ChatbotInput";
import SuggestedQuestions from "./SuggestedQuestions";

import { CHATBOT_MAX_QUESTION_LENGTH } from "../services/chatbotApi";
import useChatbot from "../hooks/useChatbot";

interface ChatbotProps {
  isAuthorized: boolean;
  sessionKey: string | null;
  maxQuestionLength?: number;
}

interface ChatbotPanelProps {
  maxQuestionLength?: number;
}

function ChatbotPanel({
  maxQuestionLength,
}: ChatbotPanelProps) {
  const {
    isOpen,
    question,
    messages,
    isLoading,
    setQuestion,
    openChatbot,
    closeChatbot,
    sendQuestion,
  } = useChatbot(maxQuestionLength);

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

  const hasUserMessages = messages.some(
    (message) => message.role === "user"
  );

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
            w-[420px] max-w-[calc(100vw-1.5rem)] grid-rows-[auto_minmax(0,1fr)_auto]
            overflow-hidden rounded-2xl border bg-background shadow-2xl outline-none
          "
        >
          <ChatbotHeader onClose={closeChatbot} />

          <ChatbotMessages
            messages={messages}
            isLoading={isLoading}
          >
            {!hasUserMessages && (
              <SuggestedQuestions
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
  maxQuestionLength = CHATBOT_MAX_QUESTION_LENGTH,
}: ChatbotProps) {
  if (!isAuthorized || !sessionKey) {
    return null;
  }

  return (
    <ChatbotPanel
      key={sessionKey}
      maxQuestionLength={Math.min(maxQuestionLength, CHATBOT_MAX_QUESTION_LENGTH)}
    />
  );
}
