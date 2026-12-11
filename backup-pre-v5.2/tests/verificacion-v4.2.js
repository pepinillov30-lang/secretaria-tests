#!/usr/bin/env node
/* Verificación v4.2 — stubs de DOM en Node (sin navegador).
   Cubre: A) registro de auditoría (tope 200, persistencia, envío por
   el buzón existente con tipo 'registro', throttle de 1 hora, botón
   en Ajustes, envío adjunto al Enviar a Muse manual);
   B) ajuste de voz en directo (detectarAjusteVoz, estilo antepuesto
   en hablar() e instruccionLive(), cambio de voz por nombre en los
   DOS ajustes, confirmación hablada con el nuevo estilo, intercepto
   en procesarTexto sin tocar notas normales). */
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
  /* ================= A) Registro de auditoría ================= */
  // Al cargar la página el arranque ya quedó apuntado (y el modo
  // inicial, que setModo registra al arrancar).
  check("A1 el arranque queda en el registro (tipo arranque)",
    Array.isArray(sandbox.registroAuditoria) &&
    sandbox.registroAuditoria.some((e) => e.tipo === "arranque"),
    JSON.stringify(sandbox.registroAuditoria.slice(0, 3)));
  check("A2 el registro persiste en localStorage (secretaria_registro_v1)",
    (() => { try { return JSON.parse(store.get("secretaria_registro_v1")).length >= 1; } catch (e) { return false; } })());

  sandbox.registrarEvento("prueba_unitaria", "hola registro");
  check("A3 registrarEvento guarda con hora, tipo y detalle",
    sandbox.registroAuditoria[sandbox.registroAuditoria.length - 1].tipo === "prueba_unitaria" &&
    sandbox.registroAuditoria[sandbox.registroAuditoria.length - 1].detalle === "hola registro" &&
    typeof sandbox.registroAuditoria[sandbox.registroAuditoria.length - 1].hora === "string");

  // Tope 200: 201 eventos más; deben quedar 200 y caer los más viejos.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  for (let i = 0; i < 201; i++) sandbox.registrarEvento("prueba", "e" + i);
  check("A4 tope de 200 eventos: sobran los más viejos",
    sandbox.registroAuditoria.length === 200 &&
    sandbox.registroAuditoria[0].detalle === "e1" &&
    sandbox.registroAuditoria[199].detalle === "e200",
    "primero=" + (sandbox.registroAuditoria[0] || {}).detalle);
  check("A5 el tope también queda persistido",
    JSON.parse(store.get("secretaria_registro_v1")).length === 200);

  // Envío por el buzón existente con tipo 'registro'.
  cuerposFetch.length = 0;
  const okEnvio = await sandbox.enviarRegistroABuzon(true);
  const envioReg = cuerposFetch.find((c) => String(c.url).endsWith("/buzon"));
  check("A6 enviarRegistroABuzon hace POST /buzon tipo registro",
    okEnvio === true && !!envioReg && envioReg.body.tipo === "registro" &&
    envioReg.body.texto.indexOf("REGISTRO DE AUDITORÍA") !== -1 &&
    envioReg.body.texto.indexOf("[prueba] e200") !== -1,
    JSON.stringify(envioReg && envioReg.body.texto.slice(0, 200)));
  check("A7 tras enviar, queda la marca de último envío",
    !!store.get("secretaria_registro_enviado_v1"));

  // Throttle de 1 hora: con marca reciente NO se envía; con marca
  // vieja SÍ se envía.
  cuerposFetch.length = 0;
  store.set("secretaria_registro_enviado_v1", new Date().toISOString());
  sandbox.enviarRegistroSiToca();
  await sleep(100);
  check("A8 con último envío hace 0 minutos, el autoenvío NO dispara",
    !cuerposFetch.some((c) => String(c.url).endsWith("/buzon")));
  cuerposFetch.length = 0;
  store.set("secretaria_registro_enviado_v1", new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString());
  sandbox.enviarRegistroSiToca();
  await sleep(100);
  check("A9 con último envío hace 2 horas, el autoenvío SÍ dispara",
    cuerposFetch.some((c) => String(c.url).endsWith("/buzon") && c.body.tipo === "registro"),
    JSON.stringify(cuerposFetch.map((c) => c.url)));

  // Envío adjunto al Enviar a Muse manual: resumen + registro.
  documentStub.getElementById("resumen").value = "RESUMEN PARA CLAUDE — prueba v4.2";
  cuerposFetch.length = 0;
  documentStub.getElementById("btnEnviarResumenMuse").click();
  await sleep(150);
  const enviosManuales = cuerposFetch.filter((c) => String(c.url).endsWith("/buzon"));
  check("A10 al enviar el resumen, viaja también el registro (2 POST /buzon)",
    enviosManuales.length >= 2 &&
    enviosManuales[0].body.tipo === "resumen" &&
    enviosManuales.some((c) => c.body.tipo === "registro"),
    JSON.stringify(enviosManuales.map((c) => c.body.tipo)));

  // Botón «Enviar registro a Muse» en Ajustes.
  const bReg = documentStub.getElementById("btnEnviarRegistroMuse");
  check("A11 existe el botón «Enviar registro a Muse» en Ajustes", !!bReg);
  cuerposFetch.length = 0;
  bReg.click();
  await sleep(150);
  check("A12 el botón envía el registro por el buzón",
    cuerposFetch.some((c) => String(c.url).endsWith("/buzon") && c.body.tipo === "registro"));
  check("A13 el botón confirma con «✅ Registro enviado»",
    bReg.textContent === "✅ Registro enviado", bReg.textContent);

  // Eventos que deben quedar registrados al usar la app.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.setModo("dictar");
  check("A14 cambiar de modo queda en el registro",
    sandbox.registroAuditoria.some((e) => e.tipo === "modo" && e.detalle === "dictar"));
  const notasAntes = sandbox.notas.length;
  sandbox.anadirNota("nota de prueba v4.2", { resumen: "prueba" });
  check("A15 crear una nota queda en el registro",
    sandbox.registroAuditoria.some((e) => e.tipo === "nota" && e.detalle.indexOf("prueba") !== -1),
    "notas=" + sandbox.notas.length + " antes=" + notasAntes);
  sandbox.crearEvento("2026-12-09", "10:00", "evento de prueba v4.2");
  check("A16 crear un evento queda en el registro",
    sandbox.registroAuditoria.some((e) => e.tipo === "evento" && e.detalle.indexOf("2026-12-09") !== -1));

  /* ================= B) Ajuste de voz en directo ================= */
  // detectarAjusteVoz: reconoce cada frase de ajuste.
  const casosAjuste = [
    ["habla más joven", { rasgo: "joven" }],
    ["más cálida", { rasgo: "calida" }],
    ["más sensual, por favor", { rasgo: "sensual" }],
    ["más cariñosa", { rasgo: "carinosa" }],
    ["más calmada", { rasgo: "calmada" }],
    ["habla con Sulafat", { voz: "Sulafat" }],
    ["pon la voz de Despina", { voz: "Despina" }],
    ["habla con Aoede", { voz: "Aoede" }],
    ["habla con Sulafat más joven", { voz: "Sulafat", rasgo: "joven" }],
    ["Sulafat", { voz: "Sulafat" }],
    ["quiero que hables más sensual", { rasgo: "sensual" }],
    ["así está bien", { confirmar: true }],
    ["perfecto, así está bien", { confirmar: true }],
  ];
  casosAjuste.forEach(([frase, esperado]) => {
    const got = sandbox.detectarAjusteVoz(frase);
    const ok = !!got && Object.keys(esperado).every((k) => got[k] === esperado[k]);
    check("B1 detectarAjusteVoz reconoce «" + frase + "»", ok, JSON.stringify(got));
  });
  // ...y NO confunde una nota normal (ni una frase con algo más) con un ajuste.
  const casosNoAjuste = [
    "apunta que tengo médico",
    "apunta que tengo médico el martes",
    "habla más joven y apúntame que tengo médico",
    "mi hijo es más joven que yo",
    "habla con Sulafat y apúntame lo del abogado",
    "recuerda que Sulafat es la cálida",
    "así, apunta que tengo médico",
  ];
  casosNoAjuste.forEach((frase) => {
    check("B2 «" + frase + "» NO es un ajuste de voz",
      sandbox.detectarAjusteVoz(frase) === null,
      JSON.stringify(sandbox.detectarAjusteVoz(frase)));
  });

  // El estilo se antepone en hablar() (la instrucción no se habla).
  check("B3 estilo inicial: voz calmada, joven, cálida y cariñosa",
    sandbox.estiloVoz === "voz calmada, joven, cálida y cariñosa", sandbox.estiloVoz);
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.hablar("Prueba de estilo.");
  const llamadaVoz = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("B4 hablar() antepone el estilo al texto de /voz",
    !!llamadaVoz && llamadaVoz.body.texto ===
    "Di esto con voz calmada, joven, cálida y cariñosa: Prueba de estilo.",
    JSON.stringify(llamadaVoz && llamadaVoz.body));

  // El estilo también va en las instrucciones de Live.
  const inst = sandbox.instruccionLive(false);
  check("B5 instruccionLive() incluye «Habla con <estilo>.»",
    inst.indexOf("Habla con voz calmada, joven, cálida y cariñosa.") !== -1);

  // Cambiar de voz por nombre actualiza las DOS voces a la vez.
  sandbox.aplicarAjusteVoz({ voz: "Sulafat" });
  check("B6 nombrar Sulafat cambia vozElegida Y vozLive",
    sandbox.vozElegida === "Sulafat" && sandbox.vozLive === "Sulafat",
    "voz=" + sandbox.vozElegida + " vozLive=" + sandbox.vozLive);
  check("B7 el cambio de voz queda persistido en las dos claves",
    store.get("secretaria_voz_v1") === "Sulafat" &&
    store.get("secretaria_voz_live_v1") === "Sulafat");
  check("B8 los dos desplegables de Ajustes muestran Sulafat",
    documentStub.getElementById("selectorVoz").value === "Sulafat" &&
    documentStub.getElementById("selectorVozLive").value === "Sulafat");
  // Vuelta a Despina para no contaminar el resto de pruebas.
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  check("B9 vuelta a Despina en las dos voces",
    sandbox.vozElegida === "Despina" && sandbox.vozLive === "Despina");

  // Aplicar un rasgo nuevo lo añade al estilo y lo persiste.
  const estiloAntes = sandbox.estiloVoz;
  const confRasgo = sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  check("B10 «más sensual» sube el nivel y se guarda (v5.1: estilo derivado de niveles)",
    sandbox.estiloVoz === "voz calmada, joven, cálida, cariñosa y sensual" &&
    sandbox.nivelesVoz.sensual === 1 &&
    store.get("secretaria_estilo_voz_v1") === sandbox.estiloVoz &&
    JSON.parse(store.get("secretaria_niveles_voz_v1") || "{}").sensual === 1,
    sandbox.estiloVoz);
  check("B11 la confirmación del rasgo lleva el nivel nuevo (v5.1)",
    confRasgo === "De acuerdo, a partir de ahora hablo más sensual (nivel 1 de 5).", confRasgo);
  const confVoz = sandbox.aplicarAjusteVoz({ voz: "Sulafat" });
  check("B12 la confirmación de voz nombra la voz nueva",
    confVoz === "De acuerdo, a partir de ahora hablo con la voz de Sulafat.", confVoz);
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  check("B13 confirmar («así está bien») no cambia nada y responde",
    sandbox.aplicarAjusteVoz({ confirmar: true }) === "Me alegro, así me quedo.");

  // Intercepto en procesarTexto: el ajuste NO va al cerebro, se
  // confirma hablando; una nota normal SÍ va al cerebro.
  sandbox.registroConversacion = [];
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("habla más joven");
  const fueAlCerebro = cuerposFetch.some((c) => String(c.url).endsWith("/procesar2"));
  const confVozLlamada = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("B14 «habla más joven» NO va al cerebro",
    !fueAlCerebro, JSON.stringify(cuerposFetch.map((c) => c.url)));
  check("B15 la confirmación se habla (con el estilo ya aplicado)",
    !!confVozLlamada && confVozLlamada.body.texto.indexOf("hablo más joven") !== -1,
    JSON.stringify(confVozLlamada && confVozLlamada.body));
  check("B16 el ajuste queda como turno yo+ella en la conversación",
    sandbox.registroConversacion.length === 2 &&
    sandbox.registroConversacion[0].texto === "habla más joven" &&
    sandbox.registroConversacion[1].texto.indexOf("hablo más joven") !== -1,
    JSON.stringify(sandbox.registroConversacion));
  cuerposFetch.length = 0;
  await sandbox.procesarTexto("apunta que tengo médico el martes");
  check("B17 una nota normal SÍ va al cerebro (no se intercepta)",
    cuerposFetch.some((c) => String(c.url).endsWith("/procesar2") &&
      c.body.texto === "apunta que tengo médico el martes"),
    JSON.stringify(cuerposFetch.map((c) => c.url + " " + JSON.stringify(c.body && c.body.texto))));

  // Cableado Live: el turno «yo» de la conversación pasa por el detector.
  check("B18 el turno «yo» de Live pasa por detectarAjusteVoz (cableado)",
    pageJS.indexOf("detectarAjusteVoz(live.pendienteEl)") !== -1);

  /* ================= Cruce y greps ================= */
  const raiz = fs.readFileSync(ROOT + "/index.html", "utf-8");
  const site = fs.readFileSync(SITE + "/index.html", "utf-8");
  check("X1 raíz y site/index.html son idénticas", raiz === site);
  check("X2 la página no contiene claves ni «Knuckles»",
    raiz.indexOf("AIza") === -1 && raiz.indexOf("Knuckles") === -1);
  check("X3 backup-pre-v5.0 existe (pagina + worker)",
    fs.existsSync(ROOT + "/backup-pre-v5.0/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.0/worker.js.bak-pre-v5.0"));
  check("X4 RESTAURAR-v5.0.md existe con los pasos de vuelta atrás",
    fs.existsSync(ROOT + "/RESTAURAR-v5.0.md") &&
    fs.readFileSync(ROOT + "/RESTAURAR-v5.0.md", "utf-8").indexOf("backup-pre-v5.0") !== -1);

  console.log("\n" + passed + " PASS, " + failed + " FAIL");
  if (failed) { console.log("Fallos: " + fallos.join(", ")); process.exit(1); }
}

main().catch((e) => { console.log("FAIL  error en los tests: " + (e && e.stack || e)); process.exit(1); });
