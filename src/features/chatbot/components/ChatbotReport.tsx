import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, LoaderCircle } from "lucide-react";
import { obtenerToken } from "@/shared/services/authService";
import { ChatbotApiError, downloadChatbotReport } from "../services/chatbotApi";
import type { ChatbotReport as Report } from "../services/chatbotSupportContract";
import { numbers } from "./chatbotFormat";

type DownloadState = { status: "ready" | "downloading" | "received" | "expired" | "unavailable" | "denied" | "error"; message?: string };

const statusLabels: Record<DownloadState["status"], string> = {
  ready: "Reporte disponible",
  downloading: "Descargando archivo…",
  received: "Archivo recibido. Descarga iniciada.",
  expired: "Reporte expirado. Pide al asistente que genere un Excel nuevo.",
  unavailable: "Pide al asistente que genere un Excel nuevo.",
  denied: "Permisos insuficientes para descargar el reporte.",
  error: "Error de descarga.",
};

function saveReport(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // El navegador puede abrir la URL después de que termine el evento.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export default function ChatbotReport({ report, sessionToken, disabled }: {
  report: Report;
  sessionToken?: string;
  disabled: boolean;
}) {
  const [download, setDownload] = useState<DownloadState>({ status: "ready" });
  const deadline = Date.parse(report.expiraEn);
  const [expired, setExpired] = useState(() => deadline <= Date.now());
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [deadline]);

  useLayoutEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, [sessionToken]);

  const state = expired && download.status !== "downloading" ? { status: "expired" as const } : download;
  const unavailable = state.status === "expired" || state.status === "unavailable" || state.status === "denied";

  async function downloadFile() {
    if (disabled || unavailable || request.current || !sessionToken || obtenerToken() !== sessionToken) return;
    if (deadline <= Date.now()) {
      setExpired(true);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const current = () => request.current === controller && obtenerToken() === sessionToken;
    setDownload({ status: "downloading" });
    try {
      const file = await downloadChatbotReport(report, sessionToken, controller.signal);
      if (!current()) return;
      saveReport(file, report.nombre);
      setDownload({ status: "received" });
    } catch (error) {
      if (!current()) return;
      if (error instanceof ChatbotApiError) {
        const { status, message } = error;
        setDownload({ status: status === 404 ? "unavailable" : status === 403 ? "denied" : "error", message });
      } else {
        setDownload({ status: "error" });
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (obtenerToken() !== sessionToken) {
          setDownload({ status: "error", message: "Tu sesión cambió. Abre una conversación nueva." });
        }
      }
    }
  }

  return (
    <section aria-label="Reporte Excel" className="min-w-0 space-y-2 rounded-lg border border-border p-2.5 text-sm">
      <div className="flex items-start gap-2">
        <FileSpreadsheet aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div className="min-w-0">
          <h3 className="font-semibold">Reporte Excel</h3>
          <p className="wrap-anywhere">{report.nombre}</p>
          <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            {report.registros !== undefined && (
              <span>{numbers.format(report.registros)} {report.registros === 1 ? "registro de detalle" : "registros de detalle"}</span>
            )}
            {report.tamanoBytes !== undefined && <span>{numbers.format(report.tamanoBytes)} bytes</span>}
          </div>
        </div>
      </div>
      {report.truncado && <p className="text-xs">El reporte alcanzó {report.limite === undefined
        ? "el límite de filas" : "el límite de " + numbers.format(report.limite) + " filas"}.</p>}
      <p role="status" className="text-xs text-muted-foreground">
        {state.status === "unavailable"
          ? [state.message, statusLabels.unavailable].filter(Boolean).join(" ")
          : [statusLabels[state.status], state.message].filter(Boolean).join(" ")}
      </p>
      {!unavailable && (
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-disabled={disabled || !sessionToken || state.status === "downloading"}
            className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg bg-[var(--rojo)] px-3 py-1.5 text-left font-medium text-white focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-60"
            onClick={() => void downloadFile()}>
            {state.status === "downloading" ? <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
              : <Download aria-hidden="true" className="size-4 shrink-0" />}
            Descargar Excel
          </button>
          {state.status === "downloading" && (
            <button type="button" className="min-h-10 rounded-lg border border-border px-2 focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                request.current?.abort();
                request.current = null;
                setDownload({ status: "ready", message: "Descarga cancelada." });
              }}>
              Cancelar descarga
            </button>
          )}
        </div>
      )}
    </section>
  );
}
