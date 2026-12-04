
import {
  useState,
  useReducer,
  useRef,
  useLayoutEffect,
  useEffect,
  useCallback,
} from "react";

import {
  sendChatbotQuestion,
  ChatbotApiError,
  endChatbotConversation,
  prepareOrder,
  cancelOrderProposal,
  getOrderConfirmation,
  type ConfirmationIdentity,
  type ConversationId,
} from "../services/chatbotApi";
import type { AdministrativeResult } from "../services/chatbotResultsContract";
import type { OrderReceipt, OrderTurn } from "../services/chatbotOrderContract";
import { obtenerToken } from "@/shared/services/authService";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  kind: "normal" | "welcome" | "error" | "report-error" | "clarification" | "refused" | "permission" | "uncertain";
  requestId?: string;
  rowCount?: number;
  result?: AdministrativeResult;
  resultAccess?: string;
  order?: OrderTurn;
  receipt?: OrderReceipt;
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
    timeZone: "America/Bogota",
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

export default function useChatbot(canOrder: boolean, accessKey: string, maxLength?: number) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");

  const [state, dispatch] = useReducer(
    chatbotReducer,
    undefined,
    createInitialState
  );

  const requestRef = useRef<AbortController | null>(null);
  const conversationRef = useRef<{ id: ConversationId; token: string } | null>(null);


  const [activeOrder, setActiveOrder] = useState<string>();
  const [proposalStatus, setProposalStatus] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<ConfirmationIdentity>();
  // El panel está asociado al usuario y rol activos por la clave de React.
  const pendingRef = useRef<ConfirmationIdentity | undefined>(undefined);
  const [operation, setOperation] = useState("");
  const [expiredProposal, setExpiredProposal] = useState<string>();

  const activeTurn = state.messages.find(({ id }) => id === activeOrder)?.order;
  useEffect(() => {
    if (activeTurn?.estado !== "validada") return;
    const timer = window.setTimeout(() => setExpiredProposal(activeTurn.proposalId),
      Math.max(0, Date.parse(activeTurn.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [activeTurn]);

  function invalidateOrder(status: string) {
    if (activeTurn?.estado === "validada") {
      setProposalStatus((previous) => ({ ...previous, [activeTurn.proposalId]: status }));
    }
    setActiveOrder(undefined);
  }

  function addMessage(message: string, kind: ChatMessage["kind"] = "normal", error?: unknown) {
    dispatch({ type: "ADD_MESSAGE", payload: {
      ...createMessage("assistant", message, kind),
      requestId: error instanceof ChatbotApiError ? error.requestId : undefined,
    } });
  }

  async function runOperation(label: string, execute: (token: string, signal: AbortSignal, current: () => boolean) => Promise<void>) {
    if (!isOpen || requestRef.current) return;
    const token = obtenerToken();
    if (!token) {
      addMessage("Tu sesión ya no es válida. Inicia sesión nuevamente.", "error");
      return;
    }
    if (conversationRef.current && conversationRef.current.token !== token) {
      restartConversation("Tu sesión cambió.");
      if (!pendingRef.current) return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    const current = () => requestRef.current === controller && obtenerToken() === token;
    setOperation(label);
    dispatch({ type: "SET_LOADING", payload: true });
    try {
      await execute(token, controller.signal, current);
    } finally {
      if (requestRef.current === controller) {
        if (obtenerToken() !== token) {
          restartConversation("Tu sesión cambió.");
        } else {
          requestRef.current = null;
          dispatch({ type: "SET_LOADING", payload: false });
        }
      }
    }
  }

  async function sendTurn(text: string, explicit = false) {
    if (!text || (maxLength !== undefined && text.length > maxLength)) return;
    if (pendingRef.current) return;
    const conversation = conversationRef.current;
    if (explicit && (!canOrder || !conversation)) return;
    const operationLabel = explicit ? "Preparando el pedido..." :
      /\b(?:excel|xlsx)\b/i.test(text) ? "Procesando solicitud de Excel…" : "Procesando solicitud...";
    await runOperation(operationLabel, async (token, signal, current) => {
      dispatch({ type: "ADD_MESSAGE", payload: createMessage("user", text) });
      setQuestion("");
      try {
        const response = explicit && conversation
          ? await prepareOrder(conversation.id, text, token, signal)
          : await sendChatbotQuestion({ question: text, context: [], conversationId: conversation?.id ?? null }, token, signal);
        if (!current()) return;
        if (response.conversationId) conversationRef.current = { id: response.conversationId, token };
        const kind = response.reason === "sin_permiso" ? "permission" :
          response.type === "clarification" ? "clarification" : response.type === "error" ? "refused" : "normal";
        const message = {
          ...createMessage("assistant", response.message, kind),
          requestId: response.requestId,
          rowCount: response.data?.rows.length,
          result: response.result,
          resultAccess: response.result ? accessKey : undefined,
          order: canOrder ? response.order : undefined,
        };
        if (message.order) {
          invalidateOrder(message.order.estado === "cancelada" ? "Cancelada" : "Reemplazada");
          if (message.order.estado !== "cancelada") setActiveOrder(message.id);
        } else if (response.type === "error" && activeTurn) {
          invalidateOrder("Sin vigencia verificada");
        }
        dispatch({ type: "ADD_MESSAGE", payload: message });
      } catch (error) {
        if (!current()) return;
        if (error instanceof ChatbotApiError && error.status === 410 && !explicit) {
          conversationRef.current = null;
          restartConversation(error.message);
          return;
        }
        if (activeTurn) invalidateOrder(error instanceof ChatbotApiError && error.status === 410
          ? "No disponible" : "Sin vigencia verificada");
        const kind = error instanceof ChatbotApiError && error.code === "REPORTE_GENERACION" ? "report-error" : "error";
        addMessage(error instanceof ChatbotApiError ? error.message : "No se pudo completar la consulta.", kind, error);
      }
    });
  }

  function sendQuestion(suggestedQuestion?: string) {
    return sendTurn((suggestedQuestion ?? question).trim());
  }

  function chooseAlternative(messageId: string, index: number) {
    if (messageId !== activeOrder || activeTurn?.estado !== "borrador") return;
    const choice = activeTurn.alternativas[index];
    if (choice !== undefined) {
      void sendTurn(typeof choice === "string" ? "Elige " + choice : "cliente #" + choice.id, true);
    }
  }

  function proposalIsCurrent(proposalId: string) {
    return canOrder && activeTurn?.estado === "validada" && activeTurn.proposalId === proposalId &&
      Date.parse(activeTurn.expiresAt) > Date.now();
  }

  async function cancelProposal(proposalId: string) {
    const conversation = conversationRef.current;
    if (!conversation || pendingRef.current || !proposalIsCurrent(proposalId)) return;
    await runOperation("Cancelando la propuesta...", async (token, signal, current) => {
      try {
        await cancelOrderProposal(conversation.id, proposalId, token, signal);
        if (!current()) return;
        invalidateOrder("Cancelada");
        addMessage("La propuesta fue cancelada.");
      } catch (error) {
        if (!current()) return;
        const status = error instanceof ChatbotApiError ? error.status : undefined;
        if (status !== 429) invalidateOrder("Sin vigencia verificada");
        addMessage(error instanceof ChatbotApiError ? error.message : "No se pudo verificar la cancelación.", "error", error);
      }
    });
  }

  async function resolveConfirmation(action: "confirm" | "recover", proposalId?: string) {
    const conversation = conversationRef.current;
    const previous = pendingRef.current;
    if (!canOrder || requestRef.current || (!previous &&
      (action !== "confirm" || !proposalId || !conversation || !proposalIsCurrent(proposalId)))) return;
    if (previous && action === "confirm" &&
        (proposalId !== previous.proposalId || !proposalIsCurrent(previous.proposalId) ||
          conversation?.token !== obtenerToken())) return;

    await runOperation(action === "confirm" ? "Registrando el pedido..." : "Comprobando el resultado del pedido...",
      async (token, signal, current) => {
        const identity = previous ?? (conversation && proposalId && {
          conversationId: conversation.id, proposalId, key: crypto.randomUUID(),
        });
        if (!identity) return;
        pendingRef.current = identity;
        setPending(identity);

        let recovering = action === "recover";
        try {
          let confirmation;
          try {
            confirmation = await getOrderConfirmation(identity, action, token, signal);
          } catch (error) {
            const status = error instanceof ChatbotApiError ? error.status : undefined;
            const code = error instanceof ChatbotApiError ? error.code : undefined;
            const canRecover = status === undefined || status >= 500 ||
              (status === 409 && code !== "PROPUESTA_DESACTUALIZADA" && code !== "CONFIRMACION_CONFLICTO");
            if (!current() || action !== "confirm" || !canRecover) throw error;
            recovering = true;
            setOperation("Comprobando el resultado del pedido...");
            confirmation = await getOrderConfirmation(identity, "recover", token, signal);
          }
          if (!current()) return;
          if (activeTurn?.estado === "validada" && activeTurn.proposalId === identity.proposalId) {
            invalidateOrder("Registrada");
          }
          pendingRef.current = undefined;
          setPending(undefined);
          dispatch({ type: "ADD_MESSAGE", payload: {
            ...createMessage("assistant", "Pedido registrado."),
            receipt: confirmation.receipt,
            requestId: confirmation.requestId,
          } });
        } catch (error) {
          if (!current()) return;
          if (error instanceof ChatbotApiError && (
            !recovering && !previous && (error.code === "PROPUESTA_DESACTUALIZADA" ||
              error.code === "CONFIRMACION_CONFLICTO" || [400, 401, 403, 410].includes(error.status ?? 0))
          )) {
            invalidateOrder("No disponible");
            pendingRef.current = undefined;
            setPending(undefined);
            addMessage(error.message, "error", error);
          } else {
            if (!recovering && error instanceof ChatbotApiError &&
                (error.status === 410 || error.code === "PROPUESTA_DESACTUALIZADA" || error.code === "CONFIRMACION_CONFLICTO")) {
              invalidateOrder("No disponible");
            }
            const status = error instanceof ChatbotApiError ? error.status : undefined;
            const detail = status === 403 || status === 401
              ? " Se necesitan permisos vigentes para comprobarlo."
              : status === 404 && recovering
                ? " El recibo todavía no está disponible. Vuelve a comprobarlo en unos momentos."
                : " Puedes comprobarlo con la misma solicitud.";
            addMessage("El resultado del registro aún no está confirmado." + detail, "uncertain", error);
          }
        }
      });
  }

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
    setActiveOrder(undefined);
    setProposalStatus({});
    setExpiredProposal(undefined);
    dispatch({ type: "RESET", notice });
    setQuestion("");
  }, [releaseConversation]);

  const openChatbot = () => setIsOpen(true);

  const closeChatbot = useCallback(() => {
    restartConversation();
    setIsOpen(false);
  }, [restartConversation]);

  const hadOrderPermission = useRef(canOrder);
  useLayoutEffect(() => {
    if (hadOrderPermission.current && !canOrder) {
      restartConversation(pendingRef.current ? undefined
        : "Cambió tu permiso para preparar pedidos. Puedes comenzar una nueva consulta.");
    }
    hadOrderPermission.current = canOrder;
  }, [canOrder, restartConversation]);

  useLayoutEffect(() => releaseConversation, [releaseConversation]);

  return {
    isOpen,
    question,
    messages: state.messages,
    sessionToken: conversationRef.current?.token,
    isLoading: state.isLoading,
    setQuestion,
    openChatbot,
    closeChatbot,
    sendQuestion,
    operation,
    activeOrder,
    proposalStatus,
    expiredProposal,
    pending,
    canRetry: pending !== undefined && proposalIsCurrent(pending.proposalId) &&
      conversationRef.current?.token === obtenerToken(),
    chooseAlternative,
    cancelProposal,
    resolveConfirmation,
  };
}
