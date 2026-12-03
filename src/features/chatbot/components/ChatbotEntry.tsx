import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";

import { cargarOpcional } from "@/shared/utils/optionalImport";
import type ChatbotPanel from "./Chatbot";

type ChatbotProps = ComponentProps<typeof ChatbotPanel>;

const Chatbot = lazy(() => cargarOpcional(() => import("./Chatbot")).catch(() => ({
  default: ChatbotUnavailable,
})));

function ChatbotUnavailable({ isAuthorized }: ChatbotProps) {
  if (!isAuthorized) return null;
  return (
    <p role="status" className="fixed right-3 bottom-3 z-50 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground shadow-lg">
      No se pudo cargar el asistente. Revisa tu conexión y recarga la página.
    </p>
  );
}

function SessionChatbot(props: ChatbotProps) {
  const [hasAccessed, setHasAccessed] = useState(props.isAuthorized);

  useEffect(() => {
    if (props.isAuthorized) setHasAccessed(true);
  }, [props.isAuthorized]);

  // Conserva la recuperación en memoria si se revoca temporalmente el acceso.
  if (!props.isAuthorized && !hasAccessed) return null;

  return (
    <Suspense fallback={null}>
      <Chatbot {...props} />
    </Suspense>
  );
}

export default function ChatbotEntry(props: ChatbotProps) {
  if (!props.sessionKey) return null;
  return <SessionChatbot key={props.sessionKey} {...props} />;
}
