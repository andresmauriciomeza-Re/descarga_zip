export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const isDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

const isPickupTime = (value: unknown): value is string =>
  typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value);

interface Customer {
  id: number;
  nombre: string;
}

interface OrderLine {
  producto: string;
  cantidad: number;
  tamano: string | null;
  precio: number;
  subtotal: number;
}

export type OrderTurn =
  | { estado: "borrador"; campos: string[]; alternativas: (string | Customer)[] }
  | { estado: "cancelada" }
  | OrderProposal;

export interface OrderProposal {
  estado: "validada";
  proposalId: string;
  expiresAt: string;
  creadaEn: string;
  cliente: Customer;
  lineas: OrderLine[];
  total: number;
  metodoSolicitado: string;
  horaRecogida?: string;
}

function readCustomer(value: unknown): Customer | undefined {
  if (isRecord(value) && isId(value.id) && isText(value.nombre)) {
    return { id: value.id, nombre: value.nombre };
  }
}

function readLine(value: unknown): OrderLine | undefined {
  if (!isRecord(value)) return;
  const { producto, cantidad, tamano, precio, subtotal } = value;
  if (isText(producto) && isId(cantidad) && (tamano == null || typeof tamano === "string") &&
      isAmount(precio) && isAmount(subtotal)) {
    return { producto, cantidad, tamano: typeof tamano === "string" ? tamano : null, precio, subtotal };
  }
}

export function readOrderTurn(value: unknown, type: string): OrderTurn | undefined {
  if (!isRecord(value)) return;
  if (value.estado === "cancelada" && type === "success") return { estado: "cancelada" };
  if (value.estado === "borrador" && type === "clarification") {
    const { campos, alternativas = [] } = value;
    if (!Array.isArray(campos) || !campos.every(isText) ||
        !Array.isArray(alternativas) || alternativas.length > 5) return;
    const choices = alternativas.map((option: unknown) => campos.includes("cliente")
      ? readCustomer(option) : campos.includes("productos") && isText(option) ? option : undefined);
    if (!choices.every((choice): choice is string | Customer => choice !== undefined)) return;
    return { estado: "borrador", campos, alternativas: choices };
  }
  if (value.estado !== "validada" || type !== "success") return;
  const { proposalId, expiresAt, creadaEn, total, metodoSolicitado, horaRecogida } = value;
  const cliente = readCustomer(value.cliente);
  if (!isUuid(proposalId) || !isDate(expiresAt) || !isDate(creadaEn) ||
      !isAmount(total) || !isText(metodoSolicitado) || !cliente ||
      (horaRecogida !== undefined && !isPickupTime(horaRecogida)) ||
      !Array.isArray(value.lineas) || !value.lineas.length) return;
  const lineas = value.lineas.map(readLine);
  if (!lineas.every((line): line is OrderLine => line !== undefined)) return;
  return { estado: "validada", proposalId, expiresAt, creadaEn, total, metodoSolicitado,
    horaRecogida: isPickupTime(horaRecogida) ? horaRecogida : undefined, cliente, lineas };
}

export interface OrderReceipt {
  ventaId: number;
  estado: string;
  pago: { metodo: string; estado: string; recibido: number };
  modalidad: "recogida";
  total: number;
  horaRecogida: string;
}

export function readReceipt(
  value: unknown, identity: { proposalId: string; conversationId: string },
): OrderReceipt | undefined {
  if (!isRecord(value) || value.proposalId !== identity.proposalId ||
      value.conversationId !== identity.conversationId) return;
  const { ventaId, estado, pago, modalidad, total, horaRecogida } = value;
  if (isId(ventaId) && estado === "Por verificar" && modalidad === "recogida" && isAmount(total) &&
      isPickupTime(horaRecogida) && isRecord(pago) && isText(pago.metodo) &&
      pago.estado === "Pendiente" && pago.recibido === 0) {
    return { ventaId, estado, modalidad, total, horaRecogida,
      pago: { metodo: pago.metodo, estado: pago.estado, recibido: pago.recibido } };
  }
}
