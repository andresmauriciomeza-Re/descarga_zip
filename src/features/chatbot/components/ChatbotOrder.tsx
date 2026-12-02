import { useEffect, useState } from "react";
import type { OrderProposal, OrderReceipt, OrderTurn } from "../services/chatbotOrderContract";

import { PickupTime } from "./chatbotFormat";

const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP" });
const deadline = new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short", timeZone: "America/Bogota" });
export const orderButton = "min-h-10 rounded-lg border border-input px-2 py-1 text-sm font-medium text-primary hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

const fields: Record<string, string> = {
  cliente: "Cliente registrado", productos: "Productos", pago: "Método de pago", horaRecogida: "Hora de recogida",
  entrega: "Modalidad de entrega", pedido: "Datos del pedido",
};

export function OrderDraft({ draft, enabled, choose }: {
  draft: Extract<OrderTurn, { estado: "borrador" }>;
  enabled: boolean;
  choose: (index: number) => void;
}) {
  return (
    <div className="mt-2 space-y-2 text-sm">
      {draft.campos.length > 0 && <p>Pendiente: {draft.campos.map((field) => fields[field] ?? field).join(", ")}</p>}
      {draft.alternativas.length > 0 && (
        <ul aria-label="Alternativas" className="space-y-1">
          {draft.alternativas.map((choice, index) => (
            <li key={index}>
              <button type="button" disabled={!enabled} className={orderButton + " w-full text-left wrap-anywhere"}
                onClick={() => choose(index)}>
                {typeof choice === "string" ? choice : choice.nombre + " · Cliente #" + choice.id}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrderProposalCard({ proposal, status, enabled, modify, cancel, confirm }: {
  proposal: OrderProposal;
  status: string;
  enabled: boolean;
  modify: () => void;
  cancel: () => void;
  confirm: () => void;
}) {
  const [nearExpiry, setNearExpiry] = useState(false);
  useEffect(() => {
    if (status !== "Vigente") return;
    const remaining = Date.parse(proposal.expiresAt) - Date.now();
    setNearExpiry(remaining <= 60_000);
    if (remaining <= 60_000) return;
    const timer = window.setTimeout(() => setNearExpiry(true), remaining - 60_000);
    return () => window.clearTimeout(timer);
  }, [proposal.expiresAt, status]);

  return (
    <section aria-label="Resumen del pedido" className="space-y-2 text-sm">
      <h3 className="font-semibold">Resumen del pedido</h3>
      <p>{proposal.cliente.nombre} · Recogida en el local</p>
      {proposal.horaRecogida && (
        <p>Recogida hoy a las <PickupTime value={proposal.horaRecogida} /></p>
      )}
      <ul className="divide-y border-y">
        {proposal.lineas.map((line, index) => (
          <li key={index} className="py-1.5">
            <p className="font-medium">{line.cantidad} × {line.producto}{line.tamano && " · " + line.tamano}</p>
            <p>{money.format(line.precio)} por unidad · {money.format(line.subtotal)} subtotal</p>
          </li>
        ))}
      </ul>
      <p>Método solicitado: {proposal.metodoSolicitado}</p>
      <p className="font-semibold">Total estimado: {money.format(proposal.total)}</p>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {status === "Vigente" && nearExpiry ? "Próxima a vencer" : status} · Vigencia hasta <time dateTime={proposal.expiresAt}>{deadline.format(new Date(proposal.expiresAt))}</time>
      </p>
      {status === "Vigente" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={orderButton} disabled={!enabled} onClick={modify}>Modificar</button>
          <button type="button" className={orderButton} disabled={!enabled} onClick={cancel}>Cancelar</button>
          <button type="button" className={orderButton + " bg-[var(--rojo)] text-white! hover:opacity-90"}
            disabled={!enabled} onClick={confirm}>Confirmar pedido</button>
        </div>
      )}
    </section>
  );
}

export function OrderResult({ receipt }: { receipt: OrderReceipt }) {
  return (
    <section aria-label="Pedido registrado" className="space-y-1 rounded-lg border-l-2 border-primary bg-muted/30 px-2 py-1 text-sm">
      <h3 className="font-semibold">Pedido registrado #{receipt.ventaId}</h3>
      <p>Estado del pedido: {receipt.estado}</p>
      <p>Recogida en el local · <PickupTime value={receipt.horaRecogida} /></p>
      <p>Pago: {receipt.pago.metodo} · {receipt.pago.estado}</p>
      <p>Importe recibido: {money.format(receipt.pago.recibido)}</p>
      <p className="font-semibold">Total definitivo: {money.format(receipt.total)}</p>
    </section>
  );
}
