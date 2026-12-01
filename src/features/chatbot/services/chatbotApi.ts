import { isAxiosError } from "axios";
import api from "@/shared/services/api";

const CHATBOT_BASE = "/api/chatbot";
export const CHATBOT_MAX_QUESTION_LENGTH = 500;
// El servidor aplica su propio plazo de 10 s. El margen permite recibir su 504.
const REQUEST_TIMEOUT = 12_000;

declare const conversationIdBrand: unique symbol;
export type ConversationId = string & { readonly [conversationIdBrand]: true };

interface ChatbotRequest {
  question: string;
  context: [];
  conversationId: ConversationId | null;
}

const resultTypes = ["success", "clarification", "empty", "error"] as const;
type ChatbotResultType = (typeof resultTypes)[number];

interface ChatbotMessage {
  type: ChatbotResultType;
  message: string;
}

interface ChatbotResponse extends ChatbotMessage {
  conversationId?: ConversationId;
  data?: { rows: ReadonlyArray<Record<string, unknown>> };
}

export class ChatbotApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ChatbotApiError";
  }
}

const httpErrorMessages: Partial<Record<number, string>> = {
  400: "No se pudo procesar la pregunta. Revísala y vuelve a intentarlo.",
  401: "Tu sesión ya no es válida. Inicia sesión nuevamente.",
  403: "No tienes permiso para realizar esta consulta.",
  410: "La conversación anterior ha finalizado. Puedes comenzar una nueva consulta.",
  429: "El asistente alcanzó su límite de uso o está ocupado. Inténtalo en unos momentos.",
  500: "El asistente tuvo un problema. Vuelve a intentarlo más tarde.",
  502: "El asistente no pudo completar la consulta. Vuelve a intentarlo en unos momentos.",
  503: "El asistente no está disponible temporalmente. Vuelve a intentarlo más tarde.",
  504: "El asistente tardó demasiado en responder. Vuelve a intentarlo.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChatbotMessage(body: unknown): body is ChatbotMessage & Record<string, unknown> {
  return isRecord(body) && resultTypes.some((type) => type === body.type) &&
    typeof body.message === "string" && body.message.trim().length > 0;
}

function isConversationId(value: unknown): value is ConversationId {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

function chatbotPath(path: string) {
  return (/\/api\/*$/.test(api.defaults.baseURL ?? "") ? CHATBOT_BASE.slice(4) : CHATBOT_BASE) + path;
}

export async function endChatbotConversation(id: ConversationId, sessionToken: string): Promise<void> {
  const { status } = await api.delete(chatbotPath("/conversaciones/" + id), {
    sessionToken,
    timeout: REQUEST_TIMEOUT,
    // Un 401 de limpieza en segundo plano no debe cerrar una sesión desde un panel ya cerrado.
    validateStatus: (status) => status === 204 || status === 410 || status === 401,
  });
  if (status === 401) throw new ChatbotApiError(httpErrorMessages[401], status);
}

export async function sendChatbotQuestion(
  request: ChatbotRequest,
  sessionToken: string,
  signal: AbortSignal,
): Promise<ChatbotResponse> {
  let body: unknown;
  try {
    ({ data: body } = await api.post<unknown>(chatbotPath("/consulta"), request, {
      signal,
      sessionToken,
      timeout: REQUEST_TIMEOUT,
    }));
  } catch (error) {
    const cause = error instanceof Error && "cause" in error ? error.cause : error;
    if (!isAxiosError(cause) || signal.aborted) throw error;

    const status = cause.response?.status;
    const response = cause.response?.data;
    if (status === 400 || status === 403) {
      return {
        type: "error",
        message: isChatbotMessage(response) ? response.message : httpErrorMessages[status],
      };
    }

    throw new ChatbotApiError(
      httpErrorMessages[status ?? (cause.code === "ECONNABORTED" || cause.code === "ETIMEDOUT" ? 504 : 0)] ??
        "No se pudo consultar al asistente en este momento. Vuelve a intentarlo.",
      status,
    );
  }

  if (!isChatbotMessage(body) || !isConversationId(body.conversationId) ||
      (request.conversationId !== null && request.conversationId !== body.conversationId)) {
    throw new ChatbotApiError("El asistente devolvió una respuesta con un formato inesperado.");
  }

  const rows = isRecord(body.data) ? body.data.rows : undefined;
  return {
    type: body.type,
    message: body.message,
    conversationId: body.conversationId,
    data: body.type === "success" && Array.isArray(rows) && rows.every(isRecord) ? { rows } : undefined,
  };
}
