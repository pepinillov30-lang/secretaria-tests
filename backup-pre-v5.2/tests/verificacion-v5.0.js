#!/usr/bin/env node
/* Verificación v5.0 — stubs de DOM en Node (sin navegador).
   Novedades sobre la v4.2.1:
   F) saludo pregrabado con la voz Despina de la muestra (9 ficheros,
      uno por franja y variante; si el fichero falla, /voz como siempre);
   G) ajuste de voz con las palabras de Juanfran (frases naturales de
      la conversación del 8 de diciembre, «Espina» = Despina, pregunta
      vaga que pide precisión en vez de «no puedo»);
   H) envío a Muse con sus palabras («¿puedes mandarle esta
      conversación a Muse?», «pásale un resumen…», «lo puedes enviar
      directamente») + frase mezclada determinista (se envía aparte y
      el resto va al cerebro);
   I) pregunta por su propia voz: responde con la voz real (nunca el
      cerebro) + la instrucción Live lleva su nombre y las órdenes;
   J) voz por defecto Despina (calmada) y versión 5.0 visible.
   Se mantienen C (whitelist 'registro'), D (HTMLCollection) y E. */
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
let saludosModo = "ok"; // "ok" | "404" (saludo pregrabado)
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

  /* ================= C) Worker: tipo 'registro' permitido ================= */
  check("C1 el Worker acepta el tipo 'registro' en /buzon",
    WORKER.indexOf('["resumen", "conversacion", "nota", "registro"]') !== -1,
    "la whitelist no incluye 'registro'");
  check("C2 el Worker sigue rechazando tipos desconocidos",
    WORKER.indexOf("buzon_invalido") !== -1 &&
    WORKER.indexOf('["resumen", "conversacion", "nota", "registro"]') !== -1);

  // El cliente manda el registro como tipo 'registro' y el stub lo acepta.
  cuerposFetch.length = 0;
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.registrarEvento("prueba_c1", "evento de prueba v4.2.1");
  const okReg = await sandbox.enviarRegistroABuzon(true);
  const postReg = cuerposFetch.find((c) => String(c.url).endsWith("/buzon"));
  check("C3 enviarRegistroABuzon hace POST /buzon tipo registro y devuelve true",
    okReg === true && !!postReg && postReg.body.tipo === "registro",
    JSON.stringify(postReg && postReg.body));

  // Con el Worker devolviendo 400 (la v4.2 antes del arreglo), el envío
  // falla de forma visible y devuelve false.
  buzonModo = "falla";
  const okRegFalla = await sandbox.enviarRegistroABuzon(true);
  check("C4 si el Worker devuelve 400, enviarRegistroABuzon devuelve false",
    okRegFalla === false, "devuelve " + okRegFalla);
  buzonModo = "ok";

  /* ================= D) Fallo 2: marca y confirmación con HTMLCollection real ================= */
  const lista = documentStub.getElementById("listaProbarVoces");
  // Normalizar a Despina con los children de verdad (array del stub).
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  // Simular el navegador real: children es una HTMLCollection, que NO
  // tiene forEach. Con el código viejo, marcarVozElegidaEnLista
  // lanzaba TypeError aquí mismo.
  const filasReales = [...lista.children];
  const coleccionReal = { length: filasReales.length };
  filasReales.forEach((f, i) => { coleccionReal[i] = f; });
  lista.children = coleccionReal;
  const marcaDe = (voz) => {
    for (let i = 0; i < coleccionReal.length; i++) {
      const f = coleccionReal[i];
      if (f.getAttribute("data-voz") === voz) return f._marcaElegida.textContent;
    }
    return null;
  };

  let confSulafat = null;
  let tiroExcepcion = false;
  try {
    confSulafat = sandbox.aplicarAjusteVoz({ voz: "Sulafat" });
  } catch (e) { tiroExcepcion = true; }
  check("D1 aplicarAjusteVoz con HTMLCollection real NO lanza excepciones",
    !tiroExcepcion && typeof confSulafat === "string" && confSulafat.length > 0,
    "conf=" + confSulafat);
  check("D2 «habla con Sulafat» cambia vozElegida Y vozLive",
    sandbox.vozElegida === "Sulafat" && sandbox.vozLive === "Sulafat",
    "voz=" + sandbox.vozElegida + " vozLive=" + sandbox.vozLive);
  check("D3 los dos desplegables muestran Sulafat",
    documentStub.getElementById("selectorVoz").value === "Sulafat" &&
    documentStub.getElementById("selectorVozLive").value === "Sulafat");
  check("D4 la marca «· elegida» se mueve a Sulafat y sale de Despina",
    marcaDe("Sulafat") === " · elegida" && marcaDe("Despina") === "",
    "Sulafat=" + JSON.stringify(marcaDe("Sulafat")) + " Despina=" + JSON.stringify(marcaDe("Despina")));
  check("D5 la confirmación nombra la voz nueva",
    confSulafat === "De acuerdo, a partir de ahora hablo con la voz de Sulafat.", confSulafat);

  // Vuelta a Despina (también con la colección real) y luego el camino
  // completo por procesarTexto: la confirmación pinta línea en la
  // conversación y se habla.
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  check("D6 vuelta a Despina: la marca vuelve a Despina",
    marcaDe("Despina") === " · elegida" && marcaDe("Sulafat") === "");
  const zona = documentStub.getElementById("zonaConversacion");
  const lineasAntes = zona.children.length;
  sandbox.registroConversacion = [];
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("habla con Sulafat");
  await sleep(250);
  const lineasDespues = zona.children.length;
  const ultimaLinea = lineasDespues ? textoLinea(zona.children[lineasDespues - 1]) : "";
  const penultimaLinea = lineasDespues > 1 ? textoLinea(zona.children[lineasDespues - 2]) : "";
  check("D7 «habla con Sulafat» pinta 2 líneas en la conversación (yo + ella)",
    lineasDespues === lineasAntes + 2,
    "antes=" + lineasAntes + " despues=" + lineasDespues);
  check("D8 la línea «yo» es el comando y la línea «ella» la confirmación",
    penultimaLinea.indexOf("habla con Sulafat") !== -1 &&
    ultimaLinea.indexOf("hablo con la voz de Sulafat") !== -1,
    "penultima=" + penultimaLinea + " | ultima=" + ultimaLinea);
  check("D9 «habla con Sulafat» NO va al cerebro",
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")));
  const vozConf = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("D10 la confirmación se habla por /voz con la voz nueva",
    !!vozConf && vozConf.body.texto.indexOf("hablo con la voz de Sulafat") !== -1,
    JSON.stringify(vozConf && vozConf.body));
  check("D11 tras procesarTexto la marca sigue en Sulafat",
    marcaDe("Sulafat") === " · elegida" && marcaDe("Despina") === "");

  // Cambio manual en el desplegable, también con la colección real.
  const sel = documentStub.getElementById("selectorVoz");
  sel.value = "Leda";
  sel.dispatch("change");
  check("D12 cambiar el desplegable a mano actualiza voz y marca (sin lanzar)",
    sandbox.vozElegida === "Leda" && marcaDe("Leda") === " · elegida" &&
    marcaDe("Sulafat") === "",
    "voz=" + sandbox.vozElegida + " Leda=" + JSON.stringify(marcaDe("Leda")));
  // Restaurar: Despina y children normales (array) para el resto.
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  lista.children = filasReales;

  /* ================= E) Envío a Muse por voz ================= */
  const frasesEnvio = [
    "envíale esto a Muse",
    "Envíale esto a Muse.",
    "envíale esto a Muse por favor",
    "por favor envíale esto a Muse",
    "mándale esto a Muse",
    "envía esto a Muse",
    "envíale esta conversación a Muse",
    "mándaselo a Muse",
    "envíale el resumen a Muse",
    "envíale esto a Muse?",
    // v5.0: las palabras reales de Juanfran (conversación 8 dic 21:52).
    "¿puedes mandarle esta conversación a Muse?",
    "Vale, ¿puedes mandarle esta conversación a Muse?",
    "pásale un resumen de esta conversación a Muse",
    "puedes pasarle este reporte a Muse",
    "Lo puedes enviar directamente.",
    "quiero enviarle esto a Muse",
    "envíalo directamente",
  ];
  frasesEnvio.forEach((frase) => {
    check("E1 detectarEnvioAMuse reconoce «" + frase + "»",
      sandbox.detectarEnvioAMuse(frase) === true,
      String(sandbox.detectarEnvioAMuse(frase)));
  });
  // v5.0: las mezcladas YA son envío (se envía aparte y el resto va al
  // cerebro); «quiero enviarle esto a Muse» también es envío.
  const frasesNoEnvio = [
    "apunta que tengo médico",
    "envíale esto a Juan",
    "mándale esto a Xavi",
    "voy a enviar un correo a Muse",
    "",
  ];
  frasesNoEnvio.forEach((frase) => {
    check("E2 «" + (frase || "(vacía)") + "» NO es un envío a Muse",
      sandbox.detectarEnvioAMuse(frase) === false,
      String(sandbox.detectarEnvioAMuse(frase)));
  });

  // E3: con conversación, manda la conversación (sin incluir el comando).
  sandbox.registroConversacion = [
    { quien: "yo", texto: "hola, prueba de envío", hora: new Date().toISOString() },
    { quien: "ella", texto: "hola Juanfran, dime", hora: new Date().toISOString() },
  ];
  sandbox.guardarRegistroConversacion();
  const notasAntesE3 = sandbox.notas.length;
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  buzonModo = "ok";
  await sandbox.procesarTexto("envíale esto a Muse");
  await sleep(250);
  const postConv = cuerposFetch.find((c) => String(c.url).endsWith("/buzon") && c.body.tipo === "conversacion");
  check("E3 con conversación, procesarTexto manda tipo 'conversacion' al buzón",
    !!postConv && postConv.body.texto.indexOf("hola, prueba de envío") !== -1,
    JSON.stringify(postConv && postConv.body.texto.slice(0, 160)));
  check("E4 el envío NO incluye el propio comando «envíale esto a Muse»",
    !!postConv && postConv.body.texto.indexOf("envíale esto a Muse") === -1,
    JSON.stringify(postConv && postConv.body.texto.slice(0, 160)));
  check("E5 el envío por voz NO va al cerebro ni crea nota",
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")) &&
    sandbox.notas.length === notasAntesE3,
    "notas=" + sandbox.notas.length + " antes=" + notasAntesE3);
  const vozOk = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("E6 la confirmación se habla: «ya se lo he enviado a Muse»",
    !!vozOk && vozOk.body.texto.indexOf("ya se lo he enviado a Muse") !== -1,
    JSON.stringify(vozOk && vozOk.body));
  check("E7 el envío queda como turno yo+ella en la conversación",
    sandbox.registroConversacion.length >= 4 &&
    sandbox.registroConversacion[sandbox.registroConversacion.length - 2].texto === "envíale esto a Muse" &&
    sandbox.registroConversacion[sandbox.registroConversacion.length - 1].texto.indexOf("ya se lo he enviado a Muse") !== -1,
    JSON.stringify(sandbox.registroConversacion.slice(-2)));

  // E8: sin conversación pero con notas, manda el resumen.
  sandbox.registroConversacion = [];
  sandbox.guardarRegistroConversacion();
  sandbox.notas = [];
  store.delete("secretaria_notas_v1");
  store.delete("secretaria_para_muse");
  sandbox.anadirNota("nota para el resumen por voz", { resumen: "prueba envio" });
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("mándaselo a Muse");
  await sleep(250);
  const postRes = cuerposFetch.find((c) => String(c.url).endsWith("/buzon") && c.body.tipo === "resumen");
  check("E8 sin conversación pero con notas, manda tipo 'resumen'",
    !!postRes && postRes.body.texto.indexOf("RESUMEN PARA CLAUDE") !== -1,
    JSON.stringify(postRes && (postRes.body.texto || "").slice(0, 120)));
  const vozRes = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("E9 con resumen, también confirma hablando",
    !!vozRes && vozRes.body.texto.indexOf("ya se lo he enviado a Muse") !== -1);

  // E10: sin nada que enviar, lo dice y no llama al buzón.
  sandbox.registroConversacion = [];
  sandbox.guardarRegistroConversacion();
  sandbox.notas = [];
  store.delete("secretaria_notas_v1");
  store.delete("secretaria_para_muse");
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("envíale esto a Muse");
  await sleep(250);
  check("E10 sin nada que enviar, NO llama al buzón",
    !cuerposFetch.some((c) => String(c.url).endsWith("/buzon")));
  const vozNada = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("E11 sin nada que enviar, lo dice: «No hay nada que enviarle»",
    !!vozNada && vozNada.body.texto.indexOf("No hay nada que enviarle a Muse") !== -1,
    JSON.stringify(vozNada && vozNada.body));

  // E12: si el buzón falla, habla el fallo (no el éxito).
  sandbox.registroConversacion = [
    { quien: "yo", texto: "prueba de fallo", hora: new Date().toISOString() },
  ];
  sandbox.guardarRegistroConversacion();
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  buzonModo = "falla";
  await sandbox.procesarTexto("envíale esto a Muse");
  await sleep(250);
  const vozFallo = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("E12 si el buzón falla, habla «No he podido enviárselo, inténtalo con el botón»",
    !!vozFallo && vozFallo.body.texto.indexOf("No he podido enviárselo, inténtalo con el botón") !== -1,
    JSON.stringify(vozFallo && vozFallo.body));
  buzonModo = "ok";

  // E13: enviarABuzon devuelve true/false según llegue o no.
  const okBuzon = await sandbox.enviarABuzon("nota", "prueba de booleano");
  check("E13 enviarABuzon devuelve true cuando el buzón responde ok",
    okBuzon === true, "devuelve " + okBuzon);
  buzonModo = "falla";
  const okBuzonFalla = await sandbox.enviarABuzon("nota", "prueba de booleano");
  check("E14 enviarABuzon devuelve false cuando el buzón falla",
    okBuzonFalla === false, "devuelve " + okBuzonFalla);
  buzonModo = "ok";

  // E15: cableado Live — el turno «yo» de la conversación pasa por el detector.
  check("E15 el turno «yo» de Live pasa por detectarEnvioAMuse (cableado)",
    pageJS.indexOf("detectarEnvioAMuse(live.pendienteEl)") !== -1);

  // E16: frase mezclada — se envía aparte Y el resto va al cerebro.
  check("E16 restoSinEnvio quita la cláusula y deja el resto",
    sandbox.restoSinEnvio("envíale esto a Muse y apúntame que tengo médico") === "apúntame que tengo médico" &&
    sandbox.restoSinEnvio("apúntame que tengo médico y envíale esto a Muse") === "apúntame que tengo médico" &&
    sandbox.restoSinEnvio("envíale esto a Muse") === "" &&
    sandbox.restoSinEnvio("¿puedes mandarle esta conversación a Muse?") === "");
  sandbox.registroConversacion = [
    { quien: "yo", texto: "prueba mezclada", hora: new Date().toISOString() },
  ];
  sandbox.guardarRegistroConversacion();
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("envíale esto a Muse y apúntame que tengo médico");
  await sleep(400);
  const postMezcla = cuerposFetch.find((c) => String(c.url).endsWith("/buzon") && c.body.tipo === "conversacion");
  const cerebroMezcla = cuerposFetch.find((c) => String(c.url).endsWith("/procesar2"));
  check("E17 la mezclada envía al buzón Y pasa el resto al cerebro",
    !!postMezcla && !!cerebroMezcla &&
    JSON.stringify(cerebroMezcla.body).indexOf("tengo") !== -1,
    "buzon=" + !!postMezcla + " cerebro=" + JSON.stringify(cerebroMezcla && cerebroMezcla.body));


  /* ================= F) Saludo pregrabado ================= */
  const franjas = ["manana", "tarde", "noche"];
  let saludosOk = true;
  franjas.forEach((fr) => {
    for (let i = 0; i < 3; i++) {
      const p = SITE + "/saludos/saludo-" + fr + "-" + i + ".wav";
      if (!fs.existsSync(p)) { saludosOk = false; break; }
      const buf = fs.readFileSync(p);
      if (buf.length < 50000 || buf.toString("latin1", 0, 4) !== "RIFF") saludosOk = false;
    }
  });
  check("F1 existen los 9 saludos pregrabados y son WAV válidos (>50 KB)",
    saludosOk);
  check("F2 el saludo usa el fichero local por franja y variante",
    pageJS.indexOf('saludos/saludo-" + franja + "-" + idx + ".wav') !== -1);
  // F3: con el fichero disponible, el saludo suena por el camino pregrabado.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  saludosModo = "ok";
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  sandbox.saludoUnaVez();
  await sleep(400);
  const evSaludo = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo");
  check("F3 con el fichero, el saludo queda registrado como camino=pregrabado",
    !!evSaludo && String(evSaludo.detalle || "").indexOf("camino=pregrabado") !== -1,
    JSON.stringify(evSaludo));
  check("F4 con el fichero, el saludo NO llama a /voz",
    vozLlamadas === 0, "llamadas /voz=" + vozLlamadas);
  const saludoMostrado = estados.length ? estados[estados.length - 1] : "";
  const horaAhora = new Date().getHours();
  const franjaAhora = horaAhora < 12 ? "manana" : (horaAhora < 21 ? "tarde" : "noche");
  const idxAhora = new Date().getDate() % 3;
  check("F5 el texto mostrado es el saludo de su franja y variante",
    saludoMostrado === sandbox.SALUDOS[franjaAhora][idxAhora],
    JSON.stringify(saludoMostrado));
  // F6: sin fichero, cae a /voz como siempre.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  saludosModo = "404";
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  vozRespuestas = [200];
  sandbox.saludoUnaVez();
  await sleep(600);
  const evSaludo2 = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo");
  check("F6 sin fichero, el saludo cae a /voz (camino=gemini)",
    vozLlamadas >= 1 && !!evSaludo2 && String(evSaludo2.detalle || "").indexOf("camino=gemini") !== -1,
    "voz=" + vozLlamadas + " ev=" + JSON.stringify(evSaludo2));
  saludosModo = "ok";

  /* ================= F7) El fallo del pregrabado deja rastro ================= */
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  saludosModo = "404";
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  sandbox.saludoUnaVez();
  await sleep(600);
  const evFalloPreg = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo_pregrabado");
  check("F7 sin fichero, el motivo del fallo queda en el registro",
    !!evFalloPreg && String(evFalloPreg.detalle || "").indexOf("fallo fetch") !== -1,
    JSON.stringify(evFalloPreg));
  saludosModo = "ok";

  /* ================= G) Ajuste de voz con sus palabras ================= */
  const casosAjuste = [
    ["habla más sensual", { rasgo: "sensual" }],
    ["habla más joven", { rasgo: "joven" }],
    ["me gustaría un poquito más joven, ¿tú puedes corregirla?", { rasgo: "joven" }],
    ["pon la voz calmada", { rasgo: "calmada" }],
    ["pon la voz más calmada", { rasgo: "calmada" }],
    ["quiero la voz cálida", { rasgo: "calida" }],
    ["habla con Sulafat", { voz: "Sulafat" }],
    ["usa la voz de Espina", { voz: "Despina" }],
    ["cambia a Despina", { voz: "Despina" }],
    ["pon la voz de Sulafat", { voz: "Sulafat" }],
    ["así está bien", { confirmar: true }],
    ["¿Podemos modificar un poco tu voz?", { vago: true }],
    ["¿Podemos ajustar tu voz?", { vago: true }],
    ["Se supone que en la última actualización ya podías tú ajustarla. La voz.", { vago: true }],
    ["apunta que tengo médico", null],
    ["habla más joven y apúntame que tengo médico", null],
    ["mi hijo es más joven que yo", null],
    ["No cargues la voz, que oigo en ajustes no es la misma que suena aquí.", null],
  ];
  casosAjuste.forEach(([frase, esperado]) => {
    const got = sandbox.detectarAjusteVoz(frase);
    const igual = esperado === null ? got === null :
      (!!got && Object.keys(esperado).every((k) => got[k] === esperado[k]));
    check("G1 detectarAjusteVoz «" + frase + "»",
      igual, "obtenido=" + JSON.stringify(got) + " esperado=" + JSON.stringify(esperado));
  });
  // G2: el rasgo se aplica por dictado y no va al cerebro.
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  const estiloAntes = sandbox.estiloVoz;
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("pon la voz más sensual");
  await sleep(250);
  check("G2 «pon la voz más sensual» añade el rasgo al estilo y no va al cerebro",
    sandbox.estiloVoz.indexOf("sensual") !== -1 &&
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")),
    "estilo=" + sandbox.estiloVoz);
  // G3: «Espina» es Despina aunque la voz actual sea Sulafat.
  sandbox.aplicarAjusteVoz({ voz: "Sulafat" });
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("usa la voz de Espina");
  await sleep(250);
  check("G3 «usa la voz de Espina» cambia a Despina (transcripción sin D)",
    sandbox.vozElegida === "Despina" && sandbox.vozLive === "Despina",
    "voz=" + sandbox.vozElegida);
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  // G4: la pregunta vaga pide precisión en vez de ir al cerebro.
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("¿Podemos modificar un poco tu voz?");
  await sleep(250);
  const vozVaga = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("G4 la pregunta vaga responde cómo la quiere (sin cerebro)",
    !!vozVaga && vozVaga.body.texto.indexOf("dime cómo la quieres") !== -1 &&
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")),
    JSON.stringify(vozVaga && vozVaga.body));
  // Restaurar el estilo para no contaminar el resto.
  sandbox.estiloVoz = estiloAntes;

  /* ================= H) Pregunta por su propia voz ================= */
  const casosPregunta = [
    ["¿qué voz estás usando?", true],
    ["¿qué voz tienes?", true],
    ["¿qué voz usas?", true],
    ["¿cómo se llama tu voz?", true],
    ["¿de dónde sale tu voz?", true],
    ["¿por qué no suenas como la voz que yo elijo?", false],
    ["No cargues la voz, que oigo en ajustes no es la misma que suena aquí.", false],
    ["apunta que tengo médico", false],
  ];
  casosPregunta.forEach(([frase, esperado]) => {
    check("H1 detectarPreguntaVoz «" + frase + "»",
      sandbox.detectarPreguntaVoz(frase) === esperado);
  });
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("¿qué voz estás usando?");
  await sleep(250);
  const vozPreg = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("H2 la pregunta se responde con la voz real (Despina, calmada), sin cerebro",
    !!vozPreg && vozPreg.body.texto.indexOf("Despina") !== -1 &&
    vozPreg.body.texto.indexOf("calmada") !== -1 &&
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")),
    JSON.stringify(vozPreg && vozPreg.body));
  sandbox.vozLive = "Sulafat";
  check("H3 si vozLive difiere, la respuesta lo dice",
    sandbox.respuestaVozPropia().indexOf("En conversación uso Sulafat") !== -1,
    sandbox.respuestaVozPropia());
  sandbox.vozLive = "Despina";

  /* ================= I) Instrucción Live: sabe quién es ================= */
  sandbox.aplicarAjusteVoz({ voz: "Despina" });
  const inst = sandbox.instruccionLive(false);
  check("I1 la instrucción Live dice su voz real (Despina, la voz calmada)",
    inst.indexOf("Tu voz es Despina") !== -1 && inst.indexOf("la voz calmada") !== -1);
  check("I2 la instrucción Live prohíbe el «no puedo» y da las órdenes",
    inst.indexOf("no digas que no puedes") !== -1 &&
    inst.indexOf("habla más joven") !== -1 &&
    inst.indexOf("envíale esto a Muse") !== -1);
  check("I3 el turno «yo» de Live pasa por detectarPreguntaVoz (cableado)",
    pageJS.indexOf("detectarPreguntaVoz(live.pendienteEl)") !== -1);

  /* ================= J) Voz por defecto y versión ================= */
  check("J1 los dos defaults son Despina (calmada), sin rastro de Sulafat",
    (pageJS.match(/return "Despina";/g) || []).length === 2 &&
    pageJS.indexOf('return "Sulafat";') === -1);
  const raizV5 = fs.readFileSync(ROOT + "/index.html", "utf-8");
  check("J2 título y letreros dicen v5.1",
    raizV5.indexOf("<title>Secretaria — v5.1</title>") !== -1 &&
    (raizV5.match(/Versión 5.1/g) || []).length === 2);
  check("J3 el registro de auditoría dice v5.1",
    pageJS.indexOf("secretaria v5.1") !== -1);
  check("J4 el evento de arranque dice v5.1 (sin rastro de v5.0 ni v4.2)",
    pageJS.indexOf('"v5.1 voz="') !== -1 &&
    pageJS.indexOf('"v4.2 voz="') === -1 &&
    pageJS.indexOf('"v5.0 voz="') === -1);

  /* ================= Cruce y greps ================= */
  const raiz = fs.readFileSync(ROOT + "/index.html", "utf-8");
  const site = fs.readFileSync(SITE + "/index.html", "utf-8");
  check("X1 raíz y site/index.html son idénticas", raiz === site);
  check("X2 la página no contiene claves ni «Knuckles»",
    raiz.indexOf("AIza") === -1 && raiz.indexOf("Knuckles") === -1);
  check("X3 el Worker no contiene claves ni «Knuckles»",
    WORKER.indexOf("AIza") === -1 && WORKER.indexOf("Knuckles") === -1);
  check("X4 backup-pre-v5.0 existe (pagina, site y worker)",
    fs.existsSync(ROOT + "/backup-pre-v5.0/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.0/site/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.0/worker.js.bak-pre-v5.0"));
  check("X5 RESTAURAR-v5.0.md existe con los pasos de vuelta atrás",
    fs.existsSync(ROOT + "/RESTAURAR-v5.0.md") &&
    fs.readFileSync(ROOT + "/RESTAURAR-v5.0.md", "utf-8").indexOf("backup-pre-v5.0") !== -1);

  console.log("\n" + passed + " PASS, " + failed + " FAIL");
  if (failed) { console.log("Fallos: " + fallos.join(", ")); process.exit(1); }
}

main().catch((e) => { console.log("FAIL  error en los tests: " + (e && e.stack || e)); process.exit(1); });
