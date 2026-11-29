import { useIdioma } from "@/shared/i18n";

/** Ruta «Estás en: Módulo › Pantalla», a la izquierda del encabezado del panel.
 *  El ancho decide cuánto se ve (panel.css, `.pn-header__ruta`). */
export function RutaPagina({
  modulo,
  pantalla,
}: {
  modulo?: string;
  pantalla: string;
}) {
  // `modulo` y `pantalla` llegan en español y así se comparan; solo se traducen al pintarlos.
  const { t, tf } = useIdioma();
  const antes = modulo && modulo !== pantalla ? `${tf(modulo)} › ` : "";
  return (
    <nav className="pn-header__ruta" aria-label={t("menu.dondeEstas")} title={`${t("menu.estasEn")} ${antes}${tf(pantalla)}`}>
      <span className="pn-header__ruta-previo">{t("menu.estasEn")} {antes}</span>
      <strong aria-current="page">{tf(pantalla)}</strong>
    </nav>
  );
}
