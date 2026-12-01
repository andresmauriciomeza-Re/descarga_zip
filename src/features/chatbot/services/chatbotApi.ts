import { isAxiosError } from "axios";
import api from "@/shared/services/api";

export const CHATBOT_ENDPOINT = "/api/chatbot/consulta";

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

  const { data } = await api.post<unknown>(endpoint, request, { signal }).catch(
    (error: unknown) => {
      // El interceptor compartido conserva el error HTTP original como causa.
      const cause = error instanceof Error && "cause" in error ? error.cause : error;
      if (!isAxiosError(cause) || signal?.aborted) {
        throw error;
      }

      const response = cause.response;
      if (isChatbotResponse(response?.data) && response.data.type === "error") {
        throw new ChatbotApiError(response.data.message);
      }

      throw new ChatbotApiError(
        httpErrorMessages[response?.status ?? 0] ??
          "No se pudo consultar al asistente en este momento. Vuelve a intentarlo."
      );
    }
  );

  if (!isChatbotResponse(data)) {
    throw new ChatbotApiError("El asistente devolvió una respuesta con un formato inesperado.");
  }

  return data;
}