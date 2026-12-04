import { RUTAS } from "@/AppRoutes";
import { KEY, type AccesosMap } from "@/features/roles/utils/roles";
import { PANTALLAS_CON_PERMISO } from "@/shared/utils/navigation";
import type { ChatbotGuideData, ChatbotPermission } from "./chatbotSupportContract";

export function hasChatbotPermissions(access: AccesosMap, permissions: ChatbotPermission[]) {
  return permissions.every(([module, name, privilege]) => access[KEY(module, name)]?.some((action) => action === privilege));
}

export function labelChatbotPermission([module, name, privilege]: ChatbotPermission) {
  return [module, name, privilege].join(" / ");
}

export function guideDestination(guide: ChatbotGuideData, access: AccesosMap) {
  const path = guide.accion?.ruta;
  const destination = PANTALLAS_CON_PERMISO.find(({ screen }) => RUTAS[screen] === path && !RUTAS[screen].includes(":"));
  if (destination && access[destination.permKey]?.includes("Ver") && hasChatbotPermissions(access, guide.permisos)) {
    return destination.screen;
  }
}
