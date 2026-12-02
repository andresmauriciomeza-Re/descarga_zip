import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { resolve } from "node:path";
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
      import Chatbot from "/src/features/chatbot/components/Chatbot.tsx";
      import "/src/shared/styles/index.css";
      import { guardarToken, borrarToken } from "/src/shared/services/authService.ts";
      import { registrarManejadorCierreSesion } from "/src/shared/services/api.ts";

      guardarToken("fixture-original");
      registrarManejadorCierreSesion(() => {
        window.chatbotAuthFailures = (window.chatbotAuthFailures ?? 0) + 1;
      });

      function Fixture() {
        const [session, setSession] = useState({ key: "usuario-a:rol-a", authorized: true });
        const [module, setModule] = useState("inicio");
        const [access, setAccess] = useState({ "Ventas::Ventas": ["Ver"] });
        const closeRef = useRef(null);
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
          h(Chatbot, { isAuthorized: session.authorized, sessionKey: session.key, access, closeRef })
        );
      }

      createRoot(document.getElementById("root")).render(h(StrictMode, null, h(Fixture)));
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
      include: ["axios", "lucide-react", "react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"],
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

async function openPage(t, viewport = { width: 1366, height: 768 }) {
  const page = await browser.newPage({ viewport });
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
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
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
      : preview(), false);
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
  await openChat(page);
  assert.equal(await panel.getByRole("region", { name: "Resumen del pedido" }).count(), 0);
  assert.equal(await panel.getByRole("button", { name: "Reintentar confirmación" }).count(), 0);
  await panel.getByRole("button", { name: "Comprobar resultado" }).click();
  await panel.getByRole("heading", { name: "Pedido registrado #456" }).waitFor();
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
