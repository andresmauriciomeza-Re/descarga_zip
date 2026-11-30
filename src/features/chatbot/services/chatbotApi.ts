
export const CHATBOT_ENDPOINT = "/api/chatbot/consulta";

export interface ChatbotContextMessage {
  role: "user" | "assistant";
  content: string;
}

// Tipos internos del frontend.
// No representan todavía el contrato HTTP definitivo.

export interface ChatbotRequest {
  question: string;
  context: ChatbotContextMessage[];
}

export type ChatbotResultType =
  | "success"
  | "clarification"
  | "empty"
  | "error";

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

export async function sendChatbotQuestion(
  _request: ChatbotRequest,
  signal?: AbortSignal
): Promise<ChatbotResponse> {
  if (signal?.aborted) {
    throw new DOMException(
      "Solicitud cancelada",
      "AbortError"
    );
  }

  /*
   * INTEGRACIÓN PENDIENTE — T-02-02
   *
   * Cuando el backend esté disponible:
   *
   * 1. Importar el cliente HTTP compartido de SIVPRO.
   * 2. Adaptar la solicitud al contrato aprobado.
   * 3. Enviar POST a CHATBOT_ENDPOINT.
   * 4. Reutilizar la autenticación existente.
   * 5. Validar la estructura de la respuesta.
   * 6. Gestionar los códigos HTTP correspondientes.
   * 7. Respetar la cancelación de solicitudes.
   *
   * No llamar directamente a Anthropic.
   * No almacenar credenciales en el frontend.
   * No devolver datos administrativos ficticios.
   */

  throw new ChatbotApiError(
    "La conexión con el asistente todavía está pendiente de configuración."
  );
}
