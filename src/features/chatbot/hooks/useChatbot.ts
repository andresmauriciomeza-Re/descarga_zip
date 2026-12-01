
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
  endChatbotConversation,
  type ConversationId,
} from "../services/chatbotApi";
import { obtenerToken } from "@/shared/services/authService";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  kind: "normal" | "welcome" | "error";
  rowCount?: number;
}

interface ChatbotState {
  messages: ChatMessage[];
  isLoading: boolean;
}

type ChatbotAction =
  | { type: "ADD_MESSAGE"; payload: ChatMessage }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "RESET"; notice?: string };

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

    case "RESET": {
      const initial = createInitialState();
      if (action.notice) initial.messages.push(createMessage("assistant", action.notice));
      return initial;
    }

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
  const conversationRef = useRef<{ id: ConversationId; token: string } | null>(null);

  const releaseConversation = useCallback(() => {
    const conversation = conversationRef.current;
    conversationRef.current = null;
    const controller = requestRef.current;
    requestRef.current = null;
    controller?.abort();

    if (conversation && obtenerToken() === conversation.token) {
      void endChatbotConversation(conversation.id, conversation.token).catch(() => {
        // El cierre local ya ocurrió. El servidor libera el contexto al vencer.
      });
    }
  }, []);

  const restartConversation = useCallback((notice?: string) => {
    releaseConversation();
    dispatch({ type: "RESET", notice });
    setQuestion("");
  }, [releaseConversation]);

  const openChatbot = () => setIsOpen(true);

  const closeChatbot = useCallback(() => {
    restartConversation();
    setIsOpen(false);
  }, [restartConversation]);

  const sendQuestion = async (suggestedQuestion?: string) => {
    const text = (suggestedQuestion ?? question).trim();

    if (!isOpen || !text || requestRef.current) {
      return;
    }

    if (maxLength !== undefined && text.length > maxLength) {
      return;
    }

    const token = obtenerToken();
    const conversation = conversationRef.current;
    if (conversation && conversation.token !== token) {
      restartConversation("Tu sesión cambió. Puedes comenzar una nueva consulta.");
      return;
    }
    if (!token) {
      dispatch({
        type: "ADD_MESSAGE",
        payload: createMessage("assistant", "Tu sesión ya no es válida. Inicia sesión nuevamente.", "error"),
      });
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;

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
          context: [],
          conversationId: conversation?.id ?? null,
        },
        token,
        controller.signal
      );

      if (requestRef.current !== controller) {
        return;
      }

      if (obtenerToken() !== token) {
        restartConversation("Tu sesión cambió. Puedes comenzar una nueva consulta.");
        return;
      }

      if (response.conversationId) {
        conversationRef.current = { id: response.conversationId, token };
      }
      dispatch({
        type: "ADD_MESSAGE",
        payload: {
          ...createMessage("assistant", response.message),
          rowCount: response.data?.rows.length,
        },
      });
    } catch (error) {
      if (requestRef.current !== controller) {
        return;
      }

      if (obtenerToken() !== token) {
        restartConversation("Tu sesión cambió. Puedes comenzar una nueva consulta.");
        return;
      }
      if (error instanceof ChatbotApiError && error.status === 410) {
        conversationRef.current = null;
        restartConversation(error.message);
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

  useLayoutEffect(() => releaseConversation, [releaseConversation]);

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
