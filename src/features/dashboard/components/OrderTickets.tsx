import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { rutaDe } from "@/AppRoutes";
import { minutosTranscurridos } from "@/features/dashboard/utils/dashboard";
import { etiquetaEstadoVenta, type Venta } from "@/features/sales/utils/sales";
import { BotonAccion } from "@/shared/components/buttons/ActionButton";
import { AvisoBanner } from "@/shared/components/panel/NoticeBanner";
import { EstadoPill, type TonoPill } from "@/shared/components/panel/StatusPill";
import { useIdioma } from "@/shared/i18n";
import { formatearHora } from "@/shared/utils/time";

const GRUPOS = ["revision", "espera", "cocina", "entrega"] as const;
type Grupo = (typeof GRUPOS)[number];

function plazoDe(venta: Venta): number | undefined {
  if (venta.estado !== "Por entregar") return;
  if (venta.ventaLocal && (!venta.estadoOrden || venta.estadoOrden === "En proceso")) return venta.finVentaLocalMs;
  if (!venta.ventaLocal && venta.estadoOrden === "En proceso") return venta.finCalentamientoMs;
}

function grupoDe(venta: Venta): Grupo | undefined {
  if (venta.estado === "Por verificar") return "revision";
  if (venta.estado === "En espera") return "espera";
  if (venta.estado !== "Por entregar") return;
  const cocina = venta.estadoOrden === "Pendiente" || venta.estadoOrden === "En proceso"
    || (!venta.estadoOrden && (venta.estadoCliente === "En proceso" || Number.isFinite(plazoDe(venta))));
  return cocina ? "cocina" : "entrega";
}

export function Comandas({ ventas, ahora, cargando, error, tonos, onReintentar, onAbrir, onVerVentas }: {
  ventas: Venta[];
  ahora: number;
  cargando: boolean;
  error: string | null;
  tonos: Record<Venta["estado"], TonoPill>;
  onReintentar: () => void;
  onAbrir: (id: string) => void;
  onVerVentas: () => void;
}) {
  const { idioma, t, tf } = useIdioma();
  const pista = useRef<HTMLDivElement>(null);
  const [bordes, setBordes] = useState({ izquierda: false, derecha: false });
  const conocidas = useRef<Set<string> | null>(null);
  const [nuevas, setNuevas] = useState<Set<string>>(new Set());

  const porGrupo: Record<Grupo, Venta[]> = { revision: [], espera: [], cocina: [], entrega: [] };
  let total = 0;
  for (const venta of ventas) {
    const grupo = grupoDe(venta);
    if (!grupo) continue;
    porGrupo[grupo].push(venta);
    total++;
  }
  const hayTiquetes = !cargando && !error && total > 0;

  useLayoutEffect(() => {
    if (cargando || error) return;
    const anteriores = conocidas.current;
    conocidas.current = new Set(ventas.map((venta) => venta.id));
    setNuevas(anteriores
      ? new Set(ventas.filter((venta) => !anteriores.has(venta.id)).map((venta) => venta.id))
      : new Set());
  }, [ventas, cargando, error]);

  const medir = () => {
    const el = pista.current;
    if (!el) return;
    const izquierda = el.scrollLeft > 1;
    const derecha = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setBordes((actual) => actual.izquierda === izquierda && actual.derecha === derecha ? actual : { izquierda, derecha });
  };

  useEffect(medir);
  useEffect(() => {
    const el = pista.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [hayTiquetes]);

  const desplazar = (sentido: -1 | 1) => {
    const el = pista.current;
    if (el) el.scrollBy({ left: sentido * el.clientWidth * 0.8, behavior: "instant" });
  };

  const mostrarEnPista = (tiquete: HTMLButtonElement) => {
    const el = pista.current;
    if (!el) return;
    const zona = el.getBoundingClientRect();
    const rect = tiquete.getBoundingClientRect();
    if (rect.left < zona.left || rect.right > zona.right) {
      const inicio = parseFloat(getComputedStyle(el).scrollPaddingInlineStart) || 0;
      el.scrollTo({ left: el.scrollLeft + rect.left - zona.left - inicio, behavior: "instant" });
    }
  };

  const tiempoRelativo = new Intl.RelativeTimeFormat(idioma, { style: "short" });
  const transcurrido = (venta: Venta) => {
    const minutos = minutosTranscurridos(venta.estadoEn, ahora)
      ?? minutosTranscurridos(venta.estadoLocalEn, ahora)
      ?? minutosTranscurridos(venta.creadaEn, ahora);
    if (minutos === null) return "";
    if (minutos === 0) return t("dashboard.comandas.ahora");
    if (minutos >= 1440) return tiempoRelativo.format(-Math.floor(minutos / 1440), "day");
    if (minutos >= 60) return tiempoRelativo.format(-Math.floor(minutos / 60), "hour");
    return tiempoRelativo.format(-minutos, "minute");
  };

  const tiquete = (venta: Venta) => {
    const cliente = venta.usuario.trim() || t("dashboard.ventaGeneral");
    const estado = tf(etiquetaEstadoVenta(venta));
    const edad = transcurrido(venta);
    const plazo = plazoDe(venta);
    const vencido = plazo !== undefined && Number.isFinite(plazo) && plazo <= ahora;
    const restante = plazo !== undefined && Number.isFinite(plazo)
      ? vencido ? t("dashboard.comandas.vencido") : t("dashboard.comandas.quedan", { n: Math.ceil((plazo - ahora) / 60_000) })
      : "";
    const hora = formatearHora(venta.horaRecogida);
    const resumen = venta.detalle?.length
      ? venta.detalle.map((linea) => `${linea.cantidad} × ${linea.nombre}${linea.tamaño ? ` (${linea.tamaño})` : ""}`).join(", ")
      : venta.productos;
    const nombreAccesible = [
      t("dashboard.comandas.pedido", { id: venta.id }), cliente, estado, restante, edad,
    ].filter(Boolean).join(", ");

    return (
      <li key={venta.id}>
        <button
          type="button"
          className={`pn-comanda${nuevas.has(venta.id) ? " pn-comanda--nueva" : ""}`}
          aria-label={nombreAccesible}
          onFocus={(event) => mostrarEnPista(event.currentTarget)}
          onClick={() => onAbrir(venta.id)}
        >
          <span className="pn-comanda__cabecera">
            <strong>#{venta.id}</strong>
            <span>{t(venta.ventaLocal ? "dashboard.comandas.local" : "dashboard.comandas.pagina")}</span>
          </span>
          <strong className="pn-comanda__cliente">{cliente}</strong>
          <span className="pn-comanda__pedido">{resumen}</span>
          {hora && <span className="pn-comanda__recogida">{t("dashboard.comandas.recoge", { hora })}</span>}
          {(restante || edad) && (
            <span className="pn-comanda__reloj">
              <strong data-vencido={vencido}>{restante || edad}</strong>
              {restante && edad && <span>{edad}</span>}
            </span>
          )}
          <EstadoPill tono={tonos[venta.estado]}>{estado}</EstadoPill>
        </button>
      </li>
    );
  };

  const titulo = t("dashboard.comandas.titulo");
  if (!cargando && !error && total === 0) {
    return <section className="pn-comandas pn-comandas--vacia" aria-label={titulo}>{t("dashboard.comandas.vacia")}</section>;
  }

  return (
    <section className="pn-comandas" aria-label={titulo}>
      <div className="pn-comandas__cabecera">
        <div className="pn-comandas__titulo">
          <h2 className="pn-h2">{titulo}</h2>
          {hayTiquetes && <span>{t(total === 1 ? "dashboard.comandas.totalUno" : "dashboard.comandas.total", { n: total })}</span>}
        </div>
        <div className="pn-comandas__controles">
          <a href={rutaDe("ventas-pedidos")} onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onVerVentas();
          }}>{t("dashboard.comandas.verVentas")}</a>
          {hayTiquetes && (bordes.izquierda || bordes.derecha) && (
            <div className="pn-comandas__flechas">
              <button type="button" className="pn-filtros__flecha" aria-label={t("dashboard.comandas.anteriores")}
                aria-disabled={!bordes.izquierda} tabIndex={bordes.izquierda ? 0 : -1} onClick={() => bordes.izquierda && desplazar(-1)}>
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button type="button" className="pn-filtros__flecha" aria-label={t("dashboard.comandas.siguientes")}
                aria-disabled={!bordes.derecha} tabIndex={bordes.derecha ? 0 : -1} onClick={() => bordes.derecha && desplazar(1)}>
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {cargando ? (
        <div className="pn-comandas__pista pn-comandas__carga" role="status">
          <span className="sr-only">{t("dashboard.comandas.cargando")}</span>
          {[0, 1, 2].map((i) => (
            <div key={i} className="pn-comanda pn-comanda--esqueleto" aria-hidden="true"><span /><span /><span /></div>
          ))}
        </div>
      ) : error ? (
        <AvisoBanner titulo={t("dashboard.comandas.error")} boton={<BotonAccion onClick={onReintentar}>{t("dashboard.comandas.reintentar")}</BotonAccion>}>
          {error}
        </AvisoBanner>
      ) : (
        <div ref={pista} className="pn-comandas__pista" onScroll={medir}>
          {GRUPOS.map((grupo) => {
            const pedidos = porGrupo[grupo];
            if (!pedidos.length) return null;
            const nombre = t(`dashboard.comandas.grupo.${grupo}`);
            return (
              <div key={grupo} className="pn-comandas__grupo">
                <h3>{nombre} ({pedidos.length})</h3>
                <ul aria-label={nombre} role="list">{pedidos.map(tiquete)}</ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
