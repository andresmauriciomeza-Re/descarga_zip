import { useState } from "react";
import {
  ChartNoAxesColumn, ClipboardList, Factory, Package, ShoppingCart, UsersRound, Undo2, Truck, Shield,
} from "lucide-react";
import { KEY, type AccesosMap } from "@/features/roles/utils/roles";
import { canViewPermission } from "@/shared/utils/navigation";

interface SuggestedQuestionsProps {
  access: AccesosMap;
  onSelect: (question: string) => void;
}

const sales = KEY("Ventas", "Ventas");
const clients = KEY("Ventas", "Clientes");
const purchases = KEY("Compras", "Compra");
const pageSize = 6;
const questions = [
  { icon: ChartNoAxesColumn, title: "Ventas de hoy", text: "¿Cómo nos fue en ventas hoy?", permissions: [sales] },
  { icon: ClipboardList, title: "Pedidos recientes", text: "Muéstrame los últimos cinco pedidos.", permissions: [sales] },
  { icon: ClipboardList, title: "Pedidos pendientes", text: "¿Cuántos pedidos tenemos pendientes?", permissions: [sales] },
  { icon: Factory, title: "Producción de hoy", text: "¿Cómo está la producción hoy?", permissions: [KEY("Producción", "Orden de Producción")] },
  { icon: ShoppingCart, title: "Compras del mes", text: "¿Cuánto hemos gastado en compras este mes?", permissions: [purchases] },
  { icon: Package, title: "Insumos bajo mínimo", text: "¿Qué insumos están por debajo del stock mínimo?", permissions: [KEY("Compras", "Insumos")] },
  { icon: ChartNoAxesColumn, title: "Comparar ventas", text: "Compara las ventas de hoy con las de ayer.", permissions: [sales] },
  { icon: ChartNoAxesColumn, title: "Ventas del mes", text: "¿Cuánto vendimos este mes?", permissions: [sales] },
  { icon: ClipboardList, title: "Pedidos y clientes", text: "Muéstrame los últimos cinco pedidos y quiénes los hicieron.", permissions: [sales, clients] },
  { icon: ShoppingCart, title: "Compras recientes", text: "Muéstrame las últimas compras.", permissions: [purchases] },
  { icon: ClipboardList, title: "Órdenes de compra", text: "Muéstrame las órdenes de compra.", permissions: [KEY("Compras", "Orden de Compra")] },
  { icon: Package, title: "Productos disponibles", text: "¿Qué productos tenemos disponibles?", permissions: [KEY("Producción", "Productos")] },
  { icon: UsersRound, title: "Clientes frecuentes", text: "¿Cuáles son nuestros clientes frecuentes?", permissions: [clients] },
  { icon: Truck, title: "Proveedores activos", text: "¿Cuáles son nuestros proveedores activos?", permissions: [KEY("Compras", "Proveedores")] },
  { icon: Undo2, title: "Devoluciones pendientes", text: "¿Tenemos devoluciones pendientes?", permissions: [sales, KEY("Ventas", "Devoluciones")] },
  { icon: UsersRound, title: "Usuarios activos", text: "¿Cuántos usuarios activos tenemos?", permissions: [KEY("Configuración", "Usuarios")] },
  { icon: Shield, title: "Roles de SIVPRO", text: "¿Qué roles existen en SIVPRO?", permissions: [KEY("Configuración", "Roles")] },
  { icon: Shield, title: "Permisos por rol", text: "¿Qué permisos tienen los roles?", permissions: [KEY("Configuración", "Roles")] },
];

function QuestionGrid({ items, onSelect }: { items: typeof questions; onSelect: SuggestedQuestionsProps["onSelect"] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(({ icon: Icon, title, text }) => (
        <button
          key={text}
          type="button"
          onClick={() => onSelect(text)}
          className="flex min-h-12 items-center gap-2 rounded-xl border bg-background p-2 text-left text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-3"
        >
          <Icon size={19} className="shrink-0 text-primary" aria-hidden="true" />
          <span>{title}</span>
        </button>
      ))}
    </div>
  );
}

export default function SuggestedQuestions({ access, onSelect }: SuggestedQuestionsProps) {
  const [page, setPage] = useState(0);
  const available = questions.filter(({ permissions }) =>
    permissions.every((permission) => canViewPermission(access, permission))
  );
  if (canViewPermission(access, sales) && access[sales]?.includes("Crear")) {
    available.unshift({
      icon: ClipboardList,
      title: "Preparar un pedido",
      text: "Prepara un pedido para recoger",
      permissions: [sales],
    });
  }
  const pageCount = Math.ceil(available.length / pageSize);
  const currentPage = Math.min(page, pageCount - 1);
  if (available.length === 0) return null;

  return (
    <section className="border-t pt-3" aria-labelledby="chatbot-suggestions">
      <h3 id="chatbot-suggestions" className="mb-3 text-sm font-semibold text-foreground">
        ¿Qué deseas consultar?
      </h3>
      <QuestionGrid items={available.slice(currentPage * pageSize, (currentPage + 1) * pageSize)} onSelect={onSelect} />
      {pageCount > 1 && (
        <button
          type="button"
          onClick={() => setPage((currentPage + 1) % pageCount)}
          className="mt-2 min-h-11 rounded-sm px-2 text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {currentPage === pageCount - 1 ? "Primeras sugerencias" : "Más sugerencias"}
        </button>
      )}
    </section>
  );
}
