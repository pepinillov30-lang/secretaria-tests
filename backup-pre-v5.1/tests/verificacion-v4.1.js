#!/usr/bin/env node
/* Verificación v4.1 — stubs de DOM en Node (sin navegador).
   Cubre: A) reintento de /voz ante 429 (3 intentos + respaldo),
   AudioContext en el primer toque, probarVoz con fichero local primero;
   B) registro de conversación (tope 100, persistencia, guardar entera,
   copiar, compartir, historial en /procesar2);
   C) buzón para Muse (POST/GET /buzon con KV, tope 50, 403, 503 sin KV). */
"use strict";
const fs = require("fs");
const vm = require("vm");
const crypto = require("node:crypto");

const SITE = "/home/hatch/workspace/secretaria-v5/site";
const ROOT = "/home/hatch/workspace/secretaria-v5";
const DEMO = "/home/hatch/workspace/secretaria-demo";

let passed = 0, failed = 0;
const fallos = [];
function check(nombre, cond, detalle) {
  if (cond) { passed++; console.log("PASS  " + nombre); }
  else { failed++; console.log("FAIL  " + nombre + (detalle ? " — " + detalle : "")); fallos.push(nombre); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= Stub de DOM ================= */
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
    this._innerHTML = "";
    this.disabled = false;
    this.src = "";
    this.alt = "";
    this.files = [];
    this.selected = false;
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this.id = "";
  }
  get className() { return [...this._clases].join(" "); }
  set className(v) { this._clases = new Set(String(v || "").split(/\s+/).filter(Boolean)); }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = v; this.children = []; }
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
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  removeAttribute(k) { delete this.attributes[k]; }
  hasAttribute(k) { return k in this.attributes; }
  querySelectorAll() { return []; }
  focus() {}
  select() {}
  scrollIntoView() {}
  getContext() { return null; }
}

function textoDe(el) {
  let t = el.textContent || "";
  (el.children || []).forEach((c) => { t += " " + textoDe(c); });
  return t;
}

const store = new Map();
const localStorageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const elementosPorId = new Map();
const documentStub = {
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
};

/* Audio: el play() dispara onended casi de inmediato (o rechaza si toca). */
let audioPlayFails = false;
const audiosCreados = [];
class FakeAudio {
  constructor(url) { this.url = url; this.onended = null; this.onerror = null; audiosCreados.push(this); }
  play() {
    if (audioPlayFails) return Promise.reject(new Error("NotAllowedError"));
    setTimeout(() => { if (this.onended) this.onended(); }, 0);
    return Promise.resolve();
  }
  pause() {}
}

const spokenLocal = [];
const speechSynthesisStub = {
  speaking: false,
  getVoices: () => [{ lang: "es-ES", name: "Google español" }],
  speak(u) { spokenLocal.push(u.text || ""); this.speaking = true; setTimeout(() => { this.speaking = false; if (u.onend) u.onend(); }, 0); },
  cancel() { this.speaking = false; },
  onvoiceschanged: null,
};
class FakeUtterance {
  constructor(t) { this.text = t; this.lang = ""; this.rate = 1; this.voice = null; this.onend = null; this.onerror = null; }
}
class FakeAudioContext {
  constructor() { this.state = "suspended"; }
  resume() { this.state = "running"; return Promise.resolve(); }
}

const copied = [];
const shared = [];
const navigatorStub = {
  clipboard: { writeText: async (t) => { copied.push(t); } },
  share: async (d) => { shared.push(d); },
};

/* fetch stub con modos conmutables */
let vozRespuestas = [200]; // secuencia de estados HTTP para /voz
let vozLlamadas = 0;
let vocesPruebaModo = "404"; // "404" | "ok"
const llamadasFetch = [];
const cuerposFetch = [];
function stubFetch(url, opts) {
  const headers = (opts && opts.headers) || {};
  llamadasFetch.push({ url, headers });
  if (opts && opts.body) { try { cuerposFetch.push({ url, body: JSON.parse(opts.body) }); } catch (e) { cuerposFetch.push({ url, body: opts.body }); } }
  const u = String(url);
  if (u.indexOf("voces-prueba/") !== -1) {
    if (vocesPruebaModo === "ok") {
      return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["wav-falso"]) });
    }
    return Promise.resolve({ ok: false, status: 404, blob: async () => new Blob([]) });
  }
  if (u.endsWith("/voz")) {
    vozLlamadas++;
    const st = vozRespuestas.length ? vozRespuestas.shift() : 200;
    if (st === 200) return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["wav-falso"]) });
    return Promise.resolve({ ok: false, status: st, blob: async () => new Blob([]) });
  }
  if (u.endsWith("/procesar2")) {
    return Promise.resolve({
      ok: true, status: 200,
      json: async () => ({ respuesta: "Respuesta de prueba para Juanfran.", nota: null, evento: null }),
    });
  }
  if (u.endsWith("/buzon")) {
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, total: 1 }) });
  }
  if (u.endsWith("/salud")) {
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, cerebro: true }) });
  }
  return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
}

class ImageStub {
  constructor() { this.onload = null; this.onerror = null; this.width = 0; this.height = 0; }
  set src(v) { /* nunca carga en el stub */ }
}

/* ================= Carga de la página ================= */
const html = fs.readFileSync(SITE + "/index.html", "utf-8");
const mScript = html.match(/<script>([\s\S]*)<\/script>/);
if (!mScript) { console.log("FAIL  no hay <script> en la página"); process.exit(1); }
const pageJS = mScript[1];

const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub,
  localStorage: localStorageStub,
  navigator: navigatorStub,
  location: { href: "https://secretaria-v5.pages.dev/" },
  fetch: stubFetch,
  URL: { createObjectURL: () => "blob:fake", revokeObjectURL() {} },
  Blob: globalThis.Blob,
  Image: ImageStub,
  crypto,
  confirm: () => true,
  Audio: FakeAudio,
  AudioContext: FakeAudioContext,
  webkitAudioContext: undefined,
  speechSynthesis: speechSynthesisStub,
  SpeechSynthesisUtterance: FakeUtterance,
  AbortController: globalThis.AbortController,
};
sandbox.window = sandbox;
vm.createContext(sandbox);

let cargoPagina = false;
try {
  vm.runInContext(pageJS, sandbox, { filename: "secretaria-v5.js" });
  cargoPagina = true;
} catch (e) {
  console.log("FAIL  la página no carga en el stub: " + (e && e.stack || e));
  process.exit(1);
}
check("la página carga sin errores en el stub", cargoPagina);
if (sandbox.intervaloArranque) { clearInterval(sandbox.intervaloArranque); sandbox.intervaloArranque = null; }

// Espiar ponerEstado para ver los avisos.
const estados = [];
const ponerEstadoOrig = sandbox.ponerEstado;
sandbox.ponerEstado = (t) => { estados.push(t); ponerEstadoOrig(t); };

// La página necesita un device id para las llamadas.
sandbox.obtenerDeviceId = () => "dev-1";

async function main() {
  /* ================= A) Voz: reintento ================= */
  vozRespuestas = [429, 429, 200];
  vozLlamadas = 0;
  estados.length = 0;
  const t0 = Date.now();
  const okReintento = await sandbox.reproducirTrozoGemini("Hola Juanfran.", 0, "Despina");
  const msReintento = Date.now() - t0;
  check("A1 /voz 429,429,200 -> suena al tercer intento",
    okReintento === true && vozLlamadas === 3, "ok=" + okReintento + " llamadas=" + vozLlamadas);
  check("A2 el reintento espera ~6 s entre intentos (2 esperas)",
    msReintento >= 11000, "ms=" + msReintento);
  check("A3 el reintento ya NO borra el saludo (no pasa por ponerEstado)",
    estados.indexOf("Voz neuronal ocupada, reintentando…") === -1, estados.join(" | "));

  vozRespuestas = [429, 502, 503];
  vozLlamadas = 0;
  spokenLocal.length = 0;
  const okFallo = await sandbox.hablar("Prueba de caída.", "Sulafat");
  check("A4 /voz 429,502,503 -> 3 intentos y cae al respaldo sin romper",
    vozLlamadas === 3, "llamadas=" + vozLlamadas);
  check("A5 tras agotar reintentos suena la voz del móvil (respaldo)",
    spokenLocal.length === 1 && spokenLocal[0] === "Prueba de caída.",
    "hablado local=" + JSON.stringify(spokenLocal));
  check("A6 la etiqueta indica «Suena: voz del móvil (respaldo)»",
    documentStub.getElementById("etiquetaVoz").textContent === "Suena: voz del móvil (respaldo)",
    documentStub.getElementById("etiquetaVoz").textContent);

  /* ================= A) AudioContext ================= */
  check("A7 al arrancar no hay AudioContext creado",
    sandbox.contextoAudio === null);
  documentStub.getElementById("btnEmpezar").click();
  await sleep(100); // drenar el saludo que dispara empezarApp
  check("A8 al tocar Empezar se crea el AudioContext y queda en marcha",
    sandbox.contextoAudio !== null && sandbox.contextoAudio.state === "running");

  /* ================= A) probarVoz con fichero local ================= */
  const botonPrueba = new FakeElement("button");
  botonPrueba.textContent = "▶ Probar";
  vocesPruebaModo = "404";
  vozRespuestas = [200];
  vozLlamadas = 0;
  audiosCreados.length = 0;
  await sandbox.probarVoz("Sulafat", botonPrueba);
  check("A9 sin WAV local, probarVoz cae a /voz con esa voz",
    vozLlamadas === 1, "llamadas=" + vozLlamadas);
  check("A10 tras probar, el botón vuelve a «▶ Probar» y habilitado",
    botonPrueba.textContent === "▶ Probar" && botonPrueba.disabled === false);

  vocesPruebaModo = "ok";
  vozLlamadas = 0;
  const llamadasAntes = llamadasFetch.length;
  await sandbox.probarVoz("Sulafat", botonPrueba);
  const llamadasLocales = llamadasFetch.slice(llamadasAntes);
  check("A11 con WAV local, probarVoz NO llama a /voz",
    vozLlamadas === 0 && llamadasLocales.some((l) => String(l.url).indexOf("voces-prueba/Sulafat.wav") !== -1),
    "llamadas=" + JSON.stringify(llamadasLocales.map((l) => l.url)));
  check("A12 con WAV local suena la voz Gemini (Sulafat)",
    documentStub.getElementById("etiquetaVoz").textContent === "Suena: voz Gemini (Sulafat)",
    documentStub.getElementById("etiquetaVoz").textContent);

  audioPlayFails = true;
  vocesPruebaModo = "ok";
  vozRespuestas = [200];
  vozLlamadas = 0;
  await sandbox.probarVoz("Kore", botonPrueba);
  check("A13 si el audio local no reproduce, probarVoz cae a /voz",
    vozLlamadas === 1, "llamadas=" + vozLlamadas);
  audioPlayFails = false;

  /* ================= B) Registro de conversación ================= */
  check("B1 el registro arranca vacío sin datos guardados",
    Array.isArray(sandbox.registroConversacion) && sandbox.registroConversacion.length === 0);
  sandbox.registrarTurno("yo", "Hola, apúntame lo del abogado");
  sandbox.registrarTurno("ella", "Apuntado: lo del abogado.");
  check("B2 dos turnos quedan en el registro y persistidos",
    sandbox.registroConversacion.length === 2 &&
    JSON.parse(store.get("secretaria_conversacion_v1")).length === 2);
  check("B3 cargarRegistroConversacion lee lo persistido",
    sandbox.cargarRegistroConversacion().length === 2);

  // Tope 100: 101 turnos más; deben quedar 100 y caer los más viejos.
  for (let i = 0; i < 101; i++) sandbox.registrarTurno(i % 2 ? "ella" : "yo", "turno " + i);
  check("B4 tope de 100 turnos: sobran los más viejos",
    sandbox.registroConversacion.length === 100 &&
    sandbox.registroConversacion[0].texto === "turno 1" &&
    sandbox.registroConversacion[99].texto === "turno 100",
    "primero=" + (sandbox.registroConversacion[0] || {}).texto);
  check("B5 el tope también queda persistido",
    JSON.parse(store.get("secretaria_conversacion_v1")).length === 100);

  // Turno por turnos: aplicarRespuesta2 registra yo+ella (no en buscar).
  sandbox.registroConversacion = [];
  sandbox.guardarRegistroConversacion();
  vozRespuestas = [200];
  await sandbox.aplicarRespuesta2("recuérdame llamar al abogado", { respuesta: "Apuntado, mañana a las diez.", nota: null, evento: null }, false);
  check("B6 aplicarRespuesta2 registra el turno (yo + ella)",
    sandbox.registroConversacion.length === 2 &&
    sandbox.registroConversacion[0].texto === "recuérdame llamar al abogado" &&
    sandbox.registroConversacion[1].texto === "Apuntado, mañana a las diez.",
    JSON.stringify(sandbox.registroConversacion));
  await sandbox.aplicarRespuesta2("busca el bar Pepe", { respuesta: "Está en la calle…", nota: null, evento: null }, true);
  check("B7 una búsqueda NO se registra como conversación",
    sandbox.registroConversacion.length === 2);

  // Guardar entera como nota: 3 turnos -> UNA nota con todos.
  sandbox.registroConversacion = [];
  sandbox.registrarTurno("yo", "primero digo esto");
  sandbox.registrarTurno("ella", "ella responde esto");
  sandbox.registrarTurno("yo", "y luego esto otro");
  const notasAntes = sandbox.notas.length;
  documentStub.getElementById("btnGuardarConversacionEntera").click();
  check("B8 guardar entera crea UNA nota con TODOS los turnos",
    sandbox.notas.length === notasAntes + 1 &&
    sandbox.notas[sandbox.notas.length - 1].texto.indexOf("primero digo esto") !== -1 &&
    sandbox.notas[sandbox.notas.length - 1].texto.indexOf("ella responde esto") !== -1 &&
    sandbox.notas[sandbox.notas.length - 1].texto.indexOf("y luego esto otro") !== -1,
    "notas=" + sandbox.notas.length);

  // Copiar y compartir.
  copied.length = 0;
  documentStub.getElementById("btnCopiarConversacion").click();
  await sleep(50);
  check("B9 copiar conversación pone la transcripción en el portapapeles",
    copied.length === 1 && copied[0].indexOf("primero digo esto") !== -1 && copied[0].indexOf("Ella: ella responde esto") !== -1,
    JSON.stringify(copied));
  shared.length = 0;
  documentStub.getElementById("btnCompartirConversacion").click();
  await sleep(50);
  check("B10 compartir abre el diálogo del sistema con la transcripción",
    shared.length === 1 && shared[0].text.indexOf("primero digo esto") !== -1,
    JSON.stringify(shared));

  // Enviar conversación a Muse.
  estados.length = 0;
  cuerposFetch.length = 0;
  documentStub.getElementById("btnEnviarConversacionMuse").click();
  await sleep(50);
  const envioConv = cuerposFetch.find((c) => String(c.url).endsWith("/buzon"));
  check("B11 enviar conversación a Muse hace POST /buzon tipo conversacion",
    !!envioConv && envioConv.body.tipo === "conversacion" && envioConv.body.texto.indexOf("primero digo esto") !== -1,
    JSON.stringify(envioConv));
  check("B12 tras enviar, el estado confirma «✅ Enviado a Muse»",
    estados.indexOf("✅ Enviado a Muse. Lo verá en su buzón.") !== -1, estados.join(" | "));

  // Enviar resumen a Muse.
  documentStub.getElementById("resumen").value = "RESUMEN PARA CLAUDE — prueba";
  estados.length = 0;
  cuerposFetch.length = 0;
  documentStub.getElementById("btnEnviarResumenMuse").click();
  await sleep(50);
  const envioRes = cuerposFetch.find((c) => String(c.url).endsWith("/buzon"));
  check("B13 enviar resumen hace POST /buzon tipo resumen con el texto",
    !!envioRes && envioRes.body.tipo === "resumen" && envioRes.body.texto === "RESUMEN PARA CLAUDE — prueba",
    JSON.stringify(envioRes));

  // Historial en /procesar2: 8 turnos -> van los últimos 6, recortados a 200.
  sandbox.registroConversacion = [];
  for (let i = 0; i < 8; i++) sandbox.registrarTurno(i % 2 ? "ella" : "yo", "h" + i + " " + "x".repeat(250));
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto2("¿qué me dijiste?");
  const llamadaP2 = cuerposFetch.find((c) => String(c.url).endsWith("/procesar2"));
  check("B14 /procesar2 recibe historial con los últimos 6 turnos",
    !!llamadaP2 && Array.isArray(llamadaP2.body.historial) && llamadaP2.body.historial.length === 6 &&
    llamadaP2.body.historial[0].texto.indexOf("h2") === 0,
    JSON.stringify(llamadaP2 && llamadaP2.body.historial));
  check("B15 cada turno del historial va recortado a 200 caracteres",
    !!llamadaP2 && llamadaP2.body.historial.every((h) => h.texto.length <= 200));

  /* ================= C) Worker: buzón ================= */
  await testWorkerBuzon();

  /* ================= Cruce y greps ================= */
  const raiz = fs.readFileSync(ROOT + "/index.html", "utf-8");
  const site = fs.readFileSync(SITE + "/index.html", "utf-8");
  check("X1 raíz y site/index.html son idénticas", raiz === site);
  check("X2 ni la página ni el Worker contienen claves ni «Knuckles»",
    raiz.indexOf("AIza") === -1 && raiz.indexOf("Knuckles") === -1 &&
    fs.readFileSync(DEMO + "/worker/worker.js", "utf-8").indexOf("Knuckles") === -1);
  const voces = ["Despina", "Sulafat", "Aoede", "Leda", "Kore"];
  const wavExistentes = voces.filter((v) => fs.existsSync(SITE + "/voces-prueba/" + v + ".wav"));
  console.log("INFO  WAV precargados en site/voces-prueba: " + (wavExistentes.length ? wavExistentes.join(", ") : "NINGUNO (el cableado está hecho; llegan aparte)"));
  check("X3 probarVoz intenta el fichero local antes que /voz (cableado)",
    pageJS.indexOf('voces-prueba/" + voz + ".wav') !== -1);
  check("X4 backup-pre-v5.0 existe (pagina + worker)",
    fs.existsSync(ROOT + "/backup-pre-v5.0/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.0/worker.js.bak-pre-v5.0"));

  console.log("\n" + passed + " PASS, " + failed + " FAIL");
  if (failed) { console.log("Fallos: " + fallos.join(", ")); process.exit(1); }
}

/* ================= Worker: buzón con KV simulado ================= */
async function testWorkerBuzon() {
  const src = fs.readFileSync(DEMO + "/worker/worker.js", "utf-8")
    .replace("export default {", "module.exports = {");
  const moduleObj = { exports: {} };
  const cuerposGemini = [];
  const stubGemini = async (url, opts) => {
    if (String(url).includes("auth_tokens")) {
      return { ok: true, status: 200, json: async () => ({ name: "token-xyz" }) };
    }
    if (String(url).includes("/models?")) {
      return { ok: true, status: 200, json: async () => ({ models: [{ name: "models/gemini-3.5-flash-lite" }] }) };
    }
    if (opts && opts.body) { try { cuerposGemini.push(JSON.parse(opts.body)); } catch (e) { /* nada */ } }
    return {
      ok: true, status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"respuesta":"Hola Juanfran, apuntado.","nota":null,"evento":null}' }] } }] }),
    };
  };
  const kvStore = new Map();
  const kvFake = {
    get: async (k) => (kvStore.has(k) ? kvStore.get(k) : null),
    put: async (k, v) => { kvStore.set(k, String(v)); },
  };
  const wSandbox = {
    console, module: moduleObj, exports: moduleObj.exports,
    fetch: stubGemini, Request: globalThis.Request, Response: globalThis.Response,
    Headers: globalThis.Headers, URL: globalThis.URL,
    atob: globalThis.atob, btoa: globalThis.btoa,
  };
  vm.createContext(wSandbox);
  vm.runInContext(src, wSandbox, { filename: "worker.js" });
  const worker = moduleObj.exports;
  const envSinKV = { GEMINI_API_KEY: "clave-de-prueba", DEVICE_IDS: "dev-1, dev-2" };
  const envKV = { GEMINI_API_KEY: "clave-de-prueba", DEVICE_IDS: "dev-1, dev-2", BUZON: kvFake };

  async function llamar(env, path, opts) {
    const req = new Request("https://secretaria-api.pepinillo-v3-0.workers.dev" + path, opts || {});
    const res = await worker.fetch(req, env);
    let cuerpo = null;
    try { cuerpo = await res.json(); } catch (e) { /* binario */ }
    return { status: res.status, headers: res.headers, cuerpo };
  }
  const hDev1 = { "Content-Type": "application/json", "X-Device-Id": "dev-1", Origin: "https://secretaria-v5.pages.dev" };
  const hDev9 = { "Content-Type": "application/json", "X-Device-Id": "dev-999", Origin: "https://secretaria-v5.pages.dev" };

  let r = await llamar(envSinKV, "/buzon", { method: "POST", headers: hDev1, body: JSON.stringify({ tipo: "resumen", texto: "hola" }) });
  check("C1 sin BUZON configurado, POST /buzon -> 503 buzon_no_configurado",
    r.status === 503 && r.cuerpo && r.cuerpo.error === "buzon_no_configurado", "status=" + r.status);

  r = await llamar(envKV, "/buzon", { method: "POST", headers: hDev9, body: JSON.stringify({ tipo: "resumen", texto: "hola" }) });
  check("C2 dispositivo no registrado -> 403 en /buzon",
    r.status === 403 && r.cuerpo && r.cuerpo.error === "dispositivo_no_registrado");

  r = await llamar(envKV, "/buzon", { method: "POST", headers: hDev1, body: JSON.stringify({ tipo: "resumen", texto: "Resumen de prueba 1" }) });
  check("C3 POST /buzon guarda y responde {ok:true,total:1}",
    r.status === 200 && r.cuerpo && r.cuerpo.ok === true && r.cuerpo.total === 1, JSON.stringify(r.cuerpo));

  r = await llamar(envKV, "/buzon", { method: "POST", headers: hDev1, body: JSON.stringify({ tipo: "conversacion", texto: "Conversación de prueba" }) });
  check("C4 segundo envío acumula (total:2)",
    r.status === 200 && r.cuerpo && r.cuerpo.total === 2);

  r = await llamar(envKV, "/buzon", { method: "GET", headers: hDev1 });
  check("C5 GET /buzon devuelve el array con fecha, device, tipo y texto",
    r.status === 200 && Array.isArray(r.cuerpo) && r.cuerpo.length === 2 &&
    r.cuerpo[0].tipo === "resumen" && r.cuerpo[0].device === "dev-1" &&
    r.cuerpo[1].texto === "Conversación de prueba",
    JSON.stringify(r.cuerpo));

  r = await llamar(envKV, "/buzon", { method: "POST", headers: hDev1, body: JSON.stringify({ tipo: "otra-cosa", texto: "x" }) });
  check("C6 tipo inválido -> 400", r.status === 400);

  r = await llamar(envKV, "/buzon", { method: "GET", headers: hDev9 });
  check("C7 GET /buzon con dispositivo no registrado -> 403", r.status === 403);

  for (let i = 0; i < 51; i++) {
    await llamar(envKV, "/buzon", { method: "POST", headers: hDev1, body: JSON.stringify({ tipo: "nota", texto: "entrada " + i }) });
  }
  r = await llamar(envKV, "/buzon", { method: "GET", headers: hDev1 });
  check("C8 tope de 50 entradas: sobran las más viejas",
    Array.isArray(r.cuerpo) && r.cuerpo.length === 50 && r.cuerpo[0].texto === "entrada 1" && r.cuerpo[49].texto === "entrada 50",
    "total=" + (r.cuerpo && r.cuerpo.length) + " primero=" + (r.cuerpo && r.cuerpo[0] && r.cuerpo[0].texto));

  // Historial en /procesar2 (lado Worker).
  cuerposGemini.length = 0;
  r = await llamar(envKV, "/procesar2", {
    method: "POST", headers: hDev1,
    body: JSON.stringify({ texto: "hazme una nota con lo que te dije del abogado", notas: [], eventos: [], historial: [{ quien: "yo", texto: "mañana tengo lo del abogado a las diez" }, { quien: "ella", texto: "vale, te lo recuerdo" }] }),
  });
  const cuerpoGemini = cuerposGemini[cuerposGemini.length - 1];
  let payload = null;
  try { payload = JSON.parse(cuerpoGemini.contents[0].parts[0].text); } catch (e) { /* nada */ }
  check("C9 /procesar2 pasa conversacion_reciente a Gemini",
    r.status === 200 && payload && Array.isArray(payload.conversacion_reciente) &&
    payload.conversacion_reciente.length === 2 &&
    payload.conversacion_reciente[0].texto.indexOf("abogado") !== -1,
    JSON.stringify(payload && payload.conversacion_reciente));
  check("C10 el prompt menciona la conversación reciente",
    cuerpoGemini && JSON.stringify(cuerpoGemini.systemInstruction).indexOf("CONVERSACIÓN RECIENTE") !== -1);

  cuerposGemini.length = 0;
  r = await llamar(envKV, "/procesar2", {
    method: "POST", headers: hDev1,
    body: JSON.stringify({ texto: "hola", notas: [], eventos: [] }),
  });
  const cuerpoSinHist = cuerposGemini[cuerposGemini.length - 1];
  let payloadSin = null;
  try { payloadSin = JSON.parse(cuerpoSinHist.contents[0].parts[0].text); } catch (e) { /* nada */ }
  check("C11 sin historial, /procesar2 sigue igual (conversacion_reciente vacía)",
    r.status === 200 && payloadSin && Array.isArray(payloadSin.conversacion_reciente) && payloadSin.conversacion_reciente.length === 0);
}

main().catch((e) => { console.log("FAIL  error en los tests: " + (e && e.stack || e)); process.exit(1); });
