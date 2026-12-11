#!/usr/bin/env node
/* Verificación v5.2 — stubs de DOM en Node (sin navegador).
   Novedades sobre la v5.1:
   P) niveles ABSOLUTOS con número («pon la calma al 5», «ponme cinco
      de sensualidad, cuatro de juventud y cuatro de calma»): el
      detector los entiende (dígitos y palabras uno-cinco, combinadas)
      y aplicarAjusteVoz pone el nivel exacto, con confirmación con los
      números REALES y evento [ajuste_voz];
   Q) reconexión Live en caliente (hot-swap): al aplicar un ajuste
      durante Live, la sesión nueva se conecta en paralelo con la
      instrucción fresca y sustituye a la vieja al llegar su
      setupComplete; si falla, la vieja sigue viva;
   R) saludo neutro único (cambio de plan 02:10): la hora ya no decide
      nada en el saludo; franjaPorHora se queda como función, sin uso en
      el saludo;
   S) sin confirmaciones habladas durante Live: ejecutarEnvioAMuse no
      llama a /voz si hay conversación en marcha (solo texto);
   T) instrucción Live con capacidades reales y honestidad: no puede
      cerrar, no tiene memoria entre sesiones, niveles solo los de la
      conexión, no cambia velocidad/tono por sí misma;
   U) rasgos nuevos despacio (más lenta), aguda (pitch) y traviesa;
   V) ventana flotante del saludo (velo + saludo + pregunta + botones;
      tocar fuera la cierra);
   W) saludo pregrabado: el blob debe ser audio/* (Pages devuelve 200
      con HTML para ficheros que no existen) y el motivo queda bien
      registrado;
   X) sin regresión (versión 5.2 visible, backup, raíz/site idénticas,
      saludo neutro único en disco);
   Y) saludo neutro de verdad: saludoUnaVez pide siempre el mismo
      fichero, muestra el cuerpo y, si el fichero falla, el respaldo por
      /voz habla el texto neutro completo;
   Z) frase de estilo LIMPIA, sin números (hallazgo 02:44:
      saludo-noche-2.wav es la voz objetivo y su receta es la frase
      limpia): nivel 1 en la base, nivel 2 «un poco más X», nivel 3+
      «muy X»; los números solo en confirmaciones, registro y la línea
      de niveles de la instrucción Live.
   Se mantienen C, D, E, F, G, H, I, J, K, L, M, N y O en sus suites. */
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
  constructor() { this.state = "suspended"; this.destination = {}; this.audioWorklet = undefined; }
  resume() { this.state = "running"; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
  createMediaStreamSource() { return { connect() {} }; }
  createScriptProcessor() { return { connect() {}, onaudioprocess: null }; }
}

/* WebSocket falso para Live: el test abre el socket y le entrega los
   mensajes del servidor (setupComplete, transcripciones). */
const socketsCreados = [];
class FakeWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closed = null;
    this.onopen = null; this.onmessage = null; this.onerror = null; this.onclose = null;
    socketsCreados.push(this);
  }
  send(data) { this.sent.push(data); }
  close(code, reason) {
    this.closed = { code, reason };
    this.readyState = 3;
    if (this.onclose) this.onclose({ code: code || 1000, reason: reason || "" });
  }
  abrir() { this.readyState = 1; if (this.onopen) this.onopen(); }
  recibir(obj) { if (this.onmessage) this.onmessage({ data: JSON.stringify(obj) }); }
}
FakeWebSocket.OPEN = 1;

const copied = [];
const shared = [];
const navigatorStub = {
  clipboard: { writeText: async (t) => { copied.push(t); } },
  share: async (d) => { shared.push(d); },
  mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) },
};

/* Wake lock stub con modos conmutables (v5.1). */
let wakeLockModo = "ok"; // "ok" | "denegado"
let wakeLockReleaseLlamado = false;
navigatorStub.wakeLock = {
  request: async (tipo) => {
    if (wakeLockModo === "denegado") {
      const e = new Error("denegado");
      e.name = "NotAllowedError";
      throw e;
    }
    return {
      released: false,
      release: () => { wakeLockReleaseLlamado = true; },
      addEventListener: () => {},
    };
  },
};

/* fetch stub con modos conmutables */
let vozRespuestas = [200]; // secuencia de estados HTTP para /voz
let vozLlamadas = 0;
let vocesPruebaModo = "404"; // "404" | "ok"
let saludosModo = "ok"; // "ok" | "404" | "html" (saludo pregrabado)
let liveTokenModo = "ok"; // "ok" | "falla" (el token Live)
let buzonModo = "ok"; // "ok" | "falla" (el Worker devuelve 400)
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
  if (u.indexOf("saludos/") !== -1) {
    if (saludosModo === "ok") {
      // v5.2: el saludo pregrabado exige blob.type audio/* (Pages devuelve
      // 200 con HTML para ficheros que no existen); el stub imita un WAV real.
      return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["wav-falso"], { type: "audio/wav" }) });
    }
    if (saludosModo === "html") {
      // Pages devuelve 200 con una página HTML para el fichero que no existe.
      return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["<html>error</html>"], { type: "text/html" }) });
    }
    return Promise.resolve({ ok: false, status: 404, blob: async () => new Blob([]) });
  }
  if (u.endsWith("/live-token")) {
    if (liveTokenModo === "falla") return Promise.resolve({ ok: false, status: 502, json: async () => ({}) });
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ token: "tok-falso" }) });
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
    if (buzonModo === "falla") {
      return Promise.resolve({ ok: false, status: 400, json: async () => ({ error: "buzon_invalido" }) });
    }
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
  WebSocket: FakeWebSocket,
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



function textoLinea(el) {
  // Como textoDe pero sin forEach: vale con arrays y con HTMLCollection.
  let t = el.textContent || "";
  const hijos = el.children || [];
  for (let i = 0; i < hijos.length; i++) t += " " + textoLinea(hijos[i]);
  return t;
}

async function main() {
  const WORKER = fs.readFileSync(DEMO + "/worker/worker.js", "utf-8");

  const NIVELES_DEFECTO = { calmada: 1, joven: 1, "cálida": 1, "cariñosa": 1, sensual: 0, dulce: 0, alegre: 0, "pícara": 0, traviesa: 0, despacio: 0, aguda: 0 };
  function resetNiveles() {
    sandbox.nivelesVoz = Object.assign({}, NIVELES_DEFECTO);
    sandbox.sincronizarEstiloVoz();
  }
  function evAjuste() {
    return (sandbox.registroAuditoria || []).filter((e) => e.tipo === "ajuste_voz");
  }
  function evTipo(t) {
    return (sandbox.registroAuditoria || []).filter((e) => e.tipo === t);
  }

  /* ================= P) Niveles absolutos con número ================= */
  resetNiveles();
  const casosAbs = [
    ["pon la calma al 5", { rasgo: "calmada", nivel: 5 }],
    ["ponme cinco de sensualidad, cuatro de juventud y cuatro de calma",
      { rasgos: [{ rasgo: "sensual", nivel: 5 }, { rasgo: "joven", nivel: 4 }, { rasgo: "calmada", nivel: 4 }] }],
    ["la picardía en cuatro", { rasgo: "picara", nivel: 4 }],
    ["pon la sensualidad al 5", { rasgo: "sensual", nivel: 5 }],
    ["cinco de sensualidad", { rasgo: "sensual", nivel: 5 }],
    ["ponme 3 de dulce", { rasgo: "dulce", nivel: 3 }],
    ["la calma a 2", { rasgo: "calmada", nivel: 2 }],
  ];
  casosAbs.forEach(([frase, esperado]) => {
    const got = sandbox.detectarAjusteVoz(frase);
    let igual = false;
    if (esperado.rasgos) {
      igual = !!got && Array.isArray(got.rasgos) && got.rasgos.length === esperado.rasgos.length &&
        esperado.rasgos.every((e, i) => got.rasgos[i].rasgo === e.rasgo && got.rasgos[i].nivel === e.nivel);
    } else {
      igual = !!got && got.rasgo === esperado.rasgo && got.nivel === esperado.nivel;
    }
    check("P1 detectarAjusteVoz «" + frase + "»", igual,
      "obtenido=" + JSON.stringify(got) + " esperado=" + JSON.stringify(esperado));
  });
  // Los relativos siguen siendo relativos (sin nivel) y las notas no cuelan.
  const relSens = sandbox.detectarAjusteVoz("habla más sensual");
  check("P2 «habla más sensual» sigue siendo relativo, sin nivel",
    !!relSens && relSens.rasgo === "sensual" && relSens.direccion === "mas" &&
    relSens.nivel === undefined,
    JSON.stringify(relSens));
  check("P3 «pon la calma al 5 y apúntame que tengo médico» NO es un ajuste",
    sandbox.detectarAjusteVoz("pon la calma al 5 y apúntame que tengo médico") === null);
  // Aplicar: el nivel absoluto pone el número exacto.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  const confAbs1 = sandbox.aplicarAjusteVoz({ rasgo: "calmada", nivel: 5 });
  check("P4 «pon la calma al 5» pone calmada a 5 y lo confirma con el número real",
    sandbox.nivelesVoz.calmada === 5 &&
    confAbs1 === "De acuerdo: calmada nivel 5 de 5.", confAbs1);
  const evAbs1 = evAjuste()[evAjuste().length - 1];
  check("P5 el evento [ajuste_voz] del absoluto lleva los niveles nuevos",
    !!evAbs1 && String(evAbs1.detalle || "").indexOf("calmada:5") !== -1 &&
    String(evAbs1.detalle || "").indexOf("niveles=") !== -1, JSON.stringify(evAbs1));
  // Combinada absoluta: los tres números de una vez, como los pidió él.
  resetNiveles();
  const confAbs2 = sandbox.aplicarAjusteVoz({ rasgos: [
    { rasgo: "sensual", nivel: 5 }, { rasgo: "joven", nivel: 4 }, { rasgo: "calmada", nivel: 4 }] });
  check("P6 «5 de sensualidad, 4 de juventud y 4 de calma» pone 5/4/4",
    sandbox.nivelesVoz.sensual === 5 && sandbox.nivelesVoz.joven === 4 && sandbox.nivelesVoz.calmada === 4 &&
    confAbs2.indexOf("sensual nivel 5 de 5") !== -1 &&
    confAbs2.indexOf("joven nivel 4 de 5") !== -1 &&
    confAbs2.indexOf("calmada nivel 4 de 5") !== -1, confAbs2);
  // Tope absoluto: ya está en ese nivel y lo dice, sin mentir.
  const confAbsTope = sandbox.aplicarAjusteVoz({ rasgo: "calmada", nivel: 4 });
  check("P7 pedir el nivel que ya tiene no cambia nada y lo dice",
    sandbox.nivelesVoz.calmada === 4 &&
    confAbsTope === "La voz calmada ya está en el nivel 4 de 5.", confAbsTope);
  // Deduplicado: un rasgo solo sube un nivel por frase.
  resetNiveles();
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.aplicarAjusteVoz({ rasgos: [{ rasgo: "sensual" }, { rasgo: "sensual" }] });
  const evDup = evAjuste()[evAjuste().length - 1];
  check("P8 el mismo rasgo dos veces en una frase solo sube un nivel (sin doble salto)",
    sandbox.nivelesVoz.sensual === 1 &&
    !!evDup && (String(evDup.detalle || "").match(/sensual:/g) || []).length === 1,
    JSON.stringify(evDup) + " niveles=" + JSON.stringify(sandbox.nivelesVoz));
  // Por dictado, sin cerebro.
  resetNiveles();
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("pon la calma al 5");
  await sleep(250);
  check("P9 por dictado, «pon la calma al 5» pone calmada a 5 sin cerebro",
    sandbox.nivelesVoz.calmada === 5 &&
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")),
    JSON.stringify(sandbox.nivelesVoz));
  resetNiveles();

  /* ================= Q) Reconexión Live en caliente ================= */
  // Q1: pedirReconexionVoz sin Live no hace nada.
  sandbox.live = null;
  sandbox.reconexionVozPendiente = false;
  sandbox.pedirReconexionVoz();
  check("Q1 pedirReconexionVoz sin Live no hace nada",
    sandbox.reconexionVozPendiente === false && sandbox.reconexionLiveEnCurso === null);
  check("Q2 reconectarLivePorVoz sin Live devuelve false",
    sandbox.reconectarLivePorVoz() === false);
  // Q3: conexión Live real con los stubs (token + socket + micro).
  liveTokenModo = "ok";
  socketsCreados.length = 0;
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.iniciarLive();
  await sleep(150);
  check("Q3 iniciarLive abre el socket con el token",
    socketsCreados.length === 1 && String(socketsCreados[0].url).indexOf("tok-falso") !== -1,
    "sockets=" + socketsCreados.length);
  const sockViejo = socketsCreados[0];
  sockViejo.abrir();
  sockViejo.recibir({ setupComplete: true });
  await sleep(150);
  check("Q4 la sesión Live conecta (setupOk) con el modelo 3.8",
    !!sandbox.live && sandbox.live.setupOk === true &&
    evTipo("live_conectada").length === 1,
    "live=" + !!sandbox.live + " setupOk=" + (sandbox.live && sandbox.live.setupOk));
  // Q5: turno de él con ajuste absoluto: se aplica, pero NO se reconecta
  // todavía (ella tiene que contestar primero).
  resetNiveles();
  sandbox.manejarMensajeLive({ serverContent: {
    inputTranscription: { text: "pon la calma al 5" }, turnComplete: true } });
  await sleep(100);
  check("Q5 el ajuste absoluto se aplica en el turno Live sin reconectar aún",
    sandbox.nivelesVoz.calmada === 5 &&
    sandbox.reconexionVozPendiente === true &&
    sandbox.reconexionLiveEnCurso === null,
    "calmada=" + sandbox.nivelesVoz.calmada + " pendiente=" + sandbox.reconexionVozPendiente);
  // Q6: turno de ella (su confirmación): a los 800 ms arranca la sesión nueva.
  sandbox.manejarMensajeLive({ serverContent: {
    outputTranscription: { text: "De acuerdo, a partir de ahora hablo más calmada." }, turnComplete: true } });
  await sleep(1200);
  check("Q6 tras su confirmación arranca la sesión nueva en paralelo",
    sandbox.reconexionLiveEnCurso !== null && socketsCreados.length === 2,
    "sockets=" + socketsCreados.length + " reconexion=" + !!sandbox.reconexionLiveEnCurso);
  const sockNuevo = socketsCreados[1];
  const tokenNuevo = cuerposFetch.filter((c) => String(c.url).endsWith("/live-token")).pop();
  check("Q7 el token de la sesión nueva lleva la instrucción con calmada 5",
    !!tokenNuevo && JSON.stringify(tokenNuevo.body).indexOf("calmada 5") !== -1,
    JSON.stringify(tokenNuevo && tokenNuevo.body).slice(0, 200));
  // Q8: la sesión nueva llega a setupComplete: intercambio (hot-swap).
  sockNuevo.abrir();
  sockNuevo.recibir({ setupComplete: true });
  await sleep(150);
  check("Q8 al conectar la nueva, la vieja se cierra y la nueva es la viva",
    !!sandbox.live && sandbox.live.esReconexion === true && sandbox.live.setupOk === true &&
    !!sockViejo.closed && sandbox.reconexionLiveEnCurso === null,
    "live.esReconexion=" + (sandbox.live && sandbox.live.esReconexion) +
    " viejoCerrado=" + !!sockViejo.closed);
  check("Q9 el intercambio queda en el registro como [live_reconexion] ok",
    evTipo("live_reconexion").some((e) => String(e.detalle || "").indexOf("ok") !== -1),
    JSON.stringify(evTipo("live_reconexion")));
  check("Q10 tras el intercambio, un ajuste más vuelve a poder reconectar",
    sandbox.reconexionLiveEnCurso === null && sandbox.live.setupOk === true);
  // Limpieza: terminar la sesión nueva (sus temporizadores de 13/15 min
  // no deben dejar el proceso colgado).
  sandbox.terminarLive("fin test Q");
  check("Q11 terminarLive deja live a null y cancela lo pendiente",
    sandbox.live === null && sandbox.reconexionVozPendiente === false);
  // Q12: si la reconexión falla en los 4 intentos, la vieja sigue viva.
  liveTokenModo = "ok";
  socketsCreados.length = 0;
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.iniciarLive();
  await sleep(150);
  const sockViejo2 = socketsCreados[0];
  sockViejo2.abrir();
  sockViejo2.recibir({ setupComplete: true });
  await sleep(150);
  check("Q12 segunda sesión Live conecta para probar el fallo",
    !!sandbox.live && sandbox.live.setupOk === true);
  liveTokenModo = "falla";
  resetNiveles();
  sandbox.manejarMensajeLive({ serverContent: {
    inputTranscription: { text: "habla más sensual" }, turnComplete: true } });
  await sleep(100);
  sandbox.manejarMensajeLive({ serverContent: {
    outputTranscription: { text: "De acuerdo." }, turnComplete: true } });
  await sleep(1500);
  check("Q13 con el token fallando, la reconexión agota los intentos y la vieja sigue viva",
    !!sandbox.live && sandbox.live.setupOk === true &&
    sandbox.live.esReconexion !== true &&
    sandbox.reconexionLiveEnCurso === null &&
    evTipo("live_reconexion").some((e) => String(e.detalle || "").indexOf("fallo") !== -1),
    "live=" + !!sandbox.live + " reconexion=" + !!sandbox.reconexionLiveEnCurso +
    " " + JSON.stringify(evTipo("live_reconexion")));
  check("Q14 el socket viejo sigue abierto tras el fallo de reconexión",
    !sockViejo2.closed, "cerrado=" + JSON.stringify(sockViejo2.closed));
  sandbox.terminarLive("fin test Q fallo");
  liveTokenModo = "ok";

  /* ================= R) Saludo neutro (ya sin franja) ================= */
  check("R1 de madrugada es noche (0, 3 y 5)",
    sandbox.franjaPorHora(0) === "noche" && sandbox.franjaPorHora(3) === "noche" &&
    sandbox.franjaPorHora(5) === "noche");
  check("R2 mañana 6-11, tarde 12-20, noche 21-23",
    sandbox.franjaPorHora(6) === "manana" && sandbox.franjaPorHora(11) === "manana" &&
    sandbox.franjaPorHora(12) === "tarde" && sandbox.franjaPorHora(20) === "tarde" &&
    sandbox.franjaPorHora(21) === "noche" && sandbox.franjaPorHora(23) === "noche");
  check("R3 el saludo ya no depende de la hora: texto neutro fijo",
    sandbox.SALUDO_NEUTRO === "Hola Juanfran, ¿qué tal? Me alegro de que estés por aquí. Vamos a empezar a trabajar. ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?" &&
    String(sandbox.saludoUnaVez).indexOf("franja") === -1 &&
    String(sandbox.reproducirSaludoPregrabado).indexOf("franja") === -1);
  check("R4 el fichero del saludo es el neutro único",
    String(sandbox.reproducirSaludoPregrabado).indexOf("saludo-neutro.wav") !== -1);

  /* ================= S) Sin voz durante Live ================= */
  sandbox.registroConversacion = [];
  sandbox.guardarRegistroConversacion();
  sandbox.registrarTurno("yo", "hola");
  sandbox.registrarTurno("ella", "hola Juanfran");
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  sandbox.live = { setupOk: true, ws: null };
  await sandbox.ejecutarEnvioAMuse("envíale esto a Muse");
  await sleep(200);
  check("S1 con Live en marcha, el envío a Muse NO llama a /voz (solo texto)",
    !cuerposFetch.some((c) => String(c.url).endsWith("/voz")) &&
    cuerposFetch.some((c) => String(c.url).endsWith("/buzon")),
    "llamadas=" + cuerposFetch.map((c) => c.url).join(","));
  sandbox.live = null;
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  await sandbox.ejecutarEnvioAMuse("envíale esto a Muse");
  await sleep(200);
  check("S2 sin Live, el envío a Muse SÍ habla la confirmación por /voz",
    cuerposFetch.some((c) => String(c.url).endsWith("/voz")),
    "llamadas=" + cuerposFetch.map((c) => c.url).join(","));

  /* ================= T) Instrucción Live honesta ================= */
  resetNiveles();
  const inst52 = sandbox.instruccionLive(false);
  check("T1 no puede cerrar: dice que pulse Terminar y nunca «cierro la conversación»",
    inst52.indexOf("No puedes cerrar ni colgar") !== -1 &&
    inst52.indexOf("Terminar conversación") !== -1 &&
    inst52.indexOf("Nunca digas «cierro la conversación»") !== -1);
  check("T2 no tiene memoria entre sesiones y lo dice; lo guardado va a nota",
    inst52.indexOf("No tienes memoria entre sesiones") !== -1 &&
    inst52.indexOf("guardar_nota") !== -1);
  check("T3 los niveles son SOLO los de la lista de la conexión",
    inst52.indexOf("SOLO los de la lista de arriba") !== -1 &&
    inst52.indexOf("nunca inventes niveles") !== -1);
  check("T4 no cambia velocidad ni tono por sí misma",
    inst52.indexOf("No puedes cambiar la velocidad") !== -1 &&
    inst52.indexOf("habla más despacio") !== -1);
  check("T5 no asegura nada sin verificar",
    inst52.indexOf("No asegures nada que no esté verificado") !== -1);
  check("T6 el cambio de voz se pide como «pon la calma al 5»",
    inst52.indexOf("pon la calma al 5") !== -1 &&
    inst52.indexOf("YA lo ha cambiado") !== -1);

  /* ================= U) Rasgos despacio, aguda y traviesa ================= */
  const casosNU = [
    ["habla más despacio", { rasgo: "despacio" }],
    ["habla más lenta", { rasgo: "despacio" }],
    ["más lento", { rasgo: "despacio" }],
    ["habla más agudo", { rasgo: "aguda" }],
    ["más aguda", { rasgo: "aguda" }],
    ["sube el pitch", { rasgo: "aguda", direccion: "mas" }],
    ["baja el pitch", { rasgo: "aguda", direccion: "menos" }],
    ["habla más traviesa", { rasgo: "traviesa" }],
    ["habla más travieso", { rasgo: "traviesa" }],
  ];
  casosNU.forEach(([frase, esperado]) => {
    const got = sandbox.detectarAjusteVoz(frase);
    const igual = !!got && Object.keys(esperado).every((k) => got[k] === esperado[k]);
    check("U1 detectarAjusteVoz «" + frase + "»", igual,
      "obtenido=" + JSON.stringify(got) + " esperado=" + JSON.stringify(esperado));
  });
  resetNiveles();
  sandbox.aplicarAjusteVoz({ rasgo: "despacio" });
  sandbox.aplicarAjusteVoz({ rasgo: "aguda" });
  sandbox.aplicarAjusteVoz({ rasgo: "traviesa" });
  check("U2 despacio, aguda y traviesa suben a 1 y entran en el estilo y en los niveles",
    sandbox.nivelesVoz.despacio === 1 && sandbox.nivelesVoz.aguda === 1 && sandbox.nivelesVoz.traviesa === 1 &&
    sandbox.estiloVoz.indexOf("despacio") !== -1 &&
    sandbox.estiloVoz.indexOf("aguda") !== -1 &&
    sandbox.estiloVoz.indexOf("traviesa") !== -1 &&
    sandbox.nivelesVozTexto().indexOf("traviesa 1") !== -1 &&
    sandbox.nivelesVozTexto().indexOf("despacio 1") !== -1 &&
    sandbox.nivelesVozTexto().indexOf("aguda 1") !== -1,
    sandbox.estiloVoz + " | " + sandbox.nivelesVozTexto());
  resetNiveles();

  /* ================= V) Ventana flotante del saludo ================= */
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  sandbox.preguntaInicialMostrada = false;
  saludosModo = "ok";
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  sandbox.saludoUnaVez();
  await sleep(400);
  const velo = sandbox.document.getElementById("veloSaludo");
  const textoVentana = sandbox.document.getElementById("textoSaludoVentana");
  check("V1 al arrancar, la ventana flotante aparece con el saludo y la pregunta",
    velo.classList.contains("visible") &&
    String(textoVentana.textContent || "").indexOf("Juanfran") !== -1,
    "visible=" + velo.classList.contains("visible") + " texto=" + String(textoVentana.textContent || ""));
  const evSaludo52 = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo");
  check("V2 el saludo sigue sonando por el camino pregrabado, sin /voz",
    !!evSaludo52 && String(evSaludo52.detalle || "").indexOf("camino=pregrabado") !== -1 && vozLlamadas === 0,
    JSON.stringify(evSaludo52));
  velo.dispatch("click", { target: velo });
  check("V3 tocar fuera (el velo) cierra la ventana",
    !velo.classList.contains("visible"));
  sandbox.preguntaInicialMostrada = false;
  sandbox.mostrarPreguntaInicial();
  check("V4 mostrarPreguntaInicial vuelve a abrir la ventana",
    velo.classList.contains("visible"));
  const burbuja = sandbox.document.getElementById("burbujaPregunta");
  velo.dispatch("click", { target: burbuja });
  check("V5 tocar dentro (la ventana) NO la cierra",
    velo.classList.contains("visible"));
  sandbox.responderUrgente();
  check("V6 pulsar «Lo urgente» cierra la ventana y responde",
    !velo.classList.contains("visible"));

  /* ================= W) Saludo pregrabado con blob no-audio ================= */
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  sandbox.preguntaInicialMostrada = false;
  saludosModo = "html"; // Pages devuelve 200 con una página HTML
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  vozRespuestas = [200];
  sandbox.saludoUnaVez();
  await sleep(400);
  const evNoAudio = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo_pregrabado");
  check("W1 con HTML en vez de WAV, el motivo queda como «fallo fetch no-audio»",
    !!evNoAudio && String(evNoAudio.detalle || "").indexOf("no-audio") !== -1 &&
    String(evNoAudio.detalle || "").indexOf("text/html") !== -1,
    JSON.stringify(evNoAudio));
  check("W2 y cae a hablar() por /voz, sin quedarse callada",
    vozLlamadas > 0, "vozLlamadas=" + vozLlamadas);
  saludosModo = "ok";

  /* ================= X) Sin regresión ================= */
  resetNiveles();
  const raizV52 = fs.readFileSync(ROOT + "/index.html", "utf-8");
  check("X1 título y letreros dicen v5.2",
    raizV52.indexOf("<title>Secretaria — v5.2</title>") !== -1 &&
    (raizV52.match(/Versión 5.2/g) || []).length === 2);
  check("X2 el registro de auditoría y el arranque dicen v5.2",
    pageJS.indexOf("secretaria v5.2") !== -1 &&
    pageJS.indexOf('"v5.2 voz="') !== -1 &&
    pageJS.indexOf('"v5.1 voz="') === -1);
  const raiz = fs.readFileSync(ROOT + "/index.html", "utf-8");
  const site = fs.readFileSync(SITE + "/index.html", "utf-8");
  check("X3 raíz y site/index.html son idénticas", raiz === site);
  check("X4 la página no contiene claves ni «Knuckles»",
    raiz.indexOf("AIza") === -1 && raiz.indexOf("Knuckles") === -1);
  check("X5 el Worker no contiene claves ni «Knuckles»",
    WORKER.indexOf("AIza") === -1 && WORKER.indexOf("Knuckles") === -1);
  check("X6 backup-pre-v5.2 existe (página, site y tests)",
    fs.existsSync(ROOT + "/backup-pre-v5.2/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.2/site/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.2/tests/verificacion-v5.1.js"));
  check("X7 RESTAURAR-v5.2.md existe con los pasos de vuelta atrás",
    fs.existsSync(ROOT + "/RESTAURAR-v5.2.md") &&
    fs.readFileSync(ROOT + "/RESTAURAR-v5.2.md", "utf-8").indexOf("backup-pre-v5.2") !== -1);
  // El saludo neutro único (cambio de plan 02:10): un solo fichero.
  const pNeutro = SITE + "/saludos/saludo-neutro.wav";
  let neutroOk = false;
  if (fs.existsSync(pNeutro)) {
    const buf = fs.readFileSync(pNeutro);
    neutroOk = buf.length >= 50000 && buf.toString("latin1", 0, 4) === "RIFF";
  }
  check("X8 existe el saludo neutro único (WAV válido >50 KB)",
    neutroOk, neutroOk ? "" : "falta o inválido: saludo-neutro.wav");

  /* ================= Y) Saludo neutro de verdad ================= */
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  sandbox.preguntaInicialMostrada = false;
  saludosModo = "ok";
  llamadasFetch.length = 0;
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  sandbox.saludoUnaVez();
  await sleep(400);
  const urlsSaludo = llamadasFetch.map((c) => String(c.url)).filter((u) => u.indexOf("saludos/") !== -1);
  check("Y1 saludoUnaVez pide SIEMPRE el mismo fichero neutro",
    urlsSaludo.length === 1 && urlsSaludo[0] === "saludos/saludo-neutro.wav",
    "urls=" + JSON.stringify(urlsSaludo));
  const textoVentanaY = sandbox.document.getElementById("textoSaludoVentana");
  check("Y2 la ventana muestra el cuerpo del saludo neutro (sin la pregunta)",
    String(textoVentanaY.textContent || "") === sandbox.SALUDO_NEUTRO_CUERPO,
    "texto=" + JSON.stringify(textoVentanaY.textContent));
  // Y3: sin fichero, el respaldo por /voz habla el texto neutro completo.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  sandbox.preguntaInicialMostrada = false;
  saludosModo = "404";
  llamadasFetch.length = 0;
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  vozRespuestas = [200];
  sandbox.saludoUnaVez();
  await sleep(600);
  const textosVoz = cuerposFetch.filter((c) => String(c.url).endsWith("/voz"))
    .map((c) => String((c.body && c.body.texto) || ""))
    // hablar() antepone «Di esto con <estilo>: » a cada trozo; se quita
    // para comparar con el texto neutro (los trozos, en orden, lo forman).
    .map((t) => t.replace(/^Di esto con [^:]+: /, ""));
  const hablado = textosVoz.join(" ");
  check("Y3 sin fichero, el respaldo por /voz habla el texto neutro completo",
    textosVoz.length >= 1 && hablado.indexOf(sandbox.SALUDO_NEUTRO) !== -1,
    "voz=" + JSON.stringify(textosVoz));
  saludosModo = "ok";

  /* ================= Z) Frase de estilo limpia, sin números ================= */
  // Hallazgo 02:44: saludo-noche-2.wav es la voz objetivo y su receta es
  // la frase limpia; los números diluyen el efecto y ya no entran en la
  // frase que se le pasa al modelo (ni /voz ni Live). Los números siguen
  // en confirmaciones, registro y la línea de niveles de Live.
  function estiloLimpio(s) {
    return s.indexOf("nivel") === -1 && !/[0-9]/.test(s);
  }
  resetNiveles();
  sandbox.nivelesVoz.calmada = 2;
  sandbox.nivelesVoz.joven = 2;
  sandbox.nivelesVoz.sensual = 5;
  sandbox.nivelesVoz.dulce = 1;
  sandbox.sincronizarEstiloVoz();
  check("Z1 el ejemplo de Juanfran: calmada 2, joven 2, sensual 5, dulce 1",
    sandbox.estiloVoz === "voz calmada, joven, cálida, cariñosa y dulce, un poco más calmada y joven, y muy sensual",
    sandbox.estiloVoz);
  check("Z2 esa frase no lleva «nivel» ni dígitos",
    estiloLimpio(sandbox.estiloVoz), sandbox.estiloVoz);
  // Z3: barrido — ningún estado de niveles mete números en la frase.
  const estadosNiveles = [
    { calmada: 0, joven: 0, "cálida": 0, "cariñosa": 0, sensual: 0, dulce: 0, alegre: 0, "pícara": 0, traviesa: 0, despacio: 0, aguda: 0 },
    { calmada: 5, joven: 5, "cálida": 5, "cariñosa": 5, sensual: 5, dulce: 5, alegre: 5, "pícara": 5, traviesa: 5, despacio: 5, aguda: 5 },
    { calmada: 3, joven: 1, "cálida": 0, "cariñosa": 2, sensual: 4, dulce: 0, alegre: 3, "pícara": 1, traviesa: 2, despacio: 5, aguda: 0 },
  ];
  let barridoOk = true;
  let barridoVisto = "";
  estadosNiveles.forEach((est) => {
    Object.keys(est).forEach((r) => { sandbox.nivelesVoz[r] = est[r]; });
    sandbox.sincronizarEstiloVoz();
    barridoVisto += " [" + sandbox.estiloVoz + "]";
    if (!estiloLimpio(sandbox.estiloVoz) || sandbox.estiloVoz.indexOf("voz ") !== 0) barridoOk = false;
  });
  check("Z3 en todos los estados (todo 0, todo 5, mezclado) la frase es limpia y empieza por «voz»",
    barridoOk, barridoVisto);
  // Z4: en la instrucción Live, el estilo es limpio y la línea de niveles
  // sigue llevando los números.
  resetNiveles();
  sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  sandbox.aplicarAjusteVoz({ rasgo: "sensual" }); // sensual 2
  const instZ = sandbox.instruccionLive(false);
  const mHabla = instZ.match(/Habla con [^.]*\./);
  check("Z4 la instrucción Live habla con el estilo limpio",
    !!mHabla && mHabla[0] === "Habla con voz calmada, joven, cálida, cariñosa y sensual, y un poco más sensual." &&
    estiloLimpio(mHabla[0]),
    mHabla && mHabla[0]);
  check("Z5 ...pero su línea de niveles sigue llevando los números reales",
    instZ.indexOf("Tus niveles de voz, de 0 a 5, son ahora mismo: ") !== -1 &&
    instZ.indexOf("sensual 2") !== -1,
    instZ.slice(instZ.indexOf("Tus niveles"), instZ.indexOf("Tus niveles") + 160));
  // Z6: /voz recibe la frase limpia; la confirmación y el registro, los números.
  resetNiveles();
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  vozRespuestas = [200];
  const confZ = sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  const evZ = (sandbox.registroAuditoria || []).find((e) => e.tipo === "ajuste_voz");
  check("Z6 el texto para /voz es limpio y la confirmación y el registro llevan los números",
    estiloLimpio(sandbox.textoConEstilo("Hola.")) &&
    sandbox.textoConEstilo("Hola.") === "Di esto con voz calmada, joven, cálida, cariñosa y sensual: Hola." &&
    confZ.indexOf("(nivel 1 de 5)") !== -1 &&
    !!evZ && String(evZ.detalle || "").indexOf("niveles=") !== -1,
    "texto=" + sandbox.textoConEstilo("Hola.") + " conf=" + confZ + " ev=" + JSON.stringify(evZ));

  console.log("\n" + passed + " PASS, " + failed + " FAIL");
  if (failed) { console.log("Fallos: " + fallos.join(", ")); process.exit(1); }
}

main().catch((e) => { console.log("FAIL  error en los tests: " + (e && e.stack || e)); process.exit(1); });
