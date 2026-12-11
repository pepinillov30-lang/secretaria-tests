#!/usr/bin/env node
/* Verificación compatibilidad v2/v3 con el Worker nuevo (DEVICE_IDS).
   Stubs de DOM en Node (sin navegador), ejecutando el código real de
   cada página, + Worker real con Gemini simulado.
   Cubre: UUID persistido, X-Device-Id en todas las llamadas salvo /salud,
   ID visible en Ajustes, cruce de ids, greps y raíz/site idénticas. */
"use strict";
const fs = require("fs");
const vm = require("vm");
const crypto = require("node:crypto");

const V3 = "/home/hatch/workspace/secretaria-v3";
const V2 = "/home/hatch/workspace/secretaria-demo";
const WORKER = V2 + "/worker/worker.js";

let passed = 0, failed = 0;
const fallos = [];
function check(nombre, cond, detalle) {
  if (cond) { passed++; console.log("PASS  " + nombre); }
  else { failed++; console.log("FAIL  " + nombre + (detalle ? " — " + detalle : "")); fallos.push(nombre); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= Stub de DOM (como verificacion-v4.js) ================= */
class FakeElement {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.children = [];
    this._listeners = {};
    this.style = {};
    this._clases = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => this._clases.add(x)),
      remove: (...c) => c.forEach((x) => this._clases.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this._clases.has(c)) { this._clases.delete(c); return false; }
          this._clases.add(c); return true;
        }
        if (force) this._clases.add(c); else this._clases.delete(c);
        return !!force;
      },
      contains: (c) => this._clases.has(c),
    };
    this.attributes = {};
    this.value = "";
    this.textContent = "";
    this.disabled = false;
    this.src = "";
    this.alt = "";
    this.files = [];
    this.selected = false;
    this.scrollTop = 0;
    this.id = "";
    this.dataset = {};
    this._scrolls = 0;
  }
  get className() { return [...this._clases].join(" "); }
  set className(v) { this._clases = new Set(String(v || "").split(/\s+/).filter(Boolean)); }
  addEventListener(t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
  removeEventListener() {}
  dispatch(t, ev) {
    const fns = this._listeners[t] || [];
    const e = Object.assign({ type: t, target: this, stopPropagation() {}, preventDefault() {} }, ev || {});
    fns.forEach((fn) => fn(e));
  }
  click() { this.dispatch("click"); }
  appendChild(c) { this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; }
  remove() {}
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  removeAttribute(k) { delete this.attributes[k]; }
  hasAttribute(k) { return k in this.attributes; }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  closest() { return null; }
  focus() {}
  select() {}
  scrollIntoView() { this._scrolls++; }
  getContext() { return null; }
}
Object.defineProperty(FakeElement.prototype, "innerHTML", {
  get() { return this._innerHTML; },
  set(v) { this._innerHTML = v; this.children = []; },
  configurable: true,
});

class ImageStub {
  constructor() { this.onload = null; this.onerror = null; this.width = 0; this.height = 0; }
  set src(v) { /* nunca carga en el stub */ }
}

function crearDocumento() {
  const elementosPorId = new Map();
  return {
    getElementById(id) {
      if (!elementosPorId.has(id)) {
        const el = new FakeElement("div");
        el.id = id;
        elementosPorId.set(id, el);
      }
      return elementosPorId.get(id);
    },
    createElement(tag) { return new FakeElement(tag); },
    body: new FakeElement("body"),
    addEventListener() {},
    querySelectorAll() { return []; },
  };
}
function crearLocalStorage(store) {
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

/* fetch stub de página: registra cabeceras de cada llamada */
function crearStubFetch(llamadas) {
  return function stubFetch(url, opts) {
    const headers = (opts && opts.headers) || {};
    llamadas.push({ url: String(url), headers });
    if (String(url).endsWith("/salud")) {
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, cerebro: true }) });
    }
    if (String(url).endsWith("/procesar2")) {
      return Promise.resolve({
        ok: true, status: 200,
        json: async () => ({ respuesta: "Respuesta de prueba para Juanfran.", nota: null, evento: null }),
      });
    }
    if (String(url).endsWith("/procesar")) {
      return Promise.resolve({
        ok: true, status: 200,
        json: async () => ({ intencion: "otro", respuesta: "Vale, Juanfran." }),
      });
    }
    if (String(url).endsWith("/voz")) {
      return Promise.resolve({ ok: false, status: 500, blob: async () => new Blob([]) });
    }
    if (String(url).endsWith("/live-token")) {
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ token: "token-xyz" }) });
    }
    return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
  };
}

function cargarPagina(rutaHtml, store) {
  const html = fs.readFileSync(rutaHtml, "utf-8");
  const scripts = html.match(/<script>/g) || [];
  const mScript = html.match(/<script>([\s\S]*)<\/script>/);
  if (!mScript) throw new Error("no hay <script> en " + rutaHtml);
  const llamadasFetch = [];
  const documentStub = crearDocumento();
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    document: documentStub,
    localStorage: crearLocalStorage(store),
    navigator: {},
    location: { href: "https://example.pages.dev/" },
    fetch: crearStubFetch(llamadasFetch),
    URL: { createObjectURL: () => "blob:fake", revokeObjectURL() {} },
    Blob: globalThis.Blob,
    Image: ImageStub,
    crypto,
    confirm: () => true,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(mScript[1], sandbox, { filename: rutaHtml });
  const hablado = [];
  sandbox.hablar = async (t) => { hablado.push(t); };
  return { html, sandbox, documentStub, llamadasFetch, hablado, numScripts: scripts.length };
}

/* ================= Worker real, Gemini simulado ================= */
function cargarWorker() {
  const src = fs.readFileSync(WORKER, "utf-8").replace("export default {", "module.exports = {");
  const moduleObj = { exports: {} };
  const stubGemini = async (url) => {
    if (String(url).includes("auth_tokens")) {
      return { ok: true, status: 200, json: async () => ({ name: "token-xyz" }), text: async () => "" };
    }
    if (String(url).includes("/models?")) {
      return { ok: true, status: 200, json: async () => ({ models: [{ name: "models/gemini-3.5-flash-lite" }] }), text: async () => "" };
    }
    return {
      ok: true, status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"intencion":"otro","respuesta":"Hola Juanfran, apuntado.","nota":null,"evento":null}' }] } }] }),
      text: async () => "",
    };
  };
  const wSandbox = {
    console, module: moduleObj, exports: moduleObj.exports,
    fetch: stubGemini, Request: globalThis.Request, Response: globalThis.Response,
    Headers: globalThis.Headers, URL: globalThis.URL,
    atob: globalThis.atob, btoa: globalThis.btoa,
  };
  vm.createContext(wSandbox);
  vm.runInContext(src, wSandbox, { filename: "worker.js" });
  return moduleObj.exports;
}

(async () => {
  const worker = cargarWorker();
  async function llamarWorker(env, path, opts) {
    const req = new Request("https://secretaria-api.pepinillo-v3-0.workers.dev" + path, opts || {});
    const res = await worker.fetch(req, env);
    let cuerpo = null;
    try { cuerpo = await res.json(); } catch (e) { /* voz/binario */ }
    return { status: res.status, headers: res.headers, cuerpo };
  }

  const idsPagina = {};

  for (const [etiqueta, dir, endpointPrincipal] of [["V3", V3, "/procesar2"], ["V2", V2, "/procesar"]]) {
    const store = new Map();
    let pagina;
    try {
      pagina = cargarPagina(dir + "/index.html", store);
    } catch (e) {
      check(etiqueta + ": la página carga sin errores en el stub", false, String(e && e.stack || e));
      continue;
    }
    check(etiqueta + ": la página carga sin errores en el stub", true);
    check(etiqueta + ": un solo <script> (extracción íntegra del JS)", pagina.numScripts === 1,
      "scripts=" + pagina.numScripts);
    await sleep(50); // deja resolver comprobarCerebro() del arranque
    const { sandbox, documentStub, llamadasFetch, hablado } = pagina;

    const id = store.get("secretaria_device_id");
    idsPagina[etiqueta] = id;
    check(etiqueta + ": genera y persiste secretaria_device_id en localStorage",
      typeof id === "string" && id.length > 10, "id=" + id);
    check(etiqueta + ": Ajustes muestra el ID",
      documentStub.getElementById("deviceIdTexto").textContent === id,
      "texto=" + documentStub.getElementById("deviceIdTexto").textContent);
    check(etiqueta + ": Ajustes trae «Pásame este código a Muse para activarlo»",
      pagina.html.indexOf("Pásame este código a Muse para activarlo") !== -1 &&
      pagina.html.indexOf('id="deviceIdTexto"') !== -1);

    // Persistencia: recarga con el mismo store y el ID no cambia.
    const pagina2 = cargarPagina(dir + "/index.html", store);
    await sleep(30);
    check(etiqueta + ": el ID persiste entre recargas (mismo localStorage)",
      store.get("secretaria_device_id") === id);

    // /salud del arranque NO lleva X-Device-Id.
    const salud = llamadasFetch.filter((c) => c.url.endsWith("/salud"));
    check(etiqueta + ": /salud NO lleva X-Device-Id",
      salud.length >= 1 && salud.every((c) => !c.headers["X-Device-Id"]),
      "llamadas /salud=" + salud.length);

    // Llamada principal real (flujo de la página, no fetch directo).
    hablado.length = 0;
    llamadasFetch.length = 0;
    await sandbox.procesarTexto("apúntame comprar pan");
    await sleep(30);
    const principal = llamadasFetch.filter((c) => c.url.endsWith(endpointPrincipal));
    check(etiqueta + ": " + endpointPrincipal + " lleva X-Device-Id == id guardado",
      principal.length >= 1 && principal.every((c) => c.headers["X-Device-Id"] === id),
      JSON.stringify(principal.map((c) => c.headers)));
    check(etiqueta + ": " + endpointPrincipal + " responde y la página habla",
      hablado.join(" ").indexOf("Juanfran") !== -1, "hablado=" + JSON.stringify(hablado));

    // /live-token y /voz por el mismo fetchConTimeout que usa la página.
    llamadasFetch.length = 0;
    await sandbox.fetchConTimeout(sandbox.API_BASE + "/live-token", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}),
    }, 5000);
    await sandbox.fetchConTimeout(sandbox.API_BASE + "/voz", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: "hola", voz: "Despina" }),
    }, 5000);
    const live = llamadasFetch.filter((c) => c.url.endsWith("/live-token"));
    const voz = llamadasFetch.filter((c) => c.url.endsWith("/voz"));
    check(etiqueta + ": /live-token lleva X-Device-Id == id guardado",
      live.length === 1 && live[0].headers["X-Device-Id"] === id);
    check(etiqueta + ": /voz lleva X-Device-Id == id guardado",
      voz.length === 1 && voz[0].headers["X-Device-Id"] === id);

    // Cruce de ids.
    const pageJS = pagina.html.match(/<script>([\s\S]*)<\/script>/)[1];
    const idsHtml = new Set([...pagina.html.matchAll(/id="([^"]+)"/g)].map((x) => x[1]));
    const idsJs = new Set([...pageJS.matchAll(/\$\("([^"]+)"\)/g)].map((x) => x[1]));
    const faltan = [...idsJs].filter((id2) => !idsHtml.has(id2));
    check(etiqueta + ': cruce de ids: todos los $("...") existen en el HTML',
      faltan.length === 0, faltan.join(","));

    // Greps.
    check(etiqueta + ": sin «Knuckles»", pagina.html.indexOf("Knuckles") === -1);
    check(etiqueta + ": sin claves (AIza)", pagina.html.indexOf("AIza") === -1);

    // Raíz y site idénticas.
    check(etiqueta + ": raíz y site tienen el mismo index.html",
      fs.readFileSync(dir + "/index.html", "utf-8") === fs.readFileSync(dir + "/site/index.html", "utf-8"));

    // La v2 no tiene /procesar2 (su equivalente es /procesar): se deja constancia.
    if (etiqueta === "V2") {
      check("V2: no usa /procesar2 (su endpoint es /procesar, ya verificado)",
        pagina.html.indexOf("/procesar2") === -1);
    }
  }

  /* ================= Worker nuevo, extremo a extremo ================= */
  const envReg = {
    GEMINI_API_KEY: "clave-de-prueba",
    DEVICE_IDS: [idsPagina.V3, idsPagina.V2].filter(Boolean).join(", "),
  };
  for (const [etiqueta, endpoint, cuerpo] of [
    ["V3", "/procesar2", { texto: "hola", notas: [], eventos: [] }],
    ["V2", "/procesar", { texto: "hola", notas: [] }],
  ]) {
    const id = idsPagina[etiqueta];
    let r = await llamarWorker(envReg, endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device-Id": id },
      body: JSON.stringify(cuerpo),
    });
    check("Worker: " + etiqueta + " con su ID registrado pasa " + endpoint + " (200)",
      r.status === 200 && r.cuerpo && typeof r.cuerpo.respuesta === "string" &&
      r.cuerpo.respuesta.indexOf("Juanfran") !== -1,
      "status=" + r.status + " cuerpo=" + JSON.stringify(r.cuerpo));
    r = await llamarWorker(envReg, endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device-Id": "id-no-registrado" },
      body: JSON.stringify(cuerpo),
    });
    check("Worker: " + etiqueta + " con ID no registrado da 403 en " + endpoint,
      r.status === 403 && r.cuerpo && r.cuerpo.error === "dispositivo_no_registrado",
      "status=" + r.status);
    r = await llamarWorker(envReg, endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    check("Worker: " + etiqueta + " sin X-Device-Id da 403 en " + endpoint, r.status === 403);
  }
  let r = await llamarWorker(envReg, "/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": idsPagina.V3 },
    body: JSON.stringify({}),
  });
  check("Worker: /live-token con ID de V3 registrado devuelve token",
    r.status === 200 && r.cuerpo && r.cuerpo.token === "token-xyz", "status=" + r.status);
  r = await llamarWorker(envReg, "/salud", { method: "GET" });
  check("Worker: /salud sin cabecera pasa", r.status === 200 && r.cuerpo && r.cuerpo.ok === true);
  // Preflight: la causa raíz original (X-Device-Id no permitido).
  r = await llamarWorker(envReg, "/procesar2", {
    method: "OPTIONS",
    headers: {
      Origin: "https://secretaria-v3.pages.dev",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "Content-Type, X-Device-Id",
    },
  });
  check("Worker: preflight OPTIONS permite X-Device-Id (ACAH lo incluye)",
    r.status === 204 && (r.headers.get("access-control-allow-headers") || "").indexOf("X-Device-Id") !== -1,
    "ACAH=" + r.headers.get("access-control-allow-headers"));

  console.log("\n==== RESULTADO: " + passed + " PASS, " + failed + " FAIL ====");
  if (fallos.length) console.log("Fallos: " + fallos.join(" | "));
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.log("FAIL  excepción en tests: " + (e && e.stack || e));
  process.exit(1);
});
