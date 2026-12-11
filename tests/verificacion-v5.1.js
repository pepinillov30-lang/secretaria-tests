#!/usr/bin/env node
/* Verificación v5.1 — stubs de DOM en Node (sin navegador).
   Novedades sobre la v5.0:
   K) niveles de voz de verdad (0-5 por rasgo, persistidos): «habla más
      X» sube 1 y «habla menos X» baja 1, con tope 5 y suelo 0; el estilo
      para /voz y Live se deriva de los niveles (frase limpia, sin
      números: «un poco más X», «muy X»; los números solo en
      confirmaciones, registro y la línea de niveles de Live);
   L) rasgos nuevos (dulce, alegre, pícara; seductora = sensual) y
      frases combinadas («más sensual y dulce» sube las dos);
   M) en Live, la instrucción y la línea de sistema llevan el
      RESULTADO ya aplicado (con niveles): el modelo confirma
      directamente en vez de pedir la frase exacta;
   N) wake lock: la pantalla no se apaga en conversación Live ni en
      dictado por turnos (con release y re-request al volver a verse);
   O) sin regresión (defaults Despina, saludo pregrabado, envío,
      pregunta de voz, versión 5.1 visible).
   Se mantienen C (whitelist 'registro'), D (HTMLCollection), E, F, G,
   H, I y J en sus suites (v4, v4.1, v4.2, v4.2.1, v5.0). */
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
      // v5.2: el saludo pregrabado exige blob.type audio/* (Pages devuelve
      // 200 con HTML para ficheros que no existen); el stub imita un WAV real.
      return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["wav-falso"], { type: "audio/wav" }) });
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

  // Reset de niveles al default (la página arranca con el default, pero
  // cada sección toca niveles y hay que dejarlo limpio entre secciones).
  const NIVELES_DEFECTO = { calmada: 1, joven: 1, "cálida": 1, "cariñosa": 1, sensual: 0, dulce: 0, alegre: 0, "pícara": 0, traviesa: 0, despacio: 0, aguda: 0 };
  function resetNiveles() {
    sandbox.nivelesVoz = Object.assign({}, NIVELES_DEFECTO);
    sandbox.sincronizarEstiloVoz();
  }
  function evAjuste() {
    return (sandbox.registroAuditoria || []).filter((e) => e.tipo === "ajuste_voz");
  }
  function evWake() {
    return (sandbox.registroAuditoria || []).filter((e) => e.tipo === "wake_lock");
  }

  /* ================= K) Niveles de voz de verdad ================= */
  resetNiveles();
  check("K1 niveles por defecto: calmada/joven/cálida/cariñosa a 1, resto a 0",
    sandbox.nivelesVoz.calmada === 1 && sandbox.nivelesVoz.joven === 1 &&
    sandbox.nivelesVoz["cálida"] === 1 && sandbox.nivelesVoz["cariñosa"] === 1 &&
    sandbox.nivelesVoz.sensual === 0 && sandbox.nivelesVoz.dulce === 0 &&
    sandbox.nivelesVoz.alegre === 0 && sandbox.nivelesVoz["pícara"] === 0 &&
    sandbox.nivelesVoz.traviesa === 0 && sandbox.nivelesVoz.despacio === 0 &&
    sandbox.nivelesVoz.aguda === 0,
    JSON.stringify(sandbox.nivelesVoz));
  check("K2 con los niveles por defecto, el estilo es el de siempre",
    sandbox.estiloVoz === "voz calmada, joven, cálida y cariñosa", sandbox.estiloVoz);

  // K3: «más sensual» sube 1 y se nota en el estilo y en la confirmación.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  const confSens1 = sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  check("K3 «más sensual» sube sensual a 1 y el estilo lo recoge",
    sandbox.nivelesVoz.sensual === 1 &&
    sandbox.estiloVoz === "voz calmada, joven, cálida, cariñosa y sensual",
    sandbox.estiloVoz);
  check("K4 la confirmación lleva el nivel nuevo",
    confSens1 === "De acuerdo, a partir de ahora hablo más sensual (nivel 1 de 5).", confSens1);

  // K5: segunda vez, sube a 2 y el estilo lo dice con palabras, sin números.
  const confSens2 = sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  check("K5 segunda vez «más sensual»: nivel 2 y estilo limpio («un poco más sensual»)",
    sandbox.nivelesVoz.sensual === 2 &&
    sandbox.estiloVoz === "voz calmada, joven, cálida, cariñosa y sensual, y un poco más sensual" &&
    confSens2 === "De acuerdo, a partir de ahora hablo más sensual (nivel 2 de 5).",
    sandbox.estiloVoz + " | " + confSens2);

  // K6: «menos» baja 1.
  const confSensMenos = sandbox.aplicarAjusteVoz({ rasgo: "sensual", direccion: "menos" });
  check("K6 «menos sensual» baja a 1",
    sandbox.nivelesVoz.sensual === 1 &&
    confSensMenos === "De acuerdo, a partir de ahora hablo menos sensual (nivel 1 de 5).",
    confSensMenos);

  // K7: tope 5 (no pasa de 5 y lo dice).
  sandbox.nivelesVoz.sensual = 5;
  sandbox.sincronizarEstiloVoz();
  const confTope = sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  check("K7 en nivel 5, «más sensual» no sube y avisa del máximo",
    sandbox.nivelesVoz.sensual === 5 &&
    confTope === "La voz sensual ya está al máximo (nivel 5 de 5).", confTope);

  // K8: suelo 0 (no baja de 0 y lo dice).
  sandbox.nivelesVoz["cálida"] = 0;
  sandbox.sincronizarEstiloVoz();
  const confSuelo = sandbox.aplicarAjusteVoz({ rasgo: "calida", direccion: "menos" });
  check("K8 en nivel 0, «menos cálida» no baja y avisa del mínimo",
    sandbox.nivelesVoz["cálida"] === 0 &&
    confSuelo === "La voz cálida ya está al mínimo (nivel 0 de 5).", confSuelo);

  // K9: persistencia en las dos claves.
  const nivGuardados = JSON.parse(store.get("secretaria_niveles_voz_v1") || "{}");
  check("K9 los niveles quedan persistidos en secretaria_niveles_voz_v1",
    nivGuardados.sensual === 5 && nivGuardados["cálida"] === 0,
    JSON.stringify(nivGuardados));
  check("K10 la clave vieja de estilo sigue guardando la frase derivada",
    store.get("secretaria_estilo_voz_v1") === sandbox.estiloVoz,
    String(store.get("secretaria_estilo_voz_v1")));

  // K11: el evento [ajuste_voz] registra los niveles nuevos.
  const evsAjuste = evAjuste();
  const ultimoAjuste = evsAjuste.length ? evsAjuste[evsAjuste.length - 1] : null;
  check("K11 el evento [ajuste_voz] lleva los niveles nuevos",
    !!ultimoAjuste && String(ultimoAjuste.detalle || "").indexOf("niveles=") !== -1 &&
    String(ultimoAjuste.detalle || "").indexOf("cálida:0") !== -1,
    JSON.stringify(ultimoAjuste));

  // K12: /voz recibe el estilo derivado (limpio, sin números).
  resetNiveles();
  sandbox.nivelesVoz.sensual = 2;
  sandbox.sincronizarEstiloVoz();
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.hablar("Prueba de niveles.");
  const llamadaNiv = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("K12 hablar() antepone el estilo limpio a /voz",
    !!llamadaNiv && llamadaNiv.body.texto ===
    "Di esto con voz calmada, joven, cálida, cariñosa y sensual, y un poco más sensual: Prueba de niveles.",
    JSON.stringify(llamadaNiv && llamadaNiv.body));

  // K13: migración desde el estilo viejo (cadena) sin clave de niveles.
  store.delete("secretaria_niveles_voz_v1");
  store.set("secretaria_estilo_voz_v1", "voz calmada, joven, cálida y cariñosa, sensual");
  const mig = sandbox.cargarNivelesVoz();
  check("K13 migración: el estilo viejo con sensual migra a sensual 1, resto default",
    mig.sensual === 1 && mig.calmada === 1 && mig.joven === 1 &&
    mig["cálida"] === 1 && mig["cariñosa"] === 1 && mig.dulce === 0,
    JSON.stringify(mig));
  store.delete("secretaria_estilo_voz_v1");
  const migDef = sandbox.cargarNivelesVoz();
  check("K14 migración: sin ninguna clave guardada, parte del default",
    migDef.sensual === 0 && migDef.calmada === 1 && migDef.joven === 1,
    JSON.stringify(migDef));
  resetNiveles();

  /* ================= L) Rasgos nuevos, combinadas y «menos» ================= */
  const casosNuevos = [
    ["Habla más dulce", { rasgo: "dulce" }],
    ["habla más alegre", { rasgo: "alegre" }],
    ["habla más pícara", { rasgo: "picara" }],
    ["habla más seductora", { rasgo: "sensual" }],
    ["habla menos cálida", { rasgo: "calida", direccion: "menos" }],
    ["menos sensual", { rasgo: "sensual", direccion: "menos" }],
    ["un poquito más sensual", { rasgo: "sensual" }],
    ["me gustaría más dulce", { rasgo: "dulce" }],
    ["habla con Sulafat menos cálida", { voz: "Sulafat", rasgo: "calida", direccion: "menos" }],
  ];
  casosNuevos.forEach(([frase, esperado]) => {
    const got = sandbox.detectarAjusteVoz(frase);
    const igual = !!got && Object.keys(esperado).every((k) => got[k] === esperado[k]);
    check("L1 detectarAjusteVoz «" + frase + "»", igual,
      "obtenido=" + JSON.stringify(got) + " esperado=" + JSON.stringify(esperado));
  });
  // Combinadas: dos rasgos a la vez.
  const gotComb1 = sandbox.detectarAjusteVoz("más sensual y dulce");
  check("L2 «más sensual y dulce» detecta los dos rasgos con la misma dirección",
    !!gotComb1 && Array.isArray(gotComb1.rasgos) && gotComb1.rasgos.length === 2 &&
    gotComb1.rasgos[0].rasgo === "sensual" && gotComb1.rasgos[0].direccion === "mas" &&
    gotComb1.rasgos[1].rasgo === "dulce" && gotComb1.rasgos[1].direccion === "mas",
    JSON.stringify(gotComb1));
  const gotComb2 = sandbox.detectarAjusteVoz("habla más sensual y dulce");
  check("L3 «habla más sensual y dulce» detecta los dos rasgos",
    !!gotComb2 && Array.isArray(gotComb2.rasgos) && gotComb2.rasgos.length === 2 &&
    gotComb2.rasgos[0].rasgo === "sensual" && gotComb2.rasgos[1].rasgo === "dulce",
    JSON.stringify(gotComb2));
  const gotComb3 = sandbox.detectarAjusteVoz("habla menos cálida y menos dulce");
  check("L4 «habla menos cálida y menos dulce» baja los dos",
    !!gotComb3 && Array.isArray(gotComb3.rasgos) && gotComb3.rasgos.length === 2 &&
    gotComb3.rasgos[0].rasgo === "calida" && gotComb3.rasgos[0].direccion === "menos" &&
    gotComb3.rasgos[1].rasgo === "dulce" && gotComb3.rasgos[1].direccion === "menos",
    JSON.stringify(gotComb3));
  // ...y NO confunde notas con ajustes de rasgos nuevos.
  ["mi hijo es más dulce que yo", "habla más dulce y apúntame que tengo médico"].forEach((frase) => {
    check("L5 «" + frase + "» NO es un ajuste",
      sandbox.detectarAjusteVoz(frase) === null,
      JSON.stringify(sandbox.detectarAjusteVoz(frase)));
  });
  // L6: la combinada se aplica por dictado (los dos niveles suben, sin cerebro).
  resetNiveles();
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("habla más sensual y dulce");
  await sleep(250);
  check("L6 «habla más sensual y dulce» sube sensual y dulce a 1, sin cerebro",
    sandbox.nivelesVoz.sensual === 1 && sandbox.nivelesVoz.dulce === 1 &&
    !cuerposFetch.some((c) => String(c.url).endsWith("/procesar2")),
    JSON.stringify(sandbox.nivelesVoz));
  const vozComb = cuerposFetch.find((c) => String(c.url).endsWith("/voz"));
  check("L7 la confirmación de la combinada nombra los dos rasgos con su nivel",
    !!vozComb && vozComb.body.texto.indexOf("más sensual (nivel 1 de 5)") !== -1 &&
    vozComb.body.texto.indexOf("más dulce (nivel 1 de 5)") !== -1,
    JSON.stringify(vozComb && vozComb.body));
  // L8: «menos» por dictado baja de verdad (antes era no-op).
  cuerposFetch.length = 0;
  vozRespuestas = [200];
  await sandbox.procesarTexto("habla menos cálida");
  await sleep(250);
  check("L8 «habla menos cálida» baja cálida de 1 a 0",
    sandbox.nivelesVoz["cálida"] === 0,
    JSON.stringify(sandbox.nivelesVoz));
  resetNiveles();

  /* ================= M) Live: resultado aplicado, no frase exacta ================= */
  resetNiveles();
  sandbox.aplicarAjusteVoz({ rasgo: "sensual" });
  sandbox.aplicarAjusteVoz({ rasgo: "sensual" }); // sensual 2
  const inst51 = sandbox.instruccionLive(false);
  check("M1 la instrucción Live lleva los niveles reales (sensual 2)",
    inst51.indexOf("Tus niveles de voz") !== -1 &&
    inst51.indexOf("sensual 2") !== -1 &&
    inst51.indexOf("di el nivel real") !== -1,
    inst51.slice(inst51.indexOf("Tus niveles"), inst51.indexOf("Tus niveles") + 220));
  check("M2 la regla de cambio dice que YA está cambiado y que confirme directo",
    inst51.indexOf("YA lo ha cambiado") !== -1 &&
    inst51.indexOf("Confírmaselo directamente") !== -1 &&
    inst51.indexOf("habla más joven") !== -1,
    inst51.slice(inst51.indexOf("Si te pide cambiar tu voz"), inst51.indexOf("Si te pide cambiar tu voz") + 400));
  check("M3 la redirección a la frase exacta ya no existe en la instrucción",
    inst51.indexOf("pídele que te lo diga así") === -1,
    "sigue la redirección vieja");
  check("M4 la instrucción sigue prohibiendo el «no puedo» y dando el envío",
    inst51.indexOf("no digas que no puedes") !== -1 &&
    inst51.indexOf("envíale esto a Muse") !== -1 &&
    inst51.indexOf("Tu voz es Despina") !== -1);
  // M5: la línea de sistema del turno Live lleva el resultado aplicado.
  const resLive = sandbox.resultadoAjusteLive({ rasgo: "sensual" });
  check("M5 resultadoAjusteLive dice el rasgo con su nivel",
    resLive === " Ya está cambiado: sensual nivel 2 de 5.", JSON.stringify(resLive));
  const resLiveVoz = sandbox.resultadoAjusteLive({ voz: "Sulafat" });
  check("M6 resultadoAjusteLive con cambio de voz nombra la voz y la reconexión",
    resLiveVoz.indexOf("voz Sulafat") !== -1 &&
    resLiveVoz.indexOf("se reconecta con la voz nueva") !== -1, JSON.stringify(resLiveVoz));
  check("M7 resultadoAjusteLive con vago o confirmar no añade nada",
    sandbox.resultadoAjusteLive({ vago: true }) === "" &&
    sandbox.resultadoAjusteLive({ confirmar: true }) === "");
  check("M8 el turno «yo» de Live usa la línea con el resultado aplicado",
    pageJS.indexOf("resultadoAjusteLive(ajusteLive)") !== -1 &&
    pageJS.indexOf("La voz en directo cambia en la próxima conexión.") === -1);
  resetNiveles();

  /* ================= N) Wake lock ================= */
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.wakeLockSentinel = null;
  wakeLockModo = "ok";
  wakeLockReleaseLlamado = false;
  const wlOk = await sandbox.pedirWakeLock();
  check("N1 pedirWakeLock con soporte devuelve true y deja centinela",
    wlOk === true && !!sandbox.wakeLockSentinel, "devuelve " + wlOk);
  check("N2 el wake lock queda en el registro como ok",
    evWake().some((e) => String(e.detalle || "").indexOf("ok") !== -1),
    JSON.stringify(evWake()));
  const nWakeAntes = evWake().length;
  const wlOk2 = await sandbox.pedirWakeLock();
  check("N3 pedirlo dos veces no registra dos veces (ya lo tenemos)",
    wlOk2 === true && evWake().length === nWakeAntes,
    "eventos=" + evWake().length);
  sandbox.liberarWakeLock();
  check("N4 liberarWakeLock suelta el centinela y llama a release()",
    sandbox.wakeLockSentinel === null && wakeLockReleaseLlamado === true);
  // Denegado: no rompe nada, queda en el registro.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  wakeLockModo = "denegado";
  wakeLockReleaseLlamado = false;
  const wlDen = await sandbox.pedirWakeLock();
  check("N5 si el navegador lo deniega, devuelve false y lo registra",
    wlDen === false && evWake().some((e) => String(e.detalle || "").indexOf("denegado") !== -1),
    "devuelve " + wlDen + " " + JSON.stringify(evWake()));
  check("N6 denegado no deja centinela colgando", sandbox.wakeLockSentinel === null);
  // No soportado: tampoco rompe nada.
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  const wlGuardado = sandbox.navigator.wakeLock;
  sandbox.navigator.wakeLock = undefined;
  const wlNo = await sandbox.pedirWakeLock();
  check("N7 sin wakeLock en el navegador, devuelve false y lo registra",
    wlNo === false && evWake().some((e) => String(e.detalle || "").indexOf("no-soportado") !== -1),
    "devuelve " + wlNo + " " + JSON.stringify(evWake()));
  sandbox.navigator.wakeLock = wlGuardado;
  wakeLockModo = "ok";
  // Cableado: Live y Dictar lo piden, terminar y cambiar de modo lo sueltan.
  check("N8 iniciarLive pide el wake lock",
    pageJS.indexOf("pedirWakeLock(); // v5.1") !== -1);
  check("N9 terminarLive libera el wake lock",
    pageJS.indexOf("liberarWakeLock(); // v5.1") !== -1);
  check("N10 setModo pide el wake lock en dictar y lo suelta fuera de él",
    pageJS.indexOf('if (modo === "dictar") pedirWakeLock();') !== -1 &&
    pageJS.indexOf("else if (!live) liberarWakeLock();") !== -1);
  check("N11 visibilitychange vuelve a pedirlo al volver a la pantalla",
    pageJS.indexOf('document.addEventListener("visibilitychange"') !== -1 &&
    pageJS.indexOf('document.visibilityState === "visible"') !== -1);
  // N12: integración real por setModo (con el stub, sin Live).
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.wakeLockSentinel = null;
  wakeLockReleaseLlamado = false;
  sandbox.setModo("dictar");
  await sleep(100);
  check("N12 setModo('dictar') pide el wake lock",
    !!sandbox.wakeLockSentinel &&
    evWake().some((e) => String(e.detalle || "").indexOf("ok") !== -1),
    JSON.stringify(evWake()));
  sandbox.setModo("conversar");
  check("N13 setModo('conversar') lo libera (sin Live en marcha)",
    sandbox.wakeLockSentinel === null && wakeLockReleaseLlamado === true);

  /* ================= O) Sin regresión ================= */
  resetNiveles();
  check("O1 los dos defaults siguen siendo Despina (calmada), sin Sulafat",
    (pageJS.match(/return "Despina";/g) || []).length === 2 &&
    pageJS.indexOf('return "Sulafat";') === -1);
  // Saludo pregrabado (con el fichero disponible en el stub).
  sandbox.registroAuditoria = [];
  sandbox.guardarRegistroAuditoria();
  sandbox.saludoHecho = false;
  saludosModo = "ok";
  cuerposFetch.length = 0;
  vozLlamadas = 0;
  sandbox.saludoUnaVez();
  await sleep(400);
  const evSaludo51 = (sandbox.registroAuditoria || []).find((e) => e.tipo === "saludo");
  check("O2 el saludo sigue sonando por el camino pregrabado, sin /voz",
    !!evSaludo51 && String(evSaludo51.detalle || "").indexOf("camino=pregrabado") !== -1 && vozLlamadas === 0,
    JSON.stringify(evSaludo51));
  saludosModo = "ok";
  // Envío y pregunta de voz.
  check("O3 el envío por voz sigue reconociendo sus palabras",
    sandbox.detectarEnvioAMuse("¿puedes mandarle esta conversación a Muse?") === true &&
    sandbox.detectarEnvioAMuse("apunta que tengo médico") === false &&
    sandbox.restoSinEnvio("envíale esto a Muse y apúntame que tengo médico") === "apúntame que tengo médico");
  check("O4 la pregunta por la voz sigue respondiendo con la voz real",
    sandbox.detectarPreguntaVoz("¿qué voz estás usando?") === true &&
    sandbox.respuestaVozPropia().indexOf("Uso Despina, la voz calmada de Gemini. Mi estilo es: voz calmada, joven, cálida y cariñosa.") !== -1,
    sandbox.respuestaVozPropia());
  // Versión 5.2 visible.
  const raizV51 = fs.readFileSync(ROOT + "/index.html", "utf-8");
  check("O5 título y letreros dicen v5.2",
    raizV51.indexOf("<title>Secretaria — v5.2</title>") !== -1 &&
    (raizV51.match(/Versión 5.2/g) || []).length === 2);
  check("O6 el registro de auditoría y el arranque dicen v5.2",
    pageJS.indexOf("secretaria v5.2") !== -1 &&
    pageJS.indexOf('"v5.2 voz="') !== -1 &&
    pageJS.indexOf('"v5.1 voz="') === -1);

  /* ================= Cruce y greps ================= */
  const raiz = fs.readFileSync(ROOT + "/index.html", "utf-8");
  const site = fs.readFileSync(SITE + "/index.html", "utf-8");
  check("X1 raíz y site/index.html son idénticas", raiz === site);
  check("X2 la página no contiene claves ni «Knuckles»",
    raiz.indexOf("AIza") === -1 && raiz.indexOf("Knuckles") === -1);
  check("X3 el Worker no contiene claves ni «Knuckles»",
    WORKER.indexOf("AIza") === -1 && WORKER.indexOf("Knuckles") === -1);
  check("X4 backup-pre-v5.2 existe (página, site y tests)",
    fs.existsSync(ROOT + "/backup-pre-v5.2/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.2/site/index.html") &&
    fs.existsSync(ROOT + "/backup-pre-v5.2/tests/verificacion-v5.1.js"));
  check("X5 RESTAURAR-v5.2.md existe con los pasos de vuelta atrás",
    fs.existsSync(ROOT + "/RESTAURAR-v5.2.md") &&
    fs.readFileSync(ROOT + "/RESTAURAR-v5.2.md", "utf-8").indexOf("backup-pre-v5.2") !== -1);

  console.log("\n" + passed + " PASS, " + failed + " FAIL");
  if (failed) { console.log("Fallos: " + fallos.join(", ")); process.exit(1); }
}

main().catch((e) => { console.log("FAIL  error en los tests: " + (e && e.stack || e)); process.exit(1); });
