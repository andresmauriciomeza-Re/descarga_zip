
import { useEffect, useRef } from "react";

import ChatbotButton from "./ChatbotButton";
import ChatbotHeader from "./ChatbotHeader";
import ChatbotMessages from "./ChatbotMessages";
import ChatbotInput from "./ChatbotInput";
import SuggestedQuestions from "./SuggestedQuestions";

import type { SuggestedModule } from "./SuggestedQuestions";
import useChatbot from "../hooks/useChatbot";

interface ChatbotProps {
  isAuthorized: boolean;
  sessionKey: string | null;
  allowedModules?: SuggestedModule[];
  maxQuestionLength?: number;
}

interface ChatbotPanelProps {
  allowedModules: SuggestedModule[];
  maxQuestionLength?: number;
}

function ChatbotPanel({
  allowedModules,
  maxQuestionLength,
}: ChatbotPanelProps) {
  const {
    isOpen,
    question,
    messages,
    isLoading,
    setQuestion,
    closeChatbot,
    toggleChatbot,
    sendQuestion,
  } = useChatbot(maxQuestionLength);

  const panelRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (isOpen) {
      panelRef.current?.focus();
    } else if (wasOpen.current) {
      launcherRef.current
        ?.querySelector("button")
        ?.focus();
    }

    wasOpen.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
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
            fixed bottom-24 right-6 z-50
            flex h-[650px] max-h-[calc(100dvh-120px)]
            w-[420px] max-w-[calc(100vw-48px)]
            flex-col overflow-hidden
            rounded-2xl border bg-background
            shadow-2xl outline-none

            max-sm:bottom-20
            max-sm:right-3
            max-sm:w-[calc(100vw-24px)]
            max-sm:max-w-none
            max-sm:max-h-[calc(100dvh-96px)]
          "
        >
          <ChatbotHeader onClose={closeChatbot} />

          <ChatbotMessages
            messages={messages}
            isLoading={isLoading}
          />

          {!hasUserMessages && (
            <SuggestedQuestions
              disabled={isLoading}
              allowedModules={allowedModules}
              onSelect={(text) => {
                void sendQuestion(text);
              }}
            />
          )}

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
          onClick={toggleChatbot}
        />
      </div>
    </>
  );
}

export default function Chatbot({
  isAuthorized,
  sessionKey,
  allowedModules = [],
  maxQuestionLength,
}: ChatbotProps) {
  if (!isAuthorized || !sessionKey) {
    return null;
  }

  return (
    <ChatbotPanel
      key={sessionKey}
      allowedModules={allowedModules}
      maxQuestionLength={maxQuestionLength}
    />
  );
}
