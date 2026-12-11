#!/usr/bin/env node
/* Verificación del botón «▶ Probar esta voz» en Ajustes (v4 y test).
   Stubs de DOM en Node (sin navegador), mismo estilo que verificacion-v4.js.
   Uso: node verificacion-probar-voz.js [ruta-site] */
"use strict";
const fs = require("fs");
const vm = require("vm");
const crypto = require("node:crypto");

const SITE = process.argv[2] || "/home/hatch/workspace/secretaria-v5/site";

let passed = 0, failed = 0;
const fallos = [];
function check(nombre, cond, detalle) {
  if (cond) { passed++; console.log("PASS  " + nombre); }
  else { failed++; console.log("FAIL  " + nombre + (detalle ? " — " + detalle : "")); fallos.push(nombre); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ================= Stub de DOM (copia mínima del harness v4) ================= */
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
    this.id = "";
    this.options = [];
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
Object.defineProperty(FakeElement.prototype, "innerHTML", {
  get() { return this._innerHTML; },
  set(v) { this._innerHTML = v; this.children = []; },
  configurable: true,
});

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

/* fetch stub: /voz conmutable ok/fallo; registra los cuerpos */
let vozMode = "ok";
const llamadasVoz = [];
const llamadasFetch = [];
function stubFetch(url, opts) {
  const headers = (opts && opts.headers) || {};
  llamadasFetch.push({ url, headers });
  if (String(url).endsWith("/salud")) {
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, cerebro: true }) });
  }
  if (String(url).endsWith("/voz")) {
    let cuerpo = null;
    try { cuerpo = JSON.parse((opts && opts.body) || "{}"); } catch (e) { /* nada */ }
    llamadasVoz.push(cuerpo);
    if (vozMode === "fail") {
      return Promise.resolve({ ok: false, status: 500, blob: async () => new Blob([]) });
    }
    return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob([new Uint8Array([1, 2, 3])]) });
  }
  return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
}

class UtteranceStub {
  constructor(text) { this.text = text; this.lang = ""; this.rate = 1; this.voice = null; this.onend = null; this.onerror = null; }
}

class AudioStub {
  constructor(url) { this.url = url; this.paused = true; this.onended = null; this.onerror = null; }
  play() {
    this.paused = false;
    setTimeout(() => { this.paused = true; if (this.onended) this.onended(); }, 10);
    return Promise.resolve();
  }
  pause() { this.paused = true; }
}

const habladoLocal = [];
const synthStub = {
  speaking: false,
  speak(u) {
    this.speaking = true;
    habladoLocal.push(u.text);
    setTimeout(() => { this.speaking = false; if (u.onend) u.onend(); }, 10);
  },
  cancel() { this.speaking = false; },
  getVoices() { return []; },
};

/* ================= Carga de la página ================= */
const html = fs.readFileSync(SITE + "/index.html", "utf-8");
const mScript = html.match(/<script>([\s\S]*)<\/script>/);
if (!mScript) { console.log("FAIL  no hay <script> en la página"); process.exit(1); }
const pageJS = mScript[1];

const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub,
  localStorage: localStorageStub,
  navigator: {},
  location: { href: "https://secretaria-v5.pages.dev/" },
  fetch: stubFetch,
  URL: { createObjectURL: () => "blob:fake", revokeObjectURL() {} },
  Blob: globalThis.Blob,
  Image: class { constructor() { this.onload = null; this.onerror = null; } set src(v) {} },
  Audio: AudioStub,
  SpeechSynthesisUtterance: UtteranceStub,
  speechSynthesis: synthStub,
  crypto,
  confirm: () => true,
};
sandbox.window = sandbox;
vm.createContext(sandbox);

try {
  vm.runInContext(pageJS, sandbox, { filename: "probar-voz.js" });
} catch (e) {
  console.log("FAIL  la página no carga en el stub: " + (e && e.stack || e));
  process.exit(1);
}
check("la página carga sin errores en el stub", true);
if (sandbox.intervaloArranque) { clearInterval(sandbox.intervaloArranque); sandbox.intervaloArranque = null; }

function filasVoz() {
  const lista = sandbox.document.getElementById("listaProbarVoces");
  return lista.children || [];
}
function botonDe(fila) {
  return (fila.children || []).find((c) => c.className && c.className.indexOf("btn-probar-voz") !== -1);
}
function textoDe(el) {
  let t = el.textContent || "";
  (el.children || []).forEach((c) => { t += " " + textoDe(c); });
  return t;
}

/* La voz por defecto del producto es Despina, la calmada (v5.0). */
check("la voz por defecto es Despina (calmada)",
  sandbox.vozElegida === "Despina" && sandbox.vozLive === "Despina");

(async () => {
  /* 1) Lista construida en el arranque (rama sin options: nombres de VOCES_GEMINI) */
  let filas = filasVoz();
  check("la lista tiene 5 filas (una por voz)", filas.length === 5, "hay " + filas.length);
  check("cada fila tiene botón «▶ Probar»", filas.every((f) => { const b = botonDe(f); return b && b.textContent === "▶ Probar"; }));
  check("la fila Despina marca «elegida» al inicio",
    filas.some((f) => f.getAttribute("data-voz") === "Despina" && textoDe(f).indexOf("elegida") !== -1));

  /* 2) Reconstrucción con las etiquetas del select */
  const sel = sandbox.document.getElementById("selectorVoz");
  sel.options = [
    { value: "Despina", text: "Despina (calmada)" },
    { value: "Sulafat", text: "Sulafat (cálida)" },
    { value: "Aoede", text: "Aoede" },
    { value: "Leda", text: "Leda" },
    { value: "Kore", text: "Kore" },
  ];
  sandbox.construirListaProbarVoces();
  filas = filasVoz();
  check("con options del select, las etiquetas coinciden",
    textoDe(filas[0]).indexOf("Despina (calmada)") !== -1 && textoDe(filas[1]).indexOf("Sulafat (cálida)") !== -1);
  check("sigue habiendo 5 filas tras reconstruir", filas.length === 5);

  /* 3) Probar Sulafat: llama a /voz con Sulafat, sin cambiar la elegida */
  const vozAntes = sandbox.vozElegida;
  const filaSulafat = filas.find((f) => f.getAttribute("data-voz") === "Sulafat");
  const btnSulafat = botonDe(filaSulafat);
  llamadasVoz.length = 0;
  btnSulafat.click();
  check("al pulsar, el botón pasa a «Sonando…»", btnSulafat.textContent === "Sonando…");
  check("el botón queda deshabilitado mientras suena", btnSulafat.disabled === true);
  await sleep(300);
  check("la llamada a /voz lleva la voz de la fila (Sulafat)",
    llamadasVoz.length >= 1 && llamadasVoz[llamadasVoz.length - 1].voz === "Sulafat",
    JSON.stringify(llamadasVoz[llamadasVoz.length - 1]));
  check("la llamada a /voz lleva la frase de prueba (con el estilo v4.2 antepuesto)",
    llamadasVoz.length >= 1 &&
    llamadasVoz[llamadasVoz.length - 1].texto.indexOf("Hola Juanfran, soy tu secretaria.") !== -1 &&
    llamadasVoz[llamadasVoz.length - 1].texto.indexOf("Di esto con voz calmada, joven, cálida y cariñosa: ") === 0,
    JSON.stringify(llamadasVoz[llamadasVoz.length - 1]));
  check("la voz elegida sigue siendo Despina (no cambia la selección)",
    sandbox.vozElegida === "Despina" && vozAntes === "Despina");
  check("la etiqueta de voz indica la voz probada (Sulafat)",
    (sandbox.document.getElementById("etiquetaVoz").textContent || "").indexOf("Sulafat") !== -1);
  check("al terminar, el botón vuelve a «▶ Probar»", btnSulafat.textContent === "▶ Probar");
  check("al terminar, el botón vuelve a estar habilitado", btnSulafat.disabled === false);

  /* 4) Fallo neuronal: cae al respaldo del móvil sin error visible */
  /* v4.1: /voz reintenta 2 veces con 6 s de espera antes de rendirse,
     así que el respaldo tarda ~12 s en llegar (antes era inmediato). */
  vozMode = "fail";
  habladoLocal.length = 0;
  const filaAoede = filasVoz().find((f) => f.getAttribute("data-voz") === "Aoede");
  const btnAoede = botonDe(filaAoede);
  btnAoede.click();
  await sleep(14000);
  check("con /voz en 500, el respaldo del móvil lee la frase de prueba",
    habladoLocal.length >= 1 && habladoLocal[habladoLocal.length - 1] === "Hola Juanfran, soy tu secretaria.");
  check("tras el fallo, el botón vuelve a «▶ Probar» sin error visible",
    btnAoede.textContent === "▶ Probar" && btnAoede.disabled === false);
  check("tras el fallo, la voz elegida sigue intacta", sandbox.vozElegida === "Despina");
  vozMode = "ok";

  /* 5) Cambiar de voz a mitad de prueba: la primera se restaura */
  const filaLeda = filasVoz().find((f) => f.getAttribute("data-voz") === "Leda");
  const filaKore = filasVoz().find((f) => f.getAttribute("data-voz") === "Kore");
  const btnLeda = botonDe(filaLeda);
  const btnKore = botonDe(filaKore);
  llamadasVoz.length = 0;
  btnLeda.click();
  check("Leda pasa a «Sonando…»", btnLeda.textContent === "Sonando…");
  btnKore.click();
  check("al pulsar Kore, Leda vuelve a «▶ Probar»", btnLeda.textContent === "▶ Probar");
  check("Kore pasa a «Sonando…»", btnKore.textContent === "Sonando…");
  await sleep(300);
  check("la última llamada a /voz es Kore",
    llamadasVoz.length >= 1 && llamadasVoz[llamadasVoz.length - 1].voz === "Kore");
  check("Kore vuelve a «▶ Probar» al terminar", btnKore.textContent === "▶ Probar");

  /* 6) Cambiar la selección mueve la marca «elegida» */
  sel.value = "Sulafat";
  sel.dispatch("change");
  await sleep(50);
  const filas2 = filasVoz();
  check("al elegir Sulafat, su fila marca «elegida»",
    filas2.some((f) => f.getAttribute("data-voz") === "Sulafat" && textoDe(f).indexOf("elegida") !== -1));
  check("al elegir Sulafat, Despina ya no marca «elegida»",
    !filas2.some((f) => f.getAttribute("data-voz") === "Despina" && textoDe(f).indexOf("elegida") !== -1));

  /* 7) Cruce de ids: todo lo referenciado existe */
  const idsDefinidos = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const refs = [...pageJS.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]);
  const ausentes = [...new Set(refs)].filter((r) => !idsDefinidos.has(r));
  check("cruce de ids: 0 ausentes (" + new Set(refs).size + " referenciados)",
    ausentes.length === 0, "ausentes: " + ausentes.join(", "));

  /* 8) Greps de seguridad */
  check("0 «Knuckles» en la página", !html.includes("Knuckles"));
  check("0 claves en claro en la página", !/AIza/.test(html));

  console.log("\n" + passed + " PASS, " + failed + " FAIL" + (fallos.length ? " — " + fallos.join("; ") : ""));
  process.exit(failed ? 1 : 0);
})();
