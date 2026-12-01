import { isAxiosError } from "axios";
import api from "@/shared/services/api";

export const CHATBOT_ENDPOINT = "/api/chatbot/consulta";
export const CHATBOT_MAX_QUESTION_LENGTH = 500;
export const CHATBOT_MAX_CONTEXT_MESSAGES = 6;
export const CHATBOT_MAX_CONTEXT_MESSAGE_LENGTH = 1500;

export interface ChatbotContextMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatbotRequest {
  question: string;
  context: ChatbotContextMessage[];
}

const resultTypes = ["success", "clarification", "empty", "error"] as const;
export type ChatbotResultType = (typeof resultTypes)[number];

export interface ChatbotResponse {
  type: ChatbotResultType;
  message: string;
}

export class ChatbotApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChatbotApiError";
  }
}

const httpErrorMessages: Partial<Record<number, string>> = {
  400: "No se pudo procesar la pregunta. Revísala y vuelve a intentarlo.",
  401: "Tu sesión ya no es válida. Inicia sesión nuevamente.",
  403: "No tienes permiso para realizar esta consulta.",
  429: "Has enviado demasiadas consultas. Espera un momento y vuelve a intentarlo.",
  500: "El asistente tuvo un problema. Vuelve a intentarlo más tarde.",
  502: "El asistente no pudo completar la consulta. Vuelve a intentarlo en unos momentos.",
  503: "El asistente no está disponible temporalmente. Vuelve a intentarlo más tarde.",
  504: "El asistente tardó demasiado en responder. Vuelve a intentarlo.",
};

function isChatbotResponse(data: unknown): data is ChatbotResponse {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    resultTypes.some((type) => type === data.type) &&
    "message" in data &&
    typeof data.message === "string" &&
    data.message.trim().length > 0
  );
}

export async function sendChatbotQuestion(
  request: ChatbotRequest,
  signal?: AbortSignal
): Promise<ChatbotResponse> {
  const endpoint = /\/api\/*$/.test(api.defaults.baseURL ?? "")
    ? CHATBOT_ENDPOINT.slice("/api".length)
    : CHATBOT_ENDPOINT;

  let data: unknown;

  try {
    ({ data } = await api.post<unknown>(endpoint, request, { signal }));
  } catch (error) {
    // El interceptor compartido conserva el error HTTP original como causa.
    const cause = error instanceof Error && "cause" in error ? error.cause : error;
    if (!isAxiosError(cause) || signal?.aborted) throw error;

    const status = cause.response?.status;
    const body = cause.response?.data;
    const message = isChatbotResponse(body) && body.type === "error"
      ? body.message
      : undefined;

    if (status === 400 || status === 403) {
      return { type: "error", message: message ?? httpErrorMessages[status] };
    }

    throw new ChatbotApiError(
      (status === 429 ? message : undefined) ??
        httpErrorMessages[status ?? 0] ??
        "No se pudo consultar al asistente en este momento. Vuelve a intentarlo."
    );
  }

  // El backend también usa HTTP 200 con type "error" para una consulta fuera de alcance.
  if (!isChatbotResponse(data)) {
    throw new ChatbotApiError("El asistente devolvió una respuesta con un formato inesperado.");
  }

  return data;
}