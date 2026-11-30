
import {
  useState,
  useReducer,
  useRef,
  useEffect,
  useCallback,
} from "react";

import {
  sendChatbotQuestion,
  ChatbotApiError,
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
        "¡Hola! Soy el asistente virtual de SIVPRO. Puedo ayudarte a consultar información administrativa de la pizzería La Sirena. ¿Qué deseas consultar?",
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
  const busyRef = useRef(false);
  const generationRef = useRef(0);

  const openChatbot = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeChatbot = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleChatbot = useCallback(() => {
    setIsOpen((previous) => !previous);
  }, []);

  const clearConversation = useCallback(() => {
    generationRef.current += 1;

    requestRef.current?.abort();
    requestRef.current = null;
    busyRef.current = false;

    dispatch({ type: "RESET" });

    setQuestion("");
    setIsOpen(false);
  }, []);

  const sendQuestion = async (suggestedQuestion?: string) => {
    const text = (suggestedQuestion ?? question).trim();

    if (!text || busyRef.current) {
      return;
    }

    if (maxLength !== undefined && text.length > maxLength) {
      return;
    }

    busyRef.current = true;

    const generation = generationRef.current;
    const controller = new AbortController();

    requestRef.current = controller;

    const context = state.messages
      .filter((message) => message.kind === "normal")
      .map((message) => ({
        role: message.role,
        content: message.content,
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

      if (
        controller.signal.aborted ||
        generation !== generationRef.current
      ) {
        return;
      }

      dispatch({
        type: "ADD_MESSAGE",
        payload: createMessage(
          "assistant",
          response.message,
          response.type === "error" ? "error" : "normal"
        ),
      });
    } catch (error) {
      if (
        controller.signal.aborted ||
        generation !== generationRef.current
      ) {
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
      if (
        generation === generationRef.current &&
        requestRef.current === controller
      ) {
        busyRef.current = false;
        requestRef.current = null;

        dispatch({
          type: "SET_LOADING",
          payload: false,
        });
      }
    }
  };

  useEffect(() => {
    return () => {
      generationRef.current += 1;
      requestRef.current?.abort();
      requestRef.current = null;
      busyRef.current = false;
    };
  }, []);

  return {
    isOpen,
    question,
    messages: state.messages,
    isLoading: state.isLoading,
    setQuestion,
    openChatbot,
    closeChatbot,
    toggleChatbot,
    sendQuestion,
    clearConversation,
  };
}
