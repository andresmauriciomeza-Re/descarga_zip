import { isRecord, isUuid, readOrderTurn, readReceipt, type OrderTurn } from "./chatbotOrderContract";
import { readAdministrativeResult, type AdministrativeResult } from "./chatbotResultsContract";
import { isAxiosError, type AxiosResponse } from "axios";
import api from "@/shared/services/api";
import { isReportDownload, MAX_REPORT_BYTES, XLSX_MIME, type ChatbotReport } from "./chatbotSupportContract";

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
  reason?: "sin_permiso";
  order?: OrderTurn;
  result?: AdministrativeResult;
  requestId?: string;
  data?: { rows: ReadonlyArray<Record<string, unknown>> };
}

export class ChatbotApiError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string, readonly requestId?: string) {
    super(message);
    this.name = "ChatbotApiError";
  }
}

const httpErrorMessages: Partial<Record<number, string>> = {
  400: "No se pudo procesar la pregunta. Revísala y vuelve a intentarlo.",
  401: "Tu sesión ya no es válida. Inicia sesión nuevamente.",
  403: "No tienes permiso para realizar esta consulta.",
  404: 'No se encontró el recurso solicitado.',
  409: 'La solicitud entra en conflicto con una operación en curso. Inténtalo nuevamente.',
  413: 'La solicitud supera el tamaño permitido.',
  410: "La conversación anterior ha finalizado. Puedes comenzar una nueva consulta.",
  429: "El asistente alcanzó su límite de uso o está ocupado. Inténtalo en unos momentos.",
  500: "El asistente tuvo un problema. Vuelve a intentarlo más tarde.",
  502: "El asistente no pudo completar la consulta. Vuelve a intentarlo en unos momentos.",
  503: "El asistente no está disponible temporalmente. Vuelve a intentarlo más tarde.",
  504: "El asistente tardó demasiado en responder. Vuelve a intentarlo.",
};

function isChatbotMessage(body: unknown): body is ChatbotMessage & Record<string, unknown> {
  return isRecord(body) && resultTypes.some((type) => type === body.type) &&
    typeof body.message === "string" && body.message.trim().length > 0;
}

function readRequestId(headers?: AxiosResponse["headers"]): string | undefined {
  const value: unknown = headers?.["x-request-id"];
  return isUuid(value) ? value : undefined;
}

const invalidResponse = "El asistente devolvió una respuesta con un formato inesperado.";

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
  let response: AxiosResponse<unknown>;
  try {
    response = await api.post<unknown>(chatbotPath("/consulta"), request, {
      signal,
      sessionToken,
      timeout: REQUEST_TIMEOUT,
    });
  } catch (error) {
    const cause = error instanceof Error && "cause" in error ? error.cause : error;
    if (!isAxiosError(cause) || signal.aborted) throw error;

    const status = cause.response?.status;
    const responseBody: unknown = cause.response?.data;
    const requestId = readRequestId(cause.response?.headers);
    if (status === 400 || status === 403) {
      return {
        type: "error",
        reason: status === 403 ? "sin_permiso" : undefined,
        message: isChatbotMessage(responseBody) && responseBody.type === "error" ? responseBody.message : httpErrorMessages[status],
        requestId,
      };
    }

    const code = readErrorCode(responseBody);
    const reportError = code === "REPORTE_GENERACION" || code === "REPORTE_TAMANO" || code === "REPORTE_CUPO";
    throw new ChatbotApiError(
      (reportError && isChatbotMessage(responseBody) ? responseBody.message : undefined) ??
      httpErrorMessages[status ?? (cause.code === "ECONNABORTED" || cause.code === "ETIMEDOUT" ? 504 : 0)] ??
        "No se pudo consultar al asistente en este momento. Vuelve a intentarlo.",
      status,
      code,
      requestId,
    );
  }

  const { data: body, status, headers } = response;
  const requestId = readRequestId(headers);
  if (status !== 200 || !isChatbotMessage(body) || !isUuid(body.conversationId) ||
      (request.conversationId !== null && request.conversationId !== body.conversationId)) {
    throw new ChatbotApiError(invalidResponse, undefined, undefined, requestId);
  }

  return parseResponse(body, body.conversationId as ConversationId, requestId);
}

function parseResponse(
  body: ChatbotMessage & Record<string, unknown>, conversationId: ConversationId, requestId?: string,
): ChatbotResponse {
  const order = readOrderTurn(body.data, body.type);
  const state = isRecord(body.data) ? body.data.estado : undefined;
  if (["borrador", "validada", "cancelada"].some((known) => known === state) &&
      !order) throw new ChatbotApiError(invalidResponse, undefined, undefined, requestId);
  const rows = isRecord(body.data) ? body.data.rows : undefined;
  return {
    type: body.type,
    reason: body.type === "error" && body.reason === "sin_permiso" ? body.reason : undefined,
    requestId,
    message: body.message,
    conversationId,
    order,
    result: order ? undefined : readAdministrativeResult(body.data, body.type),
    data: body.type === "success" && Array.isArray(rows) && rows.every(isRecord) ? { rows } : undefined,
  };
}

function readErrorCode(body: unknown): string | undefined {
  if (isRecord(body) && isRecord(body.error) && typeof body.error.code === "string") return body.error.code;
}

const downloadErrorMessages: Partial<Record<number, string>> = {
  401: httpErrorMessages[401],
  403: "No tienes permiso para descargar el reporte.",
  404: "El reporte ya no está disponible.",
  429: "Se alcanzó el límite de solicitudes. Vuelve a intentarlo en unos momentos.",
  504: "La descarga tardó demasiado. Vuelve a intentarlo.",
};

export async function downloadChatbotReport(report: ChatbotReport, sessionToken: string, signal: AbortSignal) {
  if (!isReportDownload(report.id, report.descarga)) throw new ChatbotApiError(invalidResponse);
  let response: AxiosResponse<Blob>;
  try {
    response = await api.get<Blob>(chatbotPath(report.descarga.slice(CHATBOT_BASE.length)), {
      sessionToken, signal, timeout: REQUEST_TIMEOUT, responseType: "blob",
    });
  } catch (error) {
    const cause = error instanceof Error && "cause" in error ? error.cause : error;
    if (!isAxiosError(cause) || signal.aborted) throw error;
    const status = cause.response?.status;
    const data: unknown = cause.response?.data;
    let body: unknown;
    if (data instanceof Blob && data.size <= 16 * 1024 && data.type.startsWith("application/json")) {
      try {
        body = JSON.parse(await data.text());
      } catch {
        // El estado HTTP sigue disponible si el servidor no envía JSON válido.
      }
    }
    const message = isChatbotMessage(body) && body.type === "error" ? body.message : undefined;
    throw new ChatbotApiError(message ?? downloadErrorMessages[status ?? 0] ??
      "No se pudo descargar el reporte. Vuelve a intentarlo.", status,
      readErrorCode(body), readRequestId(cause.response?.headers));
  }

  const { data, status, headers } = response;
  if (status === 200 && data instanceof Blob && data.type === XLSX_MIME &&
      data.size >= 4 && data.size <= MAX_REPORT_BYTES &&
      (report.tamanoBytes === undefined || report.tamanoBytes === data.size)) {
    const signature = new DataView(await data.slice(0, 4).arrayBuffer());
    if (signature.getUint32(0) === 0x504b0304) return data;
  }
  throw new ChatbotApiError("El servidor no devolvió un archivo Excel válido.", status, undefined, readRequestId(headers));
}

function orderPath(conversationId: ConversationId, proposalId: string) {
  return chatbotPath(`/conversaciones/${conversationId}/propuestas/${proposalId}`);
}

export interface ConfirmationIdentity {
  conversationId: ConversationId;
  proposalId: string;
  key: string;
}

async function orderRequest<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    const cause = error instanceof Error && "cause" in error ? error.cause : error;
    if (!isAxiosError(cause)) throw error;
    const status = cause.response?.status;
    const body: unknown = cause.response?.data;
    const code = readErrorCode(body);
    throw new ChatbotApiError(
      code === "PROPUESTA_DESACTUALIZADA"
        ? "La disponibilidad o los precios cambiaron. Prepara otra propuesta."
        : orderErrorMessages[status ?? 0] ?? httpErrorMessages[status ?? 0] ??
          "No se pudo completar la operación con el asistente.",
      status,
      code,
      readRequestId(cause.response?.headers),
    );
  }
}

const orderErrorMessages: Partial<Record<number, string>> = {
  400: "Revisa los datos del pedido y vuelve a intentarlo.",
  404: "Todavía no hay un resultado visible para esta confirmación.",
  409: "Hay un conflicto con la propuesta o una operación sigue en curso.",
  413: 'La solicitud supera el tamaño permitido.',
  410: "La propuesta o la conversación ya no está disponible.",
};

export async function prepareOrder(
  conversationId: ConversationId, question: string, sessionToken: string, signal: AbortSignal,
) {
  const { data, status, headers } = await orderRequest(() => api.post<unknown>(
    chatbotPath("/pedidos/propuestas"), { conversationId, question },
    { sessionToken, signal, timeout: REQUEST_TIMEOUT },
  ));
  const requestId = readRequestId(headers);
  if (status !== 200 || !isChatbotMessage(data) ||
      (data.conversationId !== undefined && data.conversationId !== conversationId)) {
    throw new ChatbotApiError(invalidResponse, undefined, undefined, requestId);
  }
  return parseResponse(data, conversationId, requestId);
}

export async function cancelOrderProposal(
  conversationId: ConversationId, proposalId: string, sessionToken: string, signal: AbortSignal,
) {
  const { status, headers } = await orderRequest(() => api.delete(orderPath(conversationId, proposalId),
    { sessionToken, signal, timeout: REQUEST_TIMEOUT }));
  if (status !== 204) throw new ChatbotApiError(invalidResponse, undefined, undefined, readRequestId(headers));
}

export async function getOrderConfirmation(
  identity: ConfirmationIdentity, action: "confirm" | "recover", sessionToken: string, signal: AbortSignal,
) {
  const path = orderPath(identity.conversationId, identity.proposalId) + "/confirmacion";
  const config = {
    sessionToken, signal, timeout: REQUEST_TIMEOUT, headers: { "Idempotency-Key": identity.key },
  };
  const { data, status, headers } = await orderRequest(() => action === "confirm"
    ? api.post<unknown>(path, { confirmar: true }, config)
    : api.get<unknown>(path, config));
  const requestId = readRequestId(headers);
  if (status !== 200 && !(action === "confirm" && status === 201)) {
    throw new ChatbotApiError(invalidResponse, undefined, undefined, requestId);
  }
  const receipt = isChatbotMessage(data) && data.type === "success"
    ? readReceipt(data.data, identity) : undefined;
  if (!receipt) throw new ChatbotApiError(invalidResponse, undefined, undefined, requestId);
  return { receipt, requestId };
}
