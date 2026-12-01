
import {
  useState,
  useReducer,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";

import {
  sendChatbotQuestion,
  ChatbotApiError,
  CHATBOT_MAX_CONTEXT_MESSAGES,
  CHATBOT_MAX_CONTEXT_MESSAGE_LENGTH,
} from "../services/chatbotApi";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  kind: "normal" | "welcome" | "error";
}

interface ChatbotState {
  messages: ChatMessage[];
  isLoading: boolean;
}

type ChatbotAction =
  | { type: "ADD_MESSAGE"; payload: ChatMessage }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "RESET" };

function getCurrentTime(): string {
  return new Date().toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createMessage(
  role: ChatMessage["role"],
  content: string,
  kind: ChatMessage["kind"] = "normal"
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    time: getCurrentTime(),
    kind,
  };
}

function createInitialState(): ChatbotState {
  return {
    messages: [
      createMessage(
        "assistant",
        "¡Hola! Soy el asistente virtual de SIVPRO. Puedo ayudarte a consultar información administrativa de la pizzería La Sirena. ¿En qué puedo ayudarte hoy?",
        "welcome"
      ),
    ],
    isLoading: false,
  };
}

function chatbotReducer(
  state: ChatbotState,
  action: ChatbotAction
): ChatbotState {
  switch (action.type) {
    case "ADD_MESSAGE":
      return {
        ...state,
        messages: [...state.messages, action.payload],
      };

    case "SET_LOADING":
      return {
        ...state,
        isLoading: action.payload,
      };

    case "RESET":
      return createInitialState();

    default:
      return state;
  }
}

export default function useChatbot(maxLength?: number) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");

  const [state, dispatch] = useReducer(
    chatbotReducer,
    undefined,
    createInitialState
  );

  const requestRef = useRef<AbortController | null>(null);
  const cancelRequest = useCallback(() => {
    const controller = requestRef.current;
    requestRef.current = null;
    controller?.abort();
  }, []);

  const openChatbot = () => setIsOpen(true);

  const closeChatbot = useCallback(() => {
    cancelRequest();
    dispatch({ type: "RESET" });
    setQuestion("");
    setIsOpen(false);
  }, [cancelRequest]);

  const sendQuestion = async (suggestedQuestion?: string) => {
    const text = (suggestedQuestion ?? question).trim();

    if (!isOpen || !text || requestRef.current) {
      return;
    }

    if (maxLength !== undefined && text.length > maxLength) {
      return;
    }

    const controller = new AbortController();

    requestRef.current = controller;

    const context = state.messages
      .filter((message) => message.kind === "normal")
      .slice(-CHATBOT_MAX_CONTEXT_MESSAGES)
      .map((message) => ({
        role: message.role,
        content: message.content.slice(0, CHATBOT_MAX_CONTEXT_MESSAGE_LENGTH),
      }));

    dispatch({
      type: "ADD_MESSAGE",
      payload: createMessage("user", text),
    });

    dispatch({
      type: "SET_LOADING",
      payload: true,
    });

    setQuestion("");

    try {
      const response = await sendChatbotQuestion(
        {
          question: text,
          context,
        },
        controller.signal
      );

      if (requestRef.current !== controller) {
        return;
      }

      dispatch({
        type: "ADD_MESSAGE",
        payload: createMessage("assistant", response.message),
      });
    } catch (error) {
      if (requestRef.current !== controller) {
        return;
      }

      const message =
        error instanceof ChatbotApiError
          ? error.message
          : "No pude consultar la información en este momento. Puedes volver a intentarlo.";

      dispatch({
        type: "ADD_MESSAGE",
        payload: createMessage(
          "assistant",
          message,
          "error"
        ),
      });
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;

        dispatch({
          type: "SET_LOADING",
          payload: false,
        });
      }
    }
  };

  useLayoutEffect(() => cancelRequest, [cancelRequest]);

  return {
    isOpen,
    question,
    messages: state.messages,
    isLoading: state.isLoading,
    setQuestion,
    openChatbot,
    closeChatbot,
    sendQuestion,
  };
}
