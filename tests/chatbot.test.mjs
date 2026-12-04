import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { once } from "node:events";
import { createServer as createHttpServer } from "node:http";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const endpoint = "**/api/chatbot/consulta";
const endEndpoint = "**/api/chatbot/conversaciones/*";
const firstId = "a1111111-1111-4111-8111-111111111111";
const secondId = "b2222222-2222-4222-8222-222222222222";
const welcome = "¡Hola! Soy el asistente virtual de SIVPRO. Puedo ayudarte a consultar información administrativa de la pizzería La Sirena. ¿En qué puedo ayudarte hoy?";
const entry = "virtual:chatbot-test";
let server;
let browser;

// Monta el componente y la hoja de estilos reales. Las respuestas controladas
// de estas pruebas solo verifican el contrato y el comportamiento del navegador.
const fixture = {
  name: "chatbot-test",
  resolveId(id) {
    return id === entry ? "\0" + id : null;
  },
  load(id) {
    if (id !== "\0" + entry) return null;
    return `
      import { createElement as h, StrictMode, useRef, useState } from "react";
      import { createRoot } from "react-dom/client";
      import { BrowserRouter } from "react-router";
      import { useRouteSync } from "/src/shared/hooks/useRouteSync.ts";
      import Chatbot from "/src/features/chatbot/components/ChatbotEntry.tsx";
      import "/src/shared/styles/index.css";
      import { guardarToken, borrarToken } from "/src/shared/services/authService.ts";
      import api, { registrarManejadorCierreSesion } from "/src/shared/services/api.ts";

      if (window.chatbotApiBase) api.defaults.baseURL = window.chatbotApiBase;
      guardarToken(window.chatbotJwt ?? "fixture-original");
      registrarManejadorCierreSesion(() => {
        window.chatbotAuthFailures = (window.chatbotAuthFailures ?? 0) + 1;
      });

      function Fixture() {
        const [session, setSession] = useState({ key: "usuario-a:rol-a", authorized: !window.chatbotStartsUnauthorized });
        const [module, setModule] = useState("inicio");
        const [access, setAccess] = useState({ "Ventas::Ventas": ["Ver"] });
        const closeRef = useRef(null);
        const [screen, setScreen] = useState("inicio");
        const replaceRoute = useRef(false);
        useRouteSync({
          screen, pausado: screen === "inicio" && window.location.pathname === "/",
          reemplazarRef: replaceRoute, alVolver: ({ screen }) => setScreen(screen),
        });
        window.setChatbotAccess = setAccess;
        window.replaceChatbotToken = () => guardarToken("fixture-replacement");
        window.logoutChatbot = () => {
          closeRef.current?.();
          borrarToken();
          setSession({ key: null, authorized: false });
        };
        window.setChatbotSession = (key, authorized = true) => setSession({ key, authorized });
        window.showAnotherModule = () => setModule("otro módulo");
        return h("main", { className: "panel-admin", "data-panel-texto-grande": "" },
          h("p", null, module),
          h(Chatbot, { isAuthorized: session.authorized, sessionKey: session.key, access, closeRef, navigateTo: setScreen })
        );
      }

      createRoot(document.getElementById("root")).render(h(StrictMode, null, h(BrowserRouter, null, h(Fixture))));
    `;
  },
  configureServer(vite) {
    vite.middlewares.use(async (req, res, next) => {
      if (req.url !== "/") return next();
      try {
        const html = await vite.transformIndexHtml("/", `<!doctype html>
          <html lang="es"><head><meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1"></head>
          <body><div id="root"></div><script type="module" src="/@id/${entry}"></script></body></html>`);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
      } catch (error) {
        next(error);
      }
    });
  },
};

before(async () => {
  server = await createServer({
    configFile: false,
    logLevel: "error",
    plugins: [fixture, react(), tailwindcss()],
    optimizeDeps: {
      noDiscovery: true,
      include: ["axios", "lucide-react", "react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "react-router"],
    },
    resolve: { alias: { "@": resolve("src") } },
    define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api") },
    server: { host: "127.0.0.1", port: 0, hmr: false },
  });
  await server.listen();
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function openPage(t, viewport = { width: 1366, height: 768 }, options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  await page.route(endEndpoint, (route) => route.fulfill({ status: 204 }));
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "commit" });
  return page;
}

function dialog(page) {
  return page.getByRole("dialog", { name: "Asistente SIVPRO" });
}

function questionBox(page) {
  return dialog(page).getByRole("textbox", { name: "Escribe tu pregunta" });
}

function openChat(page) {
  return page.getByRole("button", { name: "Abrir asistente" }).click();
}

async function assertNewConversation(page) {
  const panel = dialog(page);
  await panel.getByText(welcome, { exact: true }).waitFor();
  const suggestions = panel.getByRole("region", { name: "¿Qué deseas consultar?" });
  assert.deepEqual(await suggestions.getByRole("button").allTextContents(), [
    "Ventas de hoy",
    "Pedidos recientes",
    "Pedidos pendientes",
    "Comparar ventas",
    "Ventas del mes",
  ]);
  assert.equal(await panel.getByRole("log").locator("p.whitespace-pre-wrap").count(), 1);
  assert.equal(await questionBox(page).inputValue(), "");
  assert.equal(await panel.getByText("Aviso", { exact: true }).count(), 0);
  assert.equal(await panel.getByRole("status").count(), 0);
}

async function send(page, text) {
  const input = questionBox(page);
  await input.fill(text);
  await input.press("Enter");
}

test("reinicia con los tres cierres y conserva el hilo al navegar abierto", async (t) => {
  const page = await openPage(t);
  const requests = [];
  await page.route(endpoint, (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ status: 503, json: { type: "error", message: "Servicio en mantenimiento." } });
  });

  for (const close of [
    () => dialog(page).getByRole("button", { name: "Cerrar conversación" }).click(),
    () => page.getByRole("button", { name: "Cerrar asistente" }).click(),
    () => questionBox(page).press("Escape"),
  ]) {
    await openChat(page);
    await assertNewConversation(page);
    assert.equal(await dialog(page).evaluate((el) => document.activeElement === el), true);

    await questionBox(page).fill("Primera línea");
    await questionBox(page).press("End");
    await questionBox(page).press("Shift+Enter");
    await questionBox(page).press("B");
    assert.equal(await questionBox(page).inputValue(), "Primera línea\nB");
    await questionBox(page).press("Enter");
    await dialog(page).getByText("Aviso", { exact: true }).waitFor();
    await questionBox(page).fill("Borrador");
    await page.evaluate(() => window.showAnotherModule());
    await page.getByText("otro módulo", { exact: true }).waitFor();
    assert.equal(await questionBox(page).inputValue(), "Borrador");
    assert.equal(await dialog(page).getByText("Aviso", { exact: true }).count(), 1);

    await close();
    await dialog(page).waitFor({ state: "detached" });
    const launcher = page.getByRole("button", { name: "Abrir asistente" });
    assert.equal(await launcher.evaluate((el) => document.activeElement === el), true);
  }

  assert.deepEqual(requests, Array.from({ length: 3 }, () => ({
    question: "Primera línea\nB",
    context: [],
    conversationId: null,
  })));
});

test("aborta al cerrar, descarta respuestas tardías y bloquea envíos simultáneos", async (t) => {
  const page = await openPage(t);
  const pending = [];
  const cleanup = [];
  await page.route(endpoint, (route) => { pending.push(route); });
  await page.route(endEndpoint, (route) => {
    cleanup.push(route.request());
    return route.fulfill({ status: 204 });
  });
  await openChat(page);
  const first = page.waitForRequest(endpoint);
  await dialog(page).getByRole("button", { name: "Ventas de hoy" }).click();
  const firstRequest = await first;
  await dialog(page).getByRole("status").waitFor();
  assert.equal(await questionBox(page).getAttribute("readonly"), "");
  assert.equal(await dialog(page).getByRole("button", { name: "Enviar pregunta" }).isDisabled(), true);
  await questionBox(page).press("Enter");
  assert.equal(pending.length, 1);

  const aborted = page.waitForEvent("requestfailed", (request) => request === firstRequest);
  await questionBox(page).press("Escape");
  assert.match((await aborted).failure().errorText, /ABORTED/);
  await openChat(page);
  await assertNewConversation(page);

  const second = page.waitForRequest(endpoint);
  await dialog(page).getByRole("button", { name: "Pedidos pendientes" }).click();
  assert.deepEqual((await second).postDataJSON(), {
    question: "¿Cuántos pedidos tenemos pendientes?",
    context: [],
    conversationId: null,
  });
  await dialog(page).getByRole("status").waitFor();
  await pending[0].fulfill({ json: { type: "success", message: "Respuesta anterior.", conversationId: firstId } }).catch(() => {});
  assert.equal(await dialog(page).getByText("Respuesta anterior.").count(), 0);
  assert.equal(await dialog(page).getByRole("status").count(), 1);
  await pending[1].fulfill({ json: { type: "empty", message: "Consulta actual sin registros.", conversationId: secondId } });
  await dialog(page).getByText("Consulta actual sin registros.").waitFor();
  await dialog(page).getByRole("status").waitFor({ state: "detached" });
  assert.equal(await dialog(page).getByText("Respuesta anterior.").count(), 0);
  assert.equal(cleanup.length, 0);
});

test("cancela y aísla conversaciones al cambiar de usuario, rol o sesión", async (t) => {
  const page = await openPage(t);
  await page.route(endpoint, (route) => {
    if (route.request().postDataJSON().conversationId !== null) return;
    return route.fulfill({ json: { type: "success", message: "Sesión iniciada.", conversationId: firstId } });
  });
  for (const [key, authorized] of [
    ["usuario-b:rol-a", true],
    ["usuario-b:rol-b", true],
    ["usuario-b:rol-b", false],
    [null, false],
  ]) {
    await openChat(page);
    await assertNewConversation(page);
    await send(page, "Inicio de conversación");
    await dialog(page).getByText("Sesión iniciada.").waitFor();
    const incoming = page.waitForRequest(endpoint);
    await send(page, "Consulta de esta sesión");
    const pending = await incoming;
    const aborted = page.waitForEvent("requestfailed", (request) => request === pending);
    const cleanup = page.waitForRequest(endEndpoint);
    await page.evaluate(([sessionKey, canUseChat]) => window.setChatbotSession(sessionKey, canUseChat), [key, authorized]);
    await dialog(page).waitFor({ state: "detached" });
    assert.match((await aborted).failure().errorText, /ABORTED/);
    assert.ok((await cleanup).url().endsWith(firstId));

    if (!authorized) {
      await page.getByRole("button", { name: "Abrir asistente" }).waitFor({ state: "detached" });
      if (key !== null) await page.evaluate(() => window.setChatbotSession("usuario-b:rol-b"));
    }
  }

  await page.evaluate(() => window.setChatbotSession("usuario-a:rol-a"));
  await openChat(page);
  await assertNewConversation(page);
});

test("distingue resultados de consulta y fallos por el contrato HTTP, y omite el historial visual del contexto", async (t) => {
  const page = await openPage(t);
  const longResponse = "Párrafo de prueba. ".repeat(100).trim();
  const cases = [
    [200, "error", "Orientación para una consulta fuera del alcance.", false],
    [200, "error", "La operación solicitada está prohibida.", false],
    [200, "clarification", "Indica el periodo.", false],
    [200, "empty", "La consulta no tiene registros.", false],
    [400, "error", "Revisa la pregunta.", false],
    [403, "error", "El usuario carece de permiso.", false],
    [200, "success", longResponse, false],
    [429, "error", "El asistente alcanzó su límite de uso.", true],
    [504, "error", "Tiempo máximo excedido.", true],
    [200, "unexpected", "Respuesta con contrato desconocido.", true],
    [null, null, null, true],
    [401, "error", "Sesión vencida.", true],
  ];
  const payloads = [];
  await page.route(endpoint, (route) => {
    const [status, type, message] = cases[payloads.length];
    payloads.push(route.request().postDataJSON());
    return status
      ? route.fulfill({ status, json: { type, message, ...(status === 200 && { conversationId: firstId }) } })
      : route.abort("connectionfailed");
  });
  await openChat(page);
  let notices = 0;
  for (const [index, [status, type, message, technical]] of cases.entries()) {
    await send(page, "Pregunta de contrato " + index);
    if (technical) {
      await dialog(page).getByText("Aviso", { exact: true }).nth(notices++).waitFor();
    } else {
      await dialog(page).getByText(message, { exact: true }).waitFor();
    }
    assert.equal(await dialog(page).getByText("Aviso", { exact: true }).count(), notices);
    await dialog(page).getByRole("status").waitFor({ state: "detached" });
    if (status === 429) await dialog(page).getByText(/alcanzó su límite de uso/).waitFor();
  }

  assert.equal(payloads[0].conversationId, null);
  assert.ok(payloads.slice(1).every(({ conversationId }) => conversationId === firstId));
  assert.ok(payloads.every(({ context }) => context.length === 0));
  assert.equal(await page.evaluate(() => window.chatbotAuthFailures), 1);
});

test("mantiene encabezado y entrada visibles en escritorio y móvil y renderiza texto seguro", async (t) => {
  const page = await openPage(t);
  const literal = "<img src=x onerror=alert(1)>";
  const formattedText = [
    "Resumen de prueba.",
    "- Primer punto\n- Segundo punto",
    "1. Comparación inicial\n2. Comparación final",
    "Fecha: 01/12/2026\nEstado: Por entregar\nTotal bruto registrado: $ 12.345,00.",
    literal,
    "Prosa de prueba. ".repeat(80),
    "Registro de ejemplo · Activo\nRegistro de ejemplo · Inactivo",
  ].join("\n\n");
  await page.route(endpoint, (route) => route.fulfill({
    json: { type: "success", message: formattedText, conversationId: firstId,
      data: { rows: [{ campoInterno: "NO MOSTRAR" }, {}] } },
  }));

  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 414, height: 896 },
    { width: 390, height: 844 },
    { width: 360, height: 800 },
    { width: 360, height: 640 },
    { width: 375, height: 667 },
    { width: 320, height: 568 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await openChat(page);
    await assertNewConversation(page);
    const panel = dialog(page);
    const region = panel.getByRole("region", { name: "Conversación con el asistente" });
    const initial = await panel.evaluate((element) => {
      const header = element.querySelector("header").getBoundingClientRect();
      const scroll = element.querySelector('[role="region"]').getBoundingClientRect();
      const welcome = element.querySelector('[role="log"] p.whitespace-pre-wrap').getBoundingClientRect();
      const footer = element.querySelector("footer").getBoundingClientRect();
      return { headerBottom: header.bottom, scrollTop: scroll.top, scrollBottom: scroll.bottom,
        welcomeTop: welcome.top, welcomeBottom: welcome.bottom, footerTop: footer.top, footerBottom: footer.bottom };
    });
    assert.ok(initial.headerBottom <= initial.scrollTop && initial.welcomeTop >= initial.scrollTop);
    assert.ok(initial.scrollBottom <= initial.footerTop && initial.footerBottom <= viewport.height);
    if (viewport.height >= 568) {
      assert.ok(initial.welcomeBottom <= initial.scrollBottom, JSON.stringify({ viewport, initial }));
    }

    await send(page, "Consulta el resumen");
    await panel.getByText(literal, { exact: true }).waitFor();
    assert.equal(await panel.locator("img").count(), 0);
    assert.equal(await panel.getByRole("listitem").count(), 6);
    assert.equal(await panel.getByText("NO MOSTRAR").count(), 0);
    assert.equal(await panel.locator("dt").count(), 3);
    const scroll = await region.evaluate((element) => ({
      top: element.scrollTop,
      height: element.clientHeight,
      content: element.scrollHeight,
      width: element.clientWidth,
      contentWidth: element.scrollWidth,
    }));
    assert.ok(scroll.content > scroll.height && scroll.top > 0);
    assert.equal(scroll.width, scroll.contentWidth);
    assert.equal(await panel.evaluate((element) => element.scrollTop), 0);
    await region.focus();
    await page.keyboard.press("Home");
    await page.waitForFunction(() => document.querySelector("#sivpro-chatbot [role=region]").scrollTop === 0);
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
  }
});

test("reutiliza el UUID y cierra remotamente por cada control sin esperar el DELETE", async (t) => {
  const page = await openPage(t);
  const payloads = [];
  const cleanup = [];
  await page.route(endpoint, (route) => {
    payloads.push(route.request().postDataJSON());
    return route.fulfill({ json: { type: "success", message: "Consulta de prueba terminada.", conversationId: firstId } });
  });
  await page.route(endEndpoint, (route) => { cleanup.push(route); });
  for (const close of [
    () => dialog(page).getByRole("button", { name: "Cerrar conversación" }).click(),
    () => page.getByRole("button", { name: "Cerrar asistente" }).click(),
    () => questionBox(page).press("Escape"),
  ]) {
    await openChat(page);
    await assertNewConversation(page);
    await send(page, "Primera consulta");
    await dialog(page).getByText("Consulta de prueba terminada.", { exact: true }).waitFor();
    await send(page, "Seguimiento");
    await dialog(page).getByText("Consulta de prueba terminada.", { exact: true }).nth(1).waitFor();
    const pending = page.waitForRequest(endEndpoint);
    await close();
    await dialog(page).waitFor({ state: "detached" });
    const request = await pending;
    assert.equal(request.method(), "DELETE");
    assert.equal(new URL(request.url()).pathname, "/api/chatbot/conversaciones/" + firstId);
    assert.equal(request.headers().authorization, "Bearer fixture-original");
  }

  await openChat(page);
  await assertNewConversation(page);
  await Promise.all(cleanup.map((route, index) => route.fulfill({ status: [204, 410, 401][index] })));
  await assertNewConversation(page);
  assert.equal(cleanup.length, 3);
  assert.deepEqual(payloads.map(({ conversationId }) => conversationId), [null, firstId, null, firstId, null, firstId]);
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage),
  }));
  assert.deepEqual(storage, { local: ["sivpro.token.v1"], session: [] });
});

test("410 reinicia sin reintentar y rechaza UUID inválidos o ajenos a la respuesta", async (t) => {
  const page = await openPage(t);
  const payloads = [];
  const responses = [
    [200, "no-es-un-uuid", "Contenido con UUID inválido"],
    [200, firstId, "Primer resultado válido"],
    [200, secondId, "Contenido de otra conversación"],
    [410, undefined, "Detalle interno de expiración"],
    [200, secondId, "Resultado de la conversación nueva"],
  ];
  await page.route(endpoint, (route) => {
    const [status, conversationId, message] = responses[payloads.length];
    payloads.push(route.request().postDataJSON());
    return route.fulfill({ status, json: { type: status === 200 ? "success" : "error", conversationId, message } });
  });
  await openChat(page);
  await send(page, "Consulta con UUID inválido");
  await dialog(page).getByText("Aviso", { exact: true }).waitFor();
  assert.equal(await dialog(page).getByText("Contenido con UUID inválido").count(), 0);
  await send(page, "Iniciar");
  await dialog(page).getByText("Primer resultado válido").waitFor();
  await send(page, "Verificar aislamiento");
  await dialog(page).getByText("Aviso", { exact: true }).nth(1).waitFor();
  assert.equal(await dialog(page).getByText("Contenido de otra conversación").count(), 0);
  await send(page, "Seguimiento vencido");
  await dialog(page).getByText(/La conversación anterior ha finalizado/).waitFor();
  assert.equal(payloads.length, 4);
  assert.equal(await dialog(page).getByText("Primer resultado válido").count(), 0);
  assert.equal(await dialog(page).getByText("Aviso", { exact: true }).count(), 0);
  assert.equal(await dialog(page).getByText(welcome, { exact: true }).count(), 1);
  await dialog(page).getByRole("button", { name: "Pedidos recientes" }).waitFor();
  assert.equal(await questionBox(page).inputValue(), "");
  await send(page, "Inicio explícito");
  await dialog(page).getByText("Resultado de la conversación nueva").waitFor();
  assert.deepEqual(payloads.map(({ conversationId }) => conversationId), [null, null, firstId, firstId, null]);
});

test("usa el JWT de origen al cerrar sesión y un 401 tardío no afecta a la cuenta nueva", async (t) => {
  const page = await openPage(t);
  let deleteRoute;
  await page.route(endpoint, (route) => route.fulfill({
    json: { type: "success", message: "Respuesta de la sesión inicial.", conversationId: firstId },
  }));
  await page.route(endEndpoint, (route) => { deleteRoute = route; });
  await openChat(page);
  await send(page, "Consulta inicial");
  await dialog(page).getByText("Respuesta de la sesión inicial.").waitFor();

  const pending = page.waitForRequest(endEndpoint);
  await page.evaluate(() => {
    window.logoutChatbot();
    window.replaceChatbotToken();
    window.setChatbotSession("usuario-nuevo:rol-a");
  });
  const request = await pending;
  assert.equal(request.headers().authorization, "Bearer fixture-original");
  await openChat(page);
  await assertNewConversation(page);
  const response = page.waitForResponse(endEndpoint);
  await deleteRoute.fulfill({ status: 401, json: { error: { code: "TOKEN_EXPIRADO" } } });
  await response;
  assert.equal(await page.evaluate(() => localStorage.getItem("sivpro.token.v1")), "fixture-replacement");
  assert.equal(await page.evaluate(() => window.chatbotAuthFailures), undefined);
});

test("filtra sugerencias por permiso activo y deja seis inicialmente visibles", async (t) => {
  const page = await openPage(t);
  await openChat(page);
  const panel = dialog(page);
  await panel.getByRole("button", { name: "Pedidos recientes" }).waitFor();
  assert.equal(await panel.getByRole("button", { name: "Pedidos y clientes" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Producción de hoy" }).count(), 0);

  await page.evaluate(() => window.setChatbotAccess({
    "Ventas::Ventas": ["Ver"],
    "Ventas::Clientes": ["Ver"],
    "Producción::Orden de Producción": ["Ver"],
    "Compras::Compra": ["Ver"],
    "Compras::Insumos": ["Ver"],
    "Compras::Proveedores": ["Crear"],
  }));
  const suggestions = panel.getByRole("region", { name: "¿Qué deseas consultar?" });
  await panel.getByRole("button", { name: "Producción de hoy" }).waitFor();
  assert.equal(await suggestions.locator("button").count(), 7);
  await suggestions.getByRole("button", { name: "Más sugerencias" }).click();
  await panel.getByRole("button", { name: "Pedidos y clientes" }).waitFor();
  assert.equal(await panel.getByRole("button", { name: "Ventas de hoy" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Proveedores activos" }).count(), 0);
  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver"] }));
  await panel.getByRole("button", { name: "Ventas de hoy" }).waitFor();
  assert.equal(await panel.getByRole("button", { name: "Producción de hoy" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Pedidos y clientes" }).count(), 0);
});

test("mantiene visible el campo cuando el teclado reduce el área visible", async (t) => {
  const page = await openPage(t, { width: 390, height: 844 });
  await openChat(page);
  const input = questionBox(page);
  await input.focus();
  await page.evaluate(() => {
    Object.defineProperties(visualViewport, {
      height: { configurable: true, value: 390 },
      offsetTop: { configurable: true, value: 20 },
    });
    visualViewport.dispatchEvent(new Event("resize"));
  });

  const visible = await dialog(page).evaluate((panel) => {
    const rect = panel.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, keyboard: panel.hasAttribute("data-keyboard") };
  });
  assert.equal(visible.keyboard, true);
  assert.ok(visible.top >= 20 && visible.bottom <= 410);
  await page.evaluate(() => {
    delete visualViewport.height;
    delete visualViewport.offsetTop;
    visualViewport.dispatchEvent(new Event("resize"));
  });
  assert.equal(await dialog(page).getAttribute("data-keyboard"), null);
});


const proposalBase = "**/api/chatbot/conversaciones/" + firstId + "/propuestas/";
const preparation = "**/api/chatbot/pedidos/propuestas";
const proposalOne = "c3333333-3333-4333-8333-333333333333";
const proposalTwo = "d4444444-4444-4444-8444-444444444444";

function preview(proposalId = proposalOne, expiresAt = new Date(Date.now() + 60_000).toISOString()) {
  return {
    estado: "validada", proposalId, expiresAt, creadaEn: new Date().toISOString(),
    cliente: { id: 123, nombre: "Cliente de prueba" },
    lineas: [{ producto: "Pizza de prueba", cantidad: 2, tamano: "Mediana", precio: 15000, subtotal: 30000 }],
    total: 30000, metodoSolicitado: "Efectivo",
  };
}

async function ordersPage(t, viewport) {
  const page = await openPage(t, viewport);
  await openChat(page);
  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver", "Crear"] }));
  await dialog(page).getByRole("button", { name: "Preparar un pedido" }).waitFor();
  return page;
}

const orderResponse = (route, data, withConversation = true) => route.fulfill({
  json: {
    type: data.estado === "borrador" ? "clarification" : "success",
    message: "Resultado de preparación", data,
    ...(withConversation ? { conversationId: firstId } : {}),
  },
});

test("continúa un borrador nuevo y elige únicamente alternativas vigentes", async (t) => {
  const page = await ordersPage(t, { width: 320, height: 568 });
  const panel = dialog(page);
  const turns = [];
  await page.route(endpoint, (route) => {
    turns.push(route.request().postDataJSON());
    return orderResponse(route, turns.length === 1
      ? { estado: "borrador", campos: ["pago"] }
      : { estado: "borrador", campos: ["productos"], alternativas: ["Pizza de prueba"] });
  });
  await page.route(preparation, (route) => {
    turns.push(route.request().postDataJSON());
    return orderResponse(route, turns.length === 3
      ? { estado: "borrador", campos: ["cliente"], alternativas: [
        { id: 123, nombre: "Cliente de prueba", telefono: "PRIVADO" },
        { id: 456, nombre: "Cliente de prueba" },
      ] }
      : { ...preview(), horaRecogida: "19:00:00" }, false);
  });

  await send(page, "Prepara un pedido de dos pizzas medianas");
  await panel.getByText("Pendiente: Método de pago").waitFor();
  await send(page, "Efectivo");
  const product = panel.getByRole("button", { name: "Pizza de prueba", exact: true });
  await product.click();
  const customer = panel.getByRole("button", { name: "Cliente de prueba · Cliente #123" });
  await customer.waitFor();
  assert.equal(await product.isDisabled(), true);
  assert.equal(await panel.getByText("PRIVADO").count(), 0);
  await customer.click();
  await panel.getByRole("region", { name: "Resumen del pedido" }).waitFor();
  await panel.getByText("Recogida hoy a las 19:00").waitFor();
  assert.equal(await customer.isDisabled(), true);
  assert.deepEqual(turns.map(({ conversationId }) => conversationId), [null, firstId, firstId, firstId]);
  assert.deepEqual(turns.slice(2).map(({ question }) => question), ["Elige Pizza de prueba", "cliente #123"]);
  const overflow = await panel.getByRole("region", { name: "Conversación con el asistente" })
    .evaluate((element) => element.scrollWidth > element.clientWidth);
  assert.equal(overflow, false);
});

test("reemplaza la propuesta al editar y cancela únicamente la versión vigente", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  let turns = 0;
  let cancelled = 0;
  await page.route(endpoint, (route) => orderResponse(route, preview(++turns === 1 ? proposalOne : proposalTwo)));
  await page.route(proposalBase + proposalTwo, (route) => {
    assert.equal(route.request().method(), "DELETE");
    cancelled++;
    return route.fulfill({ status: 204 });
  });

  await send(page, "Prepara el pedido");
  await panel.getByRole("button", { name: "Modificar" }).click();
  assert.equal(await questionBox(page).evaluate((node) => node === document.activeElement), true);
  await send(page, "Mejor que sean tres");
  await panel.getByText(/Reemplazada · Vigencia/).waitFor();
  assert.equal(await panel.getByRole("button", { name: "Confirmar pedido" }).count(), 1);
  await panel.getByRole("button", { name: "Cancelar", exact: true }).click();
  await panel.getByText("La propuesta fue cancelada.").waitFor();
  assert.equal(cancelled, 1);
  assert.equal(await panel.getByRole("button", { name: "Confirmar pedido" }).count(), 0);
});

test("conserva la clave de idempotencia tras un resultado desconocido y valida el recibo", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  const calls = [];
  let writes = 0;
  await page.route(endpoint, (route) => orderResponse(route, preview()));
  await page.route(proposalBase + proposalOne + "/confirmacion", (route) => {
    const request = route.request();
    const method = request.method();
    calls.push({ method, key: request.headers()["idempotency-key"] });
    if (method === "GET") return route.fulfill({ status: 404, json: { type: "error" } });
    assert.deepEqual(request.postDataJSON(), { confirmar: true });
    if (++writes === 1) return route.fulfill({ status: 503 });
    return route.fulfill({ status: 200, json: {
      type: "success", message: "Recibo", data: {
        conversationId: firstId, proposalId: proposalOne, ventaId: 456,
        estado: "Por verificar", modalidad: "recogida", horaRecogida: "10:25:00",
        total: 30000, pago: { metodo: "Efectivo", estado: "Pendiente", recibido: 0 },
      },
    } });
  });

  await send(page, "Prepara el pedido");
  const confirm = panel.getByRole("button", { name: "Confirmar pedido" });
  await confirm.evaluate((button) => { button.click(); button.click(); });
  await panel.getByText("El resultado del registro aún no está confirmado.", { exact: false }).waitFor();
  assert.equal(await panel.getByRole("region", { name: "Pedido registrado" }).count(), 0);
  await panel.getByRole("button", { name: "Reintentar confirmación" }).click();
  await panel.getByRole("heading", { name: "Pedido registrado #456" }).waitFor();
  assert.deepEqual(calls.map(({ method }) => method), ["POST", "GET", "POST"]);
  assert.match(calls[0].key, /^[0-9a-f-]{36}$/);
  assert.equal(new Set(calls.map(({ key }) => key)).size, 1);
  assert.equal(await confirm.count(), 0);
  await panel.getByText("Pago: Efectivo · Pendiente").waitFor();
});

test("desactiva una tarjeta expirada y bloquea acciones sin permiso de creación", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  let turns = 0;
  await page.route(endpoint, (route) => orderResponse(route, ++turns === 1
    ? preview(proposalOne, new Date(Date.now() - 1000).toISOString()) : preview(proposalTwo)));
  await send(page, "Prepara el pedido");
  await panel.getByText(/Expirada · Vigencia/).waitFor();
  assert.equal(await panel.getByRole("button", { name: "Confirmar pedido" }).count(), 0);
  await send(page, "Prepara otro pedido");
  const confirm = panel.getByRole("button", { name: "Confirmar pedido" });
  await confirm.waitFor();
  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver"] }));
  await confirm.waitFor({ state: "detached" });
});

test("recupera el recibo de la misma sesión después de cerrar y rechaza un recibo ajeno", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  const keys = [];
  let reads = 0;
  await page.route(endpoint, (route) => orderResponse(route, preview()));
  await page.route(proposalBase + proposalOne + "/confirmacion", (route) => {
    const request = route.request();
    keys.push(request.headers()["idempotency-key"]);
    if (request.method() === "POST") return route.fulfill({ status: 504 });
    return route.fulfill({ json: {
      type: "success", message: "Recibo", data: {
        conversationId: ++reads === 1 ? secondId : firstId, proposalId: proposalOne, ventaId: 456,
        estado: "Por verificar", modalidad: "recogida", horaRecogida: "10:25:00",
        total: 30000, pago: { metodo: "Efectivo", estado: "Pendiente", recibido: 0 },
      },
    } });
  });

  await send(page, "Prepara el pedido");
  await panel.getByRole("button", { name: "Confirmar pedido" }).click();
  await panel.getByText("El resultado del registro aún no está confirmado.", { exact: false }).waitFor();
  assert.equal(await panel.getByRole("region", { name: "Pedido registrado" }).count(), 0);
  await panel.getByRole("button", { name: "Cerrar conversación" }).click();
  await page.evaluate(() => window.setChatbotSession("usuario-a:rol-a", false));
  await page.getByRole("button", { name: /asistente virtual/i }).waitFor({ state: "hidden" });
  await page.evaluate(() => window.setChatbotSession("usuario-a:rol-a", true));
  await openChat(page);
  assert.equal(await panel.getByRole("region", { name: "Resumen del pedido" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Reintentar confirmación" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Preparar un pedido" }).count(), 0);
  assert.equal(await questionBox(page).isEditable(), false);
  await panel.getByRole("button", { name: "Comprobar resultado" }).click();
  await panel.getByRole("heading", { name: "Pedido registrado #456" }).waitFor();
  assert.equal(await questionBox(page).isEditable(), true);
  assert.equal(keys.length, 3);
  assert.equal(new Set(keys).size, 1);
});

test("invalida una cotización cuando cambian el precio o la disponibilidad", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  let requests = 0;
  await page.route(endpoint, (route) => orderResponse(route, preview()));
  await page.route(proposalBase + proposalOne + "/confirmacion", (route) => {
    requests++;
    assert.equal(route.request().method(), "POST");
    return route.fulfill({ status: 409, json: {
      type: "error", message: "Cambiaron los datos comerciales",
      error: { statusCode: 409, code: "PROPUESTA_DESACTUALIZADA" },
    } });
  });
  await send(page, "Prepara el pedido");
  await panel.getByRole("button", { name: "Confirmar pedido" }).click();
  await panel.getByText("La disponibilidad o los precios cambiaron. Prepara otra propuesta.").waitFor();
  assert.equal(requests, 1);
  assert.equal(await panel.getByRole("button", { name: "Confirmar pedido" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Reintentar confirmación" }).count(), 0);
});

test("presenta resultados estructurados y envía sugerencias vigentes en el mismo hilo", async (t) => {
  const page = await openPage(t);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: async (text) => { window.copiedChatbotText = text; } },
  }));
  const requests = [];
  const day = { desde: "2026-12-02", hasta: "2026-12-02" };
  const prior = { desde: "2026-12-01", hasta: "2026-12-01" };
  await page.route(endpoint, (route) => {
    requests.push(route.request().postDataJSON());
    const data = requests.length === 1 ? {
      indicadores: [{ id: "total", etiqueta: "Ventas totales", valor: "8000.00",
        moneda: "COP", unidad: "moneda", definicion: "Ventas completadas", periodo: day }],
      comparacion: { periodos: [day, prior], valores: ["8000.00", "0.00"], moneda: "COP",
        unidad: "moneda", estado: "disponible", mismaDuracion: true, diferencia: "8000.00",
        variacionPorcentual: null },
      tabla: { columnas: [{ id: "producto", etiqueta: "Producto", tipo: "texto" }],
        filas: [["Bebida <b>grande</b>"]], limite: 20 },
      sugerencias: [{ etiqueta: "Ver evolución", pregunta: "Muestra las ventas por día" },
        { etiqueta: "Duplicada", pregunta: "Muestra las ventas por día" }],
      interno: "informacion-interna-del-servidor",
    } : {
      rows: [{ fecha: "2026-12-02", cantidad: 2, total: "8000.00" }],
      tabla: { columnas: [
        { id: "fecha", etiqueta: "Fecha", tipo: "texto" },
        { id: "cantidad", etiqueta: "Cantidad", tipo: "numero" },
        { id: "total", etiqueta: "Total", tipo: "decimal", moneda: "COP" },
      ], filas: [["2026-12-02", 2, "8000.00"]], limite: 20 },
      serie: { id: "ventas_completadas", granularidad: "dia", moneda: "COP", periodo: day,
        puntos: [{ fecha: "2026-12-02", cantidad: 2, total: "8000.00" }] },
    };
    return route.fulfill({ json: { type: "success", message: "Resultado de ventas", conversationId: firstId, data } });
  });
  await openChat(page);
  await send(page, "Resultados de ventas");
  const panel = dialog(page);
  await panel.getByText("Ventas totales", { exact: true }).waitFor();
  await panel.getByRole("cell", { name: "Bebida <b>grande</b>", exact: true }).waitFor();
  await panel.getByRole("region", { name: "Comparación" }).getByText("No disponible porque el segundo periodo tiene valor cero.", { exact: true }).waitFor();
  await panel.getByRole("button", { name: "Copiar respuesta" }).click();
  await panel.getByText("Respuesta copiada.").waitFor();
  const copied = await page.evaluate(() => window.copiedChatbotText);
  assert.match(copied, /Bebida <b>grande<\/b>/);
  assert.doesNotMatch(copied, /informacion-interna|fixture-original|Ver evolución/);
  assert.equal(await panel.getByRole("button", { name: "Duplicada" }).count(), 0);
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await panel.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "resultados-sivpro-escritorio.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "resultados-sivpro-movil.png") });
  }
  const followUp = panel.getByRole("button", { name: "Ver evolución" });
  await followUp.focus();
  await followUp.press("Enter");
  assert.equal(await questionBox(page).evaluate((node) => node === document.activeElement), true);
  const series = panel.getByRole("region", { name: "Serie de ventas" });
  await series.getByText(/2 ventas/).waitFor();
  assert.equal(await panel.getByRole("table", { name: "Resultados" }).count(), 1);
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await series.scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-serie-movil.png") });
  }
  assert.equal(await panel.getByRole("button", { name: "Ver evolución" }).count(), 0);
  assert.deepEqual(requests[1], { question: "Muestra las ventas por día", conversationId: firstId, context: [] });

  for (const [width, height] of [[320, 568], [360, 800], [360, 640], [375, 667], [390, 844], [414, 896],
    [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const panelBounds = await panel.boundingBox();
    const inputBounds = await questionBox(page).boundingBox();
    assert.ok(panelBounds.x >= 0 && panelBounds.x + panelBounds.width <= width + 1);
    assert.ok(inputBounds.y >= 0 && inputBounds.y + inputBounds.height <= height + 1);
    for (const name of ["Resultados", "Comparación", "Serie de ventas"]) {
      const block = panel.getByLabel(name, { exact: true });
      assert.ok(await block.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), name);
    }
  }
});

test("mantiene el texto cuando los bloques aditivos son inválidos", async (t) => {
  const page = await openPage(t);
  await page.route(endpoint, (route) => route.fulfill({ json: {
    type: "success", message: "Respuesta legada", conversationId: firstId,
    data: { tabla: { columnas: [{ id: "total", etiqueta: "Total", tipo: "decimal" }],
      filas: [[{ privado: "valor interno" }]], limite: 20 },
    indicadores: [{ etiqueta: "Indicador inválido", valor: { secreto: true } }],
    sugerencias: [{ etiqueta: "Excesiva", pregunta: "x".repeat(501) }],
    comparacion: { periodos: [], valores: [] }, serie: { puntos: [{ fecha: "2026-02-30" }] } },
  } }));
  await openChat(page);
  await send(page, "Ver ventas");
  const panel = dialog(page);
  await panel.getByText("Respuesta legada", { exact: true }).waitFor();
  assert.equal(await panel.getByRole("table").count(), 0);
  assert.equal(await panel.getByRole("region", { name: "Comparación" }).count(), 0);
  assert.equal(await panel.getByRole("region", { name: "Serie de ventas" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Excesiva" }).count(), 0);
  assert.equal(await panel.getByText(/Indicador inválido|valor interno/).count(), 0);
});

test("deduplica filas del contrato y conserva el texto legado y los periodos desiguales", async (t) => {
  const page = await openPage(t);
  const panel = dialog(page);
  let turn = 0;
  const periodos = [{ desde: "2026-12-01", hasta: "2026-12-02" }, { desde: "2026-11-30", hasta: "2026-11-30" }];
  const rows = [{ estado: "En espera", cantidad: 0 }, { estado: "Por entregar", cantidad: 2 }];
  const result = {
    columnas: [{ id: "estado", etiqueta: "Estado", tipo: "texto" }, { id: "cantidad", etiqueta: "Cantidad", tipo: "numero" }],
    filas: [["En espera", 0], ["Por entregar", 2]],
    limite: 20,
  };
  const comparison = {
    periodos, valores: ["8000", "2000"], unidad: "moneda", moneda: "COP", mismaDuracion: false,
    estado: "disponible", diferencia: "6000", variacionPorcentual: null,
  };
  const legacyRows = "Registro original uno con contexto\nRegistro original dos con contexto";
  const responses = [
    { type: "success", message: "Consulta estructurada\n\n" + legacyRows, data: { tabla: result, rows, comparacion: comparison } },
    { type: "success", message: "Consulta legada\n\nPrimer registro legado\nSegundo registro legado", data: { rows } },
    { type: "empty", message: "Consulta sin actividad", data: { comparacion: {
      ...comparison, estado: "sin_datos", valores: [null, "0"], diferencia: null,
    } } },
  ];
  await page.route(endpoint, (route) => route.fulfill({ json: { conversationId: firstId, ...responses[turn++] } }));
  await openChat(page);
  await send(page, "Compara los periodos");
  const comparisonBlock = panel.getByRole("region", { name: "Comparación" }).first();
  await comparisonBlock.getByText("No disponible porque los periodos tienen distinta duración.").waitFor();
  assert.doesNotMatch(await comparisonBlock.innerText(), /Infinity|NaN|0\s+%/);
  const table = panel.getByRole("table", { name: "Resultados" });
  assert.equal(await table.evaluate((node) => getComputedStyle(node).display), "table");
  assert.equal(await table.locator("caption").evaluate((node) => getComputedStyle(node).display), "table-caption");
  const zero = table.getByRole("cell", { name: "0", exact: true });
  assert.equal(await zero.getAttribute("headers"), await table.getByRole("columnheader", { name: "Cantidad" }).getAttribute("id"));
  const original = panel.getByText("Registro original uno con contexto", { exact: true });
  assert.equal(await original.isVisible(), false);
  const detail = panel.getByText("Ver detalle del asistente", { exact: true });
  await detail.focus();
  await detail.press("Enter");
  await original.waitFor();
  await detail.press("Enter");
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await table.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-comparacion-tabla.png") });
  }
  await send(page, "Ver la respuesta anterior");
  const log = panel.getByRole("log");
  await log.getByRole("listitem").filter({ hasText: "Primer registro legado" }).waitFor();
  await send(page, "Consulta sin actividad");
  const empty = panel.getByRole("region", { name: "Comparación" }).last();
  await empty.getByText("Sin dato", { exact: true }).waitFor();
  await empty.getByText("No hay datos suficientes para comparar.", { exact: false }).waitFor();
  assert.match(await empty.innerText(), /\$\s*0/);
});

test("la tabla extensa conserva veinte filas, dieciséis columnas y la hora del servicio", async (t) => {
  const page = await openPage(t, { width: 320, height: 568 });
  const panel = dialog(page);
  const columns = [{ id: "horaRecogida", etiqueta: "Hora de recogida", tipo: "texto" },
    ...Array.from({ length: 15 }, (_, index) => ({ id: "col_" + index, etiqueta: "Columna " + (index + 2), tipo: "texto" }))];
  const rows = Array.from({ length: 20 }, (_, row) => [row === 0 ? "19:00:00" : null,
    ...Array.from({ length: 15 }, (_, col) => row === 19 && col === 14 ? "Último campo" : null)]);
  await page.route(endpoint, (route) => route.fulfill({ json: {
    conversationId: firstId, type: "success", message: "Horarios de recogida",
    data: { tabla: { columnas: columns, filas: rows, limite: 20 } },
  } }));
  await openChat(page);
  await send(page, "Horarios de recogida");
  const table = panel.getByRole("table", { name: "Resultados" });
  await table.getByRole("cell", { name: "Último campo", exact: true }).waitFor();
  assert.equal(await table.getByRole("columnheader").count(), 16);
  assert.equal(await table.getByRole("cell").count(), 320);
  assert.equal(await table.locator('time[datetime="19:00:00"]').innerText(), "19:00");
  assert.equal(await table.evaluate((node) => getComputedStyle(node).display), "block");
  const chat = panel.getByRole("region", { name: "Conversación con el asistente" });
  assert.ok(await chat.evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
});

test("sustituye alternativas por línea y conserva el borrador tras una consulta intermedia", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  const adminTurns = [];
  const selections = [];
  let confirmationKey;
  await page.route(endpoint, (route) => {
    adminTurns.push(route.request().postDataJSON());
    if (adminTurns.length === 1) {
      return orderResponse(route, { estado: "borrador", campos: ["productos"], alternativas: ["Pizza de prueba"] });
    }
    return route.fulfill({ json: { conversationId: firstId, type: "success", message: "Ventas consultadas" } });
  });
  await page.route(preparation, (route) => {
    selections.push(route.request().postDataJSON());
    return orderResponse(route, selections.length === 1
      ? { estado: "borrador", campos: ["productos"], alternativas: ["Bebida de prueba"] }
      : { ...preview(), horaRecogida: "15:40:00", lineas: [...preview().lineas,
        { producto: "Bebida de prueba", cantidad: 1, tamano: null, precio: 4000, subtotal: 4000 }],
        total: 34000 }, false);
  });
  await page.route(proposalBase + proposalOne + "/confirmacion", (route) => {
    confirmationKey = route.request().headers()["idempotency-key"];
    assert.deepEqual(route.request().postDataJSON(), { confirmar: true });
    return route.fulfill({ status: 200, json: { type: "success", message: "Pedido registrado", data: {
      conversationId: firstId, proposalId: proposalOne, ventaId: 28, estado: "Por verificar", modalidad: "recogida",
      total: 34000, horaRecogida: "15:40:00", pago: { metodo: "Efectivo", estado: "Pendiente", recibido: 0 },
    } } });
  });
  await send(page, "Una bebida y dos pizzas para recoger dentro de dos horas");
  const pizza = panel.getByRole("button", { name: "Pizza de prueba", exact: true });
  await pizza.click();
  const bebida = panel.getByRole("button", { name: "Bebida de prueba", exact: true });
  await bebida.waitFor();
  assert.equal(await pizza.isDisabled(), true);
  await send(page, "Consulta de ventas");
  await panel.getByText("Ventas consultadas").waitFor();
  await bebida.click();
  const proposal = panel.getByRole("region", { name: "Resumen del pedido" });
  await proposal.getByText("2 × Pizza de prueba · Mediana").waitFor();
  await proposal.getByText("1 × Bebida de prueba").waitFor();
  assert.equal(await proposal.locator('time[datetime="15:40:00"]').innerText(), "15:40");
  assert.deepEqual(selections, [
    { question: "Elige Pizza de prueba", conversationId: firstId },
    { question: "Elige Bebida de prueba", conversationId: firstId },
  ]);
  assert.equal(adminTurns[1].conversationId, firstId);
  assert.equal(confirmationKey, undefined);
  await proposal.getByRole("button", { name: "Confirmar pedido" }).click();
  const receipt = panel.getByRole("region", { name: "Pedido registrado" });
  await receipt.getByText("Pedido registrado #28").waitFor();
  assert.equal(await receipt.locator('time[datetime="15:40:00"]').innerText(), "15:40");
  assert.match(confirmationKey, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});

test("captura la correlación HTTP en memoria y mantiene el mensaje técnico fuera de la conversación", async (t) => {
  const page = await openPage(t);
  const requestId = "e5555555-5555-4555-8555-555555555555";
  await page.route(endpoint, (route) => route.fulfill({ status: 503, headers: { "X-Request-Id": requestId },
    json: { type: "error", message: "Detalle interno de infraestructura." } }));
  const failure = await page.evaluate(async () => {
    const { sendChatbotQuestion } = await import("/src/features/chatbot/services/chatbotApi.ts");
    try {
      await sendChatbotQuestion({ question: "Consulta", conversationId: null, context: [] }, "fixture-original",
        new AbortController().signal);
    } catch (error) {
      return { requestId: error.requestId, status: error.status };
    }
  });
  assert.deepEqual(failure, { requestId, status: 503 });
  await openChat(page);
  await send(page, "Consulta con fallo");
  const panel = dialog(page);
  await panel.getByText("Aviso", { exact: true }).waitFor();
  await panel.getByText(/servicio no disponible|asistente no está disponible/).waitFor();
  assert.equal(await panel.getByText(requestId, { exact: false }).count(), 0);
  assert.equal(await panel.getByText("Detalle interno de infraestructura.").count(), 0);
});

test("el asistente se descarga al habilitar su acceso y conserva la navegación por teclado", async (t) => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  t.after(() => page.close());
  await page.addInitScript(() => { window.chatbotStartsUnauthorized = true; });
  const imports = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/components/Chatbot.tsx")) imports.push(request.url());
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "networkidle" });
  const launcher = page.getByRole("button", { name: "Abrir asistente" });
  assert.equal(await launcher.count(), 0);
  assert.equal(imports.length, 0);

  await page.evaluate(() => window.setChatbotSession("usuario-a:rol-a", true));
  await launcher.focus();
  await launcher.press("Space");
  const panel = dialog(page);
  const close = panel.getByRole("button", { name: "Cerrar conversación" });
  await panel.waitFor();
  assert.equal(imports.length, 1);
  assert.equal(await panel.evaluate((node) => node === document.activeElement), true);
  await page.keyboard.press("Tab");
  assert.equal(await close.evaluate((node) => node === document.activeElement), true);
  await page.keyboard.press("Tab");
  const transcript = panel.getByRole("region", { name: "Conversación con el asistente" });
  assert.equal(await transcript.evaluate((node) => node === document.activeElement), true);
  await page.keyboard.press("Shift+Tab");
  assert.equal(await close.evaluate((node) => node === document.activeElement), true);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "detached" });
  assert.equal(await launcher.evaluate((node) => node === document.activeElement), true);
});

test("un fallo de descarga del asistente deja disponible el panel", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/components/Chatbot.tsx", (route) => route.abort());
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "commit" });
  await page.getByRole("status").getByText(/No se pudo cargar el asistente/).waitFor();
  await page.evaluate(() => window.showAnotherModule());
  await page.getByText("otro módulo", { exact: true }).waitFor();
});

test("recupera con la identidad original tras desconexión, revocación y renovación del JWT", async (t) => {
  const page = await ordersPage(t);
  await page.setViewportSize({ width: 320, height: 568 });
  const panel = dialog(page);
  const identities = [];
  let questions = 0;
  await page.route(endpoint, (route) => {
    questions++;
    return orderResponse(route, preview());
  });
  await page.route(proposalBase + proposalOne + "/confirmacion", (route) => {
    const request = route.request();
    const { authorization, "idempotency-key": key } = request.headers();
    identities.push({ method: request.method(), url: request.url(), authorization, key });
    if (identities.length === 1) return route.abort("connectionreset");
    if (identities.length === 2) return route.fulfill({ status: 404, json: {
      type: "error", message: "Sin recibo", error: { code: "CONFIRMACION_SIN_RESULTADO" },
    } });
    if (identities.length === 3) return route.fulfill({ status: 403, json: { type: "error", message: "Permiso revocado" } });
    return route.fulfill({ status: 200, json: { type: "success", message: "Recibo", data: {
      conversationId: firstId, proposalId: proposalOne, ventaId: 456, estado: "Por verificar",
      modalidad: "recogida", horaRecogida: "19:00:00", total: 30000,
      pago: { metodo: "Efectivo", estado: "Pendiente", recibido: 0 },
    } } });
  });
  await send(page, "Prepara el pedido");
  const proposal = panel.getByRole("region", { name: "Resumen del pedido" });
  const confirm = proposal.getByRole("button", { name: "Confirmar pedido" });
  await confirm.focus();
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await page.setViewportSize({ width: 390, height: 844 });
    await proposal.scrollIntoViewIfNeeded();
    await panel.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-propuesta-movil.png") });
    await page.setViewportSize({ width: 320, height: 568 });
  }
  await confirm.press("Space");
  await panel.getByText(/El recibo todavía no está disponible/).waitFor();
  await page.keyboard.press("Escape");
  await openChat(page);

  const recover = panel.getByRole("button", { name: "Comprobar resultado" });
  const controls = panel.getByRole("region", { name: "Resultado de la confirmación" });
  const bounds = await recover.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 568);
  assert.equal(await questionBox(page).isEditable(), false);
  assert.equal(await panel.getByRole("button", { name: "Reintentar confirmación" }).count(), 0);
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await page.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-recuperacion-320.png") });
  }
  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver"] }));
  await controls.getByText(/Necesitas permiso/).waitFor();
  assert.equal(await recover.isDisabled(), true);
  await questionBox(page).press("Enter");
  assert.equal(questions, 1);
  assert.equal(identities.length, 2);

  await page.evaluate(() => {
    window.replaceChatbotToken();
    window.setChatbotAccess({ "Ventas::Ventas": ["Ver", "Crear"] });
  });
  await recover.click();
  await panel.getByText(/Se necesitan permisos vigentes/).waitFor();
  assert.equal(await questionBox(page).isEditable(), false);
  await recover.click();
  const receipt = panel.getByRole("region", { name: "Pedido registrado" });
  await receipt.getByRole("heading", { name: "Pedido registrado #456" }).waitFor();
  assert.equal(await questionBox(page).isEditable(), true);
  assert.deepEqual(identities.map(({ method }) => method), ["POST", "GET", "GET", "GET"]);
  assert.equal(new Set(identities.map(({ key, url }) => key + url)).size, 1);
  assert.deepEqual(identities.map(({ authorization }) => authorization), [
    "Bearer fixture-original", "Bearer fixture-original", "Bearer fixture-replacement", "Bearer fixture-replacement",
  ]);
  if (process.env.SIVPRO_CHATBOT_SCREENSHOTS) {
    await receipt.scrollIntoViewIfNeeded();
    await page.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-recibo-320.png") });
  }
});

test("Axios lee X-Request-Id en HTTP real según la exposición CORS del servidor", async (t) => {
  const page = await openPage(t);
  const requestId = "e5555555-5555-4555-8555-555555555555";
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  let nextStatus = 200;
  let expose = true;
  const http = createHttpServer((request, response) => {
    if (request.headers.origin !== origin) {
      response.writeHead(403).end();
      return;
    }
    response.setHeader("Access-Control-Allow-Origin", origin);
    if (request.method === "OPTIONS") {
      response.setHeader("Access-Control-Allow-Methods", "POST");
      response.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
      response.writeHead(204).end();
      return;
    }
    if (expose) response.setHeader("Access-Control-Expose-Headers", "X-Request-Id");
    response.setHeader("X-Request-Id", requestId);
    response.setHeader("Content-Type", "application/json");
    response.writeHead(nextStatus).end(JSON.stringify(nextStatus === 200
      ? { type: "success", message: "Ventas consultadas", conversationId: firstId }
      : { type: "error", message: "Detalle técnico del servidor" }));
  }).listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => { http.close(resolve); http.closeAllConnections(); }));
  await once(http, "listening");
  const baseURL = "http://127.0.0.1:" + http.address().port + "/api";
  async function query() {
    return await page.evaluate(async (baseURL) => {
      const { default: api } = await import("/src/shared/services/api.ts");
      const { sendChatbotQuestion } = await import("/src/features/chatbot/services/chatbotApi.ts");
      api.defaults.baseURL = baseURL;
      try {
        return await sendChatbotQuestion({ question: "Consulta", conversationId: null, context: [] },
          "fixture-original", new AbortController().signal);
      } catch (error) {
        return { status: error.status, requestId: error.requestId, message: error.message };
      }
    }, baseURL);
  }

  assert.equal((await query()).requestId, requestId);
  nextStatus = 503;
  const failure = await query();
  assert.equal(failure.status, 503);
  assert.equal(failure.requestId, requestId);
  assert.doesNotMatch(failure.message, /Detalle técnico|e5555555/);
  expose = false;
  assert.equal((await query()).requestId, undefined);
});

test("conserva el contraste de los controles del asistente en temas claro y oscuro", async (t) => {
  const page = await ordersPage(t);
  const panel = dialog(page);
  await page.route(endpoint, (route) => orderResponse(route, preview()));
  await send(page, "Preparar pedido");
  const confirm = panel.getByRole("button", { name: "Confirmar pedido" });
  await confirm.waitFor();
  await questionBox(page).fill("Texto de prueba");
  const targets = [panel.locator("header"), page.getByRole("button", { name: "Cerrar asistente" }),
    panel.getByRole("button", { name: "Enviar pregunta" }), confirm];
  for (const dark of [false, true]) {
    await page.evaluate((value) => document.documentElement.classList.toggle("dark", value), dark);
    for (const target of targets) {
      const ratio = await target.evaluate((node) => {
        function luminance(cssColor) {
          const values = cssColor.match(/\d+(?:\.\d+)?/g).slice(0, 3).map((value) => Number(value) / 255);
          return values.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        }
        const style = getComputedStyle(node);
        const fg = luminance(style.color);
        const bg = luminance(style.backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      });
      assert.ok(ratio >= 4.5);
    }
  }
});

const reportMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const reportPath = "/api/chatbot/reportes/" + secondId;
const reportEndpoint = "**" + reportPath;
const reportName = "SIVPRO-Ventas-2026-12-03-b2222222.xlsx";

function readyReport(overrides = {}) {
  return {
    id: secondId, nombre: reportName, mime: reportMime, estado: "listo", descarga: reportPath,
    generadoEn: new Date(Date.now() - 1000).toISOString(), expiraEn: new Date(Date.now() + 300000).toISOString(),
    origen: "resultado_anterior", tamanoBytes: 20, registros: 0, truncado: false, limite: 250, ...overrides,
  };
}

const supplierGuide = {
  version: 1, modulo: "Proveedores", tipo: "procedimiento", menu: ["Compras", "Proveedores"],
  permisos: [["Compras", "Proveedores"], ["Compras", "Proveedores", "Crear"]],
  pasos: ["Abre Compras.", "Selecciona Proveedores.", "Abre el formulario de registro.", "Guarda la información."],
  camposObligatorios: ["Documento", "Nombre"], relaciones: ["Compras", "Órdenes de compra"],
  estados: ["Activo", "Inactivo"],
  accion: { tipo: "navegar", ruta: "/admin/suppliers", etiqueta: "Abrir Proveedores" },
};

const supplierRestriction = {
  version: 1, modulo: "Proveedores", operacion: "eliminar", autorizadoOperacion: false,
  permisos: [["Compras", "Proveedores", "Eliminar"]],
  condiciones: [{ id: "PROV-HISTORIAL", condicion: "El proveedor tiene compras asociadas.",
    explicacion: "SIVPRO conserva al proveedor cuando tiene historial de compras.",
    justificacion: "sin_justificacion_documentada", alternativas: ["Puedes desactivarlo si no tiene órdenes vigentes."] }],
  alternativas: ["Puedes desactivarlo si no tiene órdenes vigentes."],
};

test("presenta reportes vacíos, vence el botón y distingue el fallo de generación", async (t) => {
  const page = await openPage(t, { width: 320, height: 568 });
  await page.clock.install();
  const panel = dialog(page);
  const responses = [
    { status: 200, json: { type: "empty", message: "Ventas del periodo consultado. Sin registros.",
      conversationId: firstId, data: { reporte: readyReport({ truncado: true, tamanoBytes: "incorrecto" }) } } },
    { status: 503, json: { type: "error", message: "El servidor no pudo generar el Excel.",
      error: { code: "REPORTE_GENERACION" } } },
  ];
  await page.route(endpoint, (route) => route.fulfill(responses.shift()));
  let downloads = 0;
  await page.route(reportEndpoint, (route) => { downloads++; return route.abort(); });
  await openChat(page);
  await send(page, "Genérame un Excel de ventas");
  const report = panel.getByRole("region", { name: "Reporte Excel" });
  await report.getByText(reportName).waitFor();
  await report.getByText("0 registros de detalle", { exact: true }).waitFor();
  await report.getByText(/límite de 250 filas/).waitFor();
  assert.equal(await report.getByText(/bytes/).count(), 0);
  await page.clock.fastForward(301000);
  await report.getByRole("status").getByText(/Reporte expirado/).waitFor();
  assert.equal(await report.getByRole("button", { name: "Descargar Excel" }).count(), 0);
  assert.equal(downloads, 0);
  await send(page, "Genérame un Excel nuevo");
  await panel.getByText("Error de generación", { exact: true }).waitFor();
  await panel.getByText("El servidor no pudo generar el Excel.", { exact: true }).waitFor();
});

test("evita descargas duplicadas, cancela y distingue MIME, expiración y permiso revocado", async (t) => {
  const page = await openPage(t);
  const panel = dialog(page);
  // Los identificadores de cada reporte se renuevan al regenerar.
  const ids = [secondId, "c3333333-3333-4333-8333-333333333333", "d4444444-4444-4444-8444-444444444444"];
  await page.route(endpoint, (route) => {
    const id = ids.shift();
    return route.fulfill({ json: {
      type: "success", message: "Reporte preparado.", conversationId: firstId,
      data: { reporte: readyReport({ id, descarga: "/api/chatbot/reportes/" + id }) },
    } });
  });
  const calls = [];
  await page.route("**/api/chatbot/reportes/*", (route) => {
    calls.push(route.request());
    assert.equal(route.request().method(), "GET");
    assert.equal(route.request().headers().authorization, "Bearer fixture-original");
    assert.equal(new URL(route.request().url()).search, "");
    if (calls.length === 1) return;
    if (calls.length === 2) return route.fulfill({ status: 200, contentType: "text/html", body: "<html>Error</html>" });
    if (calls.length === 3) return route.fulfill({ status: 404, json: {
      type: "error", message: "El reporte ya no está disponible.", error: { code: "REPORTE_NO_DISPONIBLE" },
    } });
    return route.fulfill({ status: 403, json: {
      type: "error", message: "Cambió tu permiso de exportación.", error: { code: "REPORTE_PERMISO" },
    } });
  });
  await openChat(page);
  await send(page, "Excel de ventas");
  const report = panel.getByRole("region", { name: "Reporte Excel" });
  const download = report.getByRole("button", { name: "Descargar Excel" });
  await download.evaluate((button) => { button.click(); button.click(); });
  await report.getByText("Descargando archivo…").waitFor();
  const aborted = page.waitForEvent("requestfailed", (request) => request === calls[0]);
  await report.getByRole("button", { name: "Cancelar descarga" }).click();
  assert.match((await aborted).failure().errorText, /ABORTED/);
  assert.equal(calls.length, 1);
  await report.getByText(/Descarga cancelada/).waitFor();

  await download.click();
  await report.getByText(/archivo Excel válido/).waitFor();
  await download.click();
  await report.getByText(/Pide al asistente que genere un Excel nuevo/).waitFor();
  assert.equal(await download.count(), 0);

  await send(page, "Genérame el Excel nuevamente");
  const regenerated = panel.getByRole("region", { name: "Reporte Excel" }).last();
  await regenerated.getByRole("button", { name: "Descargar Excel" }).click();
  await regenerated.getByText(/Permisos insuficientes.*Cambió tu permiso de exportación/).waitFor();
  assert.equal(await regenerated.getByRole("button", { name: "Descargar Excel" }).count(), 0);
});

test("navega con permisos vigentes y conserva el historial, los seguimientos y las reglas", async (t) => {
  const page = await openPage(t);
  const panel = dialog(page);
  const requests = [];
  const access = { "Ventas::Ventas": ["Ver"], "Compras::Proveedores": ["Ver", "Crear", "Editar"] };
  await page.waitForFunction(() => typeof window.setChatbotAccess === "function");
  await page.evaluate((permissions) => window.setChatbotAccess(permissions), access);
  const responses = [
    { type: "success", message: "Ventas del periodo.", data: { sugerencias: [
      { etiqueta: "Generar Excel de estos resultados", pregunta: "Genérame un Excel de eso." },
    ] } },
    { type: "empty", message: "Reporte y guía del asistente.", data: { reporte: readyReport(), guia: supplierGuide } },
    { type: "success", message: "Instrucciones recibidas.\n" + supplierGuide.pasos.map((step, index) => (index + 1) + ". " + step).join("\n"),
      data: { guia: { ...supplierGuide, accion: undefined } } },
    { type: "success", message: supplierRestriction.condiciones[0].explicacion + "\n" + supplierRestriction.alternativas[0],
      data: { restriccion: supplierRestriction } },
    { type: "error", reason: "sin_permiso", message: "Falta el permiso de lectura.",
      data: { restriccion: { ...supplierRestriction, operacion: "acceso", alternativas: [] } } },
  ];
  await page.route(endpoint, (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { ...responses.shift(), conversationId: firstId } });
  });
  await openChat(page);
  await send(page, "¿Cuánto vendimos este mes?");
  await panel.getByRole("button", { name: "Generar Excel de estos resultados" }).press("Enter");
  const guide = panel.getByRole("region", { name: "Guía de Proveedores" }).first();
  const report = panel.getByRole("region", { name: "Reporte Excel" });
  await report.getByText(reportName).waitFor();
  await guide.getByText("Compras → Proveedores").waitFor();
  assert.equal(await guide.getByRole("listitem").count(), 4);
  await guide.getByText("Documento · Nombre").waitFor();
  const navigate = guide.getByRole("button", { name: "Abrir Proveedores" });
  await navigate.focus();
  assert.ok(await navigate.evaluate((el) => el.matches(":focus-visible")));
  await navigate.press("Enter");
  await page.waitForURL("**/admin/suppliers");
  await panel.getByText("Ventas del periodo.", { exact: true }).waitFor();

  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver"], "Compras::Proveedores": ["Ver"] }));
  await navigate.waitFor({ state: "detached" });
  await page.evaluate((permissions) => window.setChatbotAccess(permissions), access);
  await navigate.waitFor();
  await send(page, "¿Cómo funciona ese módulo?");
  await panel.getByText("Instrucciones recibidas.", { exact: true }).waitFor();
  assert.equal(await panel.getByText("Abre el formulario de registro.", { exact: true }).count(), 2);

  await send(page, "¿Por qué no puedo eliminar un proveedor?");
  const restriction = panel.getByRole("region", { name: "Restricción en Proveedores" }).first();
  await restriction.getByText(supplierRestriction.condiciones[0].condicion).waitFor();
  await restriction.getByText("Alternativas autorizadas", { exact: true }).waitFor();
  assert.equal(await panel.getByText(supplierRestriction.alternativas[0], { exact: true }).count(), 1);
  assert.equal(await panel.getByText("Aviso", { exact: true }).count(), 0);
  await page.evaluate(() => window.setChatbotAccess({ "Ventas::Ventas": ["Ver"] }));
  await restriction.getByText("Alternativas autorizadas", { exact: true }).waitFor({ state: "detached" });
  await send(page, "¿Por qué no puedo entrar?");
  await panel.getByText("Permisos insuficientes", { exact: true }).waitFor();

  for (const [width, height] of [[320, 568], [360, 800], [360, 640], [375, 667], [390, 844], [414, 896],
    [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const bounds = await panel.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
    const inputBounds = await questionBox(page).boundingBox();
    assert.ok(inputBounds.y + inputBounds.height <= height + 1);
    for (const block of [report, guide, restriction]) {
      assert.ok(await block.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    }
  }
  assert.deepEqual(requests.map(({ conversationId }) => conversationId), [null, firstId, firstId, firstId, firstId]);
  assert.equal(requests[1].question, "Genérame un Excel de eso.");
  assert.ok(requests.every(({ context }) => context.length === 0));
});

test("rechaza descargas y destinos ajenos al catálogo preservando el texto y los bloques válidos", async (t) => {
  const page = await openPage(t);
  const panel = dialog(page);
  await page.waitForFunction(() => typeof window.setChatbotAccess === "function");
  await page.evaluate(() => window.setChatbotAccess({
    "Ventas::Ventas": ["Ver"], "Compras::Proveedores": ["Ver", "Crear"], "Compras::Compra": ["Ver", "Crear"],
  }));
  const invalidRoutes = ["https://otro.example/admin/suppliers", "//otro.example", "javascript:alert(1)",
    "/admin/suppliers?accion=eliminar", "/admin/purchase-orders/4", "/admin/purchases/new", "/admin/p%72ofile"];
  let turn = 0;
  await page.route(endpoint, (route) => {
    const path = invalidRoutes[turn++];
    return route.fulfill({ json: {
      type: "success", conversationId: firstId, message: "Texto del servidor " + turn,
      data: { guia: { ...supplierGuide, accion: { ...supplierGuide.accion, ruta: path } },
        reporte: readyReport({ descarga: path }), restriccion: { ...supplierRestriction, condiciones: [42] } },
    } });
  });
  await openChat(page);
  for (const index of invalidRoutes.keys()) {
    await send(page, "Guía " + index);
    await panel.getByText("Texto del servidor " + (index + 1), { exact: true }).waitFor();
  }
  assert.equal(await panel.getByRole("region", { name: "Guía de Proveedores" }).count(), invalidRoutes.length);
  assert.equal(await panel.getByRole("region", { name: "Reporte Excel" }).count(), 0);
  assert.equal(await panel.getByRole("region", { name: "Restricción en Proveedores" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Abrir Proveedores" }).count(), 0);
  assert.equal(new URL(page.url()).pathname, "/");
});


const backendDirectory = process.env.SIVPRO_BACKEND_DIR;

test("descarga y abre el XLSX del backend en escritorio y móvil con JWT, navegación y reglas reales", {
  skip: !backendDirectory,
}, async (t) => {
  const frontend = server.resolvedUrls.local[0];
  const fixtureEnvironment = {
    FRONTEND_URL: new URL(frontend).origin,
    JWT_SECRET: "secreto-de-prueba-chatbot-local",
    CLOUDINARY_CLOUD_NAME: "sivpro-local-test",
    CLOUDINARY_API_KEY: "sivpro-local-test",
    CLOUDINARY_API_SECRET: "sivpro-local-test",
  };
  for (const [key, value] of Object.entries(fixtureEnvironment)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }

  const backendRequire = createRequire(resolve(backendDirectory, "package.json"));
  const jwt = backendRequire("jsonwebtoken").sign({ sub: "usuario-sintetico", tv: 0 }, process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "5m" });
  const ExcelJS = backendRequire("exceljs");
  const { pool } = await import(pathToFileURL(resolve(backendDirectory, "src/config/db.js")));
  let canExport = true;
  t.mock.method(pool, "query", async (sql, parameters) => {
    assert.match(sql.trim(), /^SELECT\b/i);
    if (/u\.token_version/.test(sql)) {
      assert.deepEqual(parameters, ["usuario-sintetico"]);
      return { rows: [{ id_usuario: parameters[0], nombre: "Sesión de prueba", estado: true, token_version: 0,
        id_rol: 1, rol: "Administrador", rol_estado: true }] };
    }
    if (/AS es_empleado/.test(sql)) return { rows: [{ id_rol: 1, nombre: "Administrador", es_empleado: false }] };
    if (/FROM tb_empleado e/.test(sql)) return { rows: [] };
    assert.match(sql, /FROM tb_roles_permiso/);
    return { rows: [
      { modulo: "Ventas", permiso: "Ventas", privilegio: "Ver" },
      ...(canExport ? [{ modulo: "Ventas", permiso: "Ventas", privilegio: "Descargar Excel" }] : []),
      { modulo: "Compras", permiso: "Proveedores", privilegio: "Ver" },
      { modulo: "Compras", permiso: "Proveedores", privilegio: "Editar" },
    ] };
  });
  t.mock.method(pool, "connect", async () => ({
    async query(sql, parameters) {
      if (!parameters) {
        assert.match(sql, /^(BEGIN READ ONLY|COMMIT|ROLLBACK|SET LOCAL)/);
        return { rows: [] };
      }
      assert.match(sql.trim(), /^WITH calendario/);
      assert.deepEqual(parameters, ["mes", "Completado"]);
      return { rows: [{ cantidad: 1, total: "28000", desde: "2026-12-01", hasta: "2026-12-03" }] };
    },
    release() {},
  }));
  const { default: app } = await import(pathToFileURL(resolve(backendDirectory, "src/app.js")));
  const backend = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((done) => {
    backend.close(done);
    backend.closeAllConnections();
  }));
  await once(backend, "listening");
  const apiBase = "http://127.0.0.1:" + backend.address().port + "/api";

  for (const mobile of [false, true]) {
    canExport = true;
    const layout = mobile ? "movil" : "escritorio";
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      isMobile: mobile, hasTouch: mobile,
    });
    t.after(() => page.close());
    await page.addInitScript(({ apiBase, jwt }) => {
      window.chatbotApiBase = apiBase;
      window.chatbotJwt = jwt;
      window.revokedReports = [];
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.revokeObjectURL = (url) => {
        window.revokedReports.push(url);
        revoke(url);
      };
    }, { apiBase, jwt });
    const calls = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url() === apiBase + "/chatbot/consulta") calls.push(request.postDataJSON());
    });
    await page.goto(frontend);
    await page.waitForFunction(() => typeof window.setChatbotAccess === "function");
    await page.evaluate(() => window.setChatbotAccess({
      "Ventas::Ventas": ["Ver", "Descargar Excel"], "Compras::Proveedores": ["Ver", "Editar"],
    }));
    await openChat(page);
    const panel = dialog(page);
    const capture = async (name, section) => {
      if (!process.env.SIVPRO_CHATBOT_SCREENSHOTS) return;
      await section.scrollIntoViewIfNeeded();
      await panel.screenshot({ path: resolve(process.env.SIVPRO_CHATBOT_SCREENSHOTS, "sivpro-" + name + "-" + layout + ".png") });
    };

    const firstResult = page.waitForResponse((response) => response.url() === apiBase + "/chatbot/consulta");
    await send(page, "¿Cuánto vendimos este mes?");
    const first = await (await firstResult).json();
    assert.equal(first.type, "success");
    await panel.getByRole("region", { name: "Indicadores" }).waitFor();

    const reportResult = page.waitForResponse((response) => response.url() === apiBase + "/chatbot/consulta");
    await send(page, "Genérame un Excel de eso.");
    const { data } = await (await reportResult).json();
    assert.equal(data.reporte.origen, "resultado_anterior");
    const report = panel.getByRole("region", { name: "Reporte Excel" });
    const button = report.getByRole("button", { name: "Descargar Excel" });
    await button.waitFor();
    assert.equal(await panel.getByText(data.reporte.nombre, { exact: false }).count(), 1);
    await capture("excel", report);
    await page.clock.install();
    const downloaded = page.waitForEvent("download");
    const httpDownload = page.waitForResponse((response) => response.url().endsWith(data.reporte.descarga));
    if (mobile) await button.tap();
    else await button.press("Enter");
    const response = await httpDownload;
    assert.equal(response.status(), 200);
    assert.equal((await response.request().allHeaders()).authorization, "Bearer " + jwt);
    assert.equal(response.headers()["content-type"], reportMime);
    assert.equal(response.headers()["content-disposition"], 'attachment; filename="' + data.reporte.nombre + '"');
    assert.match(response.headers()["x-request-id"], /^[a-f0-9-]{36}$/);
    assert.match(response.headers()["cache-control"], /no-store/);
    const file = await downloaded;
    assert.equal(file.suggestedFilename(), data.reporte.nombre);
    assert.equal(await file.failure(), null);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.length, data.reporte.tamanoBytes);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const summary = workbook.getWorksheet("Resumen").getSheetValues().flat().join(" ");
    assert.match(summary, /2026-12-01 a 2026-12-03/);
    assert.match(summary, /28000/);
    assert.ok(workbook.getWorksheet("Datos"));
    await report.getByText("Archivo recibido. Descarga iniciada.", { exact: true }).waitFor();
    await page.clock.fastForward(31000);
    assert.equal(await page.evaluate(() => window.revokedReports.length), 1);
    t.diagnostic(layout + ": " + file.suggestedFilename() + " · " + bytes.length + " bytes");

    canExport = false;
    await button.click();
    await report.getByText(/Permisos insuficientes/).waitFor();
    await send(page, "¿Dónde puedo ver esas ventas?");
    const guide = panel.getByRole("region", { name: "Guía de Ventas" }).first();
    await guide.getByRole("button", { name: "Abrir Ventas" }).click();
    await page.waitForURL("**/admin/sales");
    await send(page, "¿Cómo funciona ese módulo?");
    const procedure = panel.getByRole("region", { name: "Guía de Ventas" }).last();
    await procedure.getByRole("heading", { name: /Guía de uso/ }).waitFor();
    await capture("guia", procedure);

    await send(page, "¿Por qué no puedo eliminar una venta?");
    await panel.getByText(/No identifiqué una regla verificada/).waitFor();
    await send(page, "Me aparece que no puedo eliminar un proveedor porque tiene compras asociadas. ¿Por qué?");
    const restriction = panel.getByRole("region", { name: "Restricción en Proveedores" });
    await restriction.getByText(/Puedes desactivarlo si no tiene órdenes/).waitFor();
    await capture("restriccion", restriction);
    assert.deepEqual(calls.map(({ conversationId }) => conversationId), [null, ...Array(5).fill(first.conversationId)]);
    const closed = page.waitForResponse((response) => response.request().method() === "DELETE" &&
      response.url().endsWith("/conversaciones/" + first.conversationId));
    await panel.getByRole("button", { name: "Cerrar conversación" }).click();
    assert.equal((await closed).status(), 204);
    await page.close();
  }
});
