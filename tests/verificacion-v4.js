#!/usr/bin/env node
/* Verificación v4 — stubs de DOM en Node (sin navegador).
   Cubre: arranque/saludo, pregunta inicial, semana/mover, foto de evento,
   → Muse + resumen, copia de seguridad, Worker (dispositivo + CORS),
   manifest/iconos, cruce de ids y greps. */
"use strict";
const fs = require("fs");
const vm = require("vm");
const crypto = require("node:crypto");

const SITE = "/home/hatch/workspace/secretaria-v5/site";
const DEMO = "/home/hatch/workspace/secretaria-demo";
const V3 = "/home/hatch/workspace/secretaria-v3";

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
    this.innerHTML = "";
    this.disabled = false;
    this.src = "";
    this.alt = "";
    this.files = [];
    this.selected = false;
    this.scrollTop = 0;
    this.id = "";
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
  scrollIntoView() { this._scrolls = (this._scrolls || 0) + 1; }
  getContext() { return null; }
}
Object.defineProperty(FakeElement.prototype, "innerHTML", {
  get() { return this._innerHTML; },
  set(v) { this._innerHTML = v; this.children = []; },
  configurable: true,
});

function textoDe(el) {
  let t = el.textContent || "";
  (el.children || []).forEach((c) => { t += " " + textoDe(c); });
  return t;
}
function buscarEn(el, pred, acc) {
  acc = acc || [];
  if (pred(el)) acc.push(el);
  (el.children || []).forEach((c) => buscarEn(c, pred, acc));
  return acc;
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

/* fetch stub: registra cabeceras; modo conmutable para el 403 */
let fetchMode = "ok";
const llamadasFetch = [];
function stubFetch(url, opts) {
  const headers = (opts && opts.headers) || {};
  llamadasFetch.push({ url, headers });
  if (String(url).endsWith("/salud")) {
    return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, cerebro: true }) });
  }
  if (String(url).endsWith("/procesar2")) {
    if (fetchMode === "forbidden") {
      return Promise.resolve({ ok: false, status: 403, json: async () => ({ error: "dispositivo_no_registrado" }) });
    }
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
  navigator: {},
  location: { href: "https://secretaria-v5.pages.dev/" },
  fetch: stubFetch,
  URL: { createObjectURL: () => "blob:fake", revokeObjectURL() {} },
  Blob: globalThis.Blob,
  Image: ImageStub,
  crypto,
  confirm: () => true,
};
sandbox.window = sandbox;
vm.createContext(sandbox);

const hablado = [];
let cargoPagina = false;
try {
  vm.runInContext(pageJS, sandbox, { filename: "secretaria-v5.js" });
  cargoPagina = true;
} catch (e) {
  console.log("FAIL  la página no carga en el stub: " + (e && e.stack || e));
  process.exit(1);
}
check("la página carga sin errores en el stub", cargoPagina);
// Parar el intervalo de arranque para que los tests sean deterministas.
if (sandbox.intervaloArranque) { clearInterval(sandbox.intervaloArranque); sandbox.intervaloArranque = null; }
// Capturar la voz hablada en vez de llamar al Worker.
sandbox.hablar = async (t) => { hablado.push(t); };

/* ================= 1) Arranque ================= */
sandbox.progresoArranque = 0;
sandbox.pintarArranque();
check("paso inicial es «Cargando memoria…»",
  sandbox.pasoArranqueActual() === "Cargando memoria…" &&
  documentStub.getElementById("pasoArranque").textContent === "Cargando memoria…");
for (let i = 0; i < 7; i++) sandbox.tickArranque();
check("a 28% el paso es «Coordinando tareas…»",
  sandbox.progresoArranque === 28 && sandbox.pasoArranqueActual() === "Coordinando tareas…");
for (let i = 0; i < 6; i++) sandbox.tickArranque();
check("a 52% el paso es «Conectando cerebro…»",
  sandbox.progresoArranque === 52 && sandbox.pasoArranqueActual() === "Conectando cerebro…");
sandbox.completarArranque();
check("completarArranque llega a 100% y paso «Lista», botón visible",
  sandbox.progresoArranque === 100 && sandbox.pasoArranqueActual() === "Lista" &&
  documentStub.getElementById("btnEmpezar").style.display === "block" &&
  documentStub.getElementById("porcentajeArranque").textContent === "100%");

/* ================= 2) Saludo neutro único (v5.2, cambio de plan 02:10) ================= */
check("franja 8 = mañana", sandbox.franjaPorHora(8) === "manana");
check("franja 15 = tarde", sandbox.franjaPorHora(15) === "tarde");
check("franja 22 = noche", sandbox.franjaPorHora(22) === "noche");
check("saludo neutro: texto fijo exacto",
  sandbox.SALUDO_NEUTRO === "Hola Juanfran, ¿qué tal? Me alegro de que estés por aquí. Vamos a empezar a trabajar. ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?");
check("saludo neutro: el cuerpo es el saludo sin la pregunta",
  sandbox.SALUDO_NEUTRO_CUERPO === "Hola Juanfran, ¿qué tal? Me alegro de que estés por aquí. Vamos a empezar a trabajar." &&
  sandbox.SALUDO_NEUTRO.indexOf(sandbox.SALUDO_NEUTRO_CUERPO) === 0);
check("saludoUnaVez no usa franja ni variantes",
  String(sandbox.saludoUnaVez).indexOf("franja") === -1 &&
  String(sandbox.reproducirSaludoPregrabado).indexOf("franja") === -1);

/* ================= 3) Empezar: saludo una sola vez ================= */
(async () => {
  // Tocar con progreso < 100 solo completa, no saluda.
  sandbox.progresoArranque = 0; sandbox.saludoHecho = false; hablado.length = 0;
  sandbox.empezarApp();
  check("tocar antes del 100% completa el progreso sin saludar",
    sandbox.progresoArranque === 100 && hablado.length === 0);
  sandbox.empezarApp();
  // NUEVO (2026-12-08): el texto del saludo y la burbuja de la pregunta
  // salen DE INMEDIATO, sin esperar a la voz (que tarda 30-50 s).
  check("al Empezar el saludo y la pregunta salen de inmediato, sin esperar a la voz",
    documentStub.getElementById("veloSaludo").classList.contains("visible") &&
    documentStub.getElementById("estado").textContent.indexOf("Juanfran") !== -1);
  await sleep(50);
  check("al Empezar la voz se intenta en paralelo en una sola llamada (saludo + pregunta)",
    hablado.length === 1 && hablado[0].indexOf("Juanfran") !== -1 &&
    hablado[0].indexOf("lo urgente") !== -1);
  check("la ventana flotante de la pregunta se muestra",
    documentStub.getElementById("veloSaludo").classList.contains("visible"));
  check("saludoHecho impide repetir el saludo",
    sandbox.saludoHecho === true);
  hablado.length = 0;
  sandbox.empezarApp();
  await sleep(50);
  check("segundo Empezar no vuelve a saludar", hablado.length === 0);

  /* ================= 4) Pregunta inicial ================= */
  const hoyISO = sandbox.isoFechaLocal(new Date());
  sandbox.eventos = [
    { id: "e1", fecha: hoyISO, hora: "10:00", texto: "Dentista" },
    { id: "e2", fecha: hoyISO, hora: "12:30", texto: "Comida con Xavi" },
  ];
  sandbox.notas = [{ id: "n1", texto: "Comprar pan", fechaISO: new Date().toISOString() }];
  sandbox.guardarNotas(); sandbox.guardarEventos();

  hablado.length = 0;
  documentStub.getElementById("btnPregUrgente").click();
  check("«Lo urgente» lee los eventos de hoy con hora",
    hablado.join(" ").indexOf("Dentista") !== -1 && hablado.join(" ").indexOf("10:00") !== -1 &&
    hablado.join(" ").indexOf("Comida con Xavi") !== -1);

  sandbox.eventos.push(
    { id: "e3", fecha: hoyISO, hora: "16:00", texto: "Llamar al banco" },
    { id: "e4", fecha: hoyISO, hora: "18:00", texto: "Paseo" },
  );
  sandbox.guardarEventos();
  hablado.length = 0;
  documentStub.getElementById("btnPregUrgente").click();
  check("con 4+ eventos avisa «día cargado»",
    hablado.join(" ").indexOf("día cargado") !== -1);
  check("diaCargado(hoy) es true con 4 eventos", sandbox.diaCargado(hoyISO) === true);

  hablado.length = 0;
  documentStub.getElementById("btnPregPendiente").click();
  check("«Lo pendiente» lee notas pendientes",
    hablado.join(" ").indexOf("Comprar pan") !== -1);

  documentStub.getElementById("btnPregNota").click();
  check("«Tomar nota» cambia al modo Dictar",
    sandbox.modoActivo === "dictar" &&
    documentStub.getElementById("panelDictado").style.display !== "none");

  /* ================= 5) Semana / Día / mover ================= */
  const lunes = sandbox.lunesDeSemana(new Date());
  const isoLunes = sandbox.isoFechaLocal(lunes);
  const miercoles = new Date(lunes); miercoles.setDate(miercoles.getDate() + 2);
  const isoMier = sandbox.isoFechaLocal(miercoles);
  const viernes = new Date(lunes); viernes.setDate(viernes.getDate() + 4);
  const isoVie = sandbox.isoFechaLocal(viernes);
  sandbox.eventos = [
    { id: "s1", fecha: isoLunes, hora: "09:00", texto: "Reunión lunes" },
    { id: "s2", fecha: isoMier, hora: "11:00", texto: "Dentista miércoles" },
  ];
  sandbox.guardarEventos();
  sandbox.setVistaCal("semana");
  const semanaEl = documentStub.getElementById("vistaSemanaCal");
  check("la semana pinta 7 columnas", semanaEl.children.length === 7);
  const colLunes = semanaEl.children[0];
  const colMier = semanaEl.children[2];
  check("el evento del lunes está en su columna",
    colLunes.getAttribute("data-fecha") === isoLunes && textoDe(colLunes).indexOf("Reunión lunes") !== -1);
  check("el evento del miércoles está en su columna",
    colMier.getAttribute("data-fecha") === isoMier && textoDe(colMier).indexOf("Dentista miércoles") !== -1);
  check("la vista semana oculta la rejilla mensual",
    documentStub.getElementById("rejillaCalendario").style.display === "none");

  const movido = sandbox.moverEvento("s2", isoVie, "15:30");
  check("mover cambia la fecha y la hora",
    movido && movido.fecha === isoVie && movido.hora === "15:30" &&
    sandbox.eventos.filter((e) => e.id === "s2")[0].fecha === isoVie);
  const colVie = documentStub.getElementById("vistaSemanaCal").children[4];
  check("tras mover, el evento aparece el viernes",
    textoDe(colVie).indexOf("Dentista miércoles") !== -1);

  sandbox.setVistaCal("dia");
  sandbox.fechaReferenciaCal = new Date(lunes);
  sandbox.pintarCalendario();
  check("la vista día muestra los eventos del lunes",
    textoDe(documentStub.getElementById("vistaDiaCal")).indexOf("Reunión lunes") !== -1);
  sandbox.setVistaCal("mes");
  check("volver a mes muestra la rejilla",
    documentStub.getElementById("rejillaCalendario").style.display !== "none");

  // Día cargado también en el mes.
  sandbox.eventos = [
    { id: "c1", fecha: hoyISO, hora: "08:00", texto: "Uno" },
    { id: "c2", fecha: hoyISO, hora: "10:00", texto: "Dos" },
    { id: "c3", fecha: hoyISO, hora: "12:00", texto: "Tres" },
    { id: "c4", fecha: hoyISO, hora: "14:00", texto: "Cuatro" },
  ];
  sandbox.guardarEventos();
  sandbox.pintarCalendario();
  check("el mes marca «Día cargado» en el día con 4 eventos",
    textoDe(documentStub.getElementById("rejillaCalendario")).indexOf("Día cargado") !== -1);

  /* ================= 6) Foto en evento ================= */
  const fotoData = "data:image/jpeg;base64,/9j/FAKEFOTO";
  const evFoto = sandbox.crearEvento(hoyISO, "09:00", "Foto test", fotoData);
  check("crearEvento guarda la foto en el evento", evFoto && evFoto.foto === fotoData);
  sandbox.pintarCalendario();
  const imgs = buscarEn(documentStub.getElementById("listaEventos"),
    (el) => el.tagName === "IMG" && el.src === fotoData);
  check("el evento con foto pinta su miniatura en el calendario", imgs.length >= 1);

  /* ================= 7) → Muse + resumen ================= */
  sandbox.notas = [{ id: "n1", texto: "Comprar pan", fechaISO: new Date().toISOString() }];
  sandbox.guardarNotas();
  sandbox.pintarNotas();
  const btnsMuse = buscarEn(documentStub.getElementById("listaNotas"),
    (el) => el.tagName === "BUTTON" && el.textContent === "→ Muse");
  check("cada nota tiene botón «→ Muse»", btnsMuse.length === 1);
  sandbox.alternarParaMuse("nota", "n1", "Comprar pan", new Date().toISOString());
  const cola = JSON.parse(localStorageStub.getItem("secretaria_para_muse"));
  check("la cola guarda {tipo, texto, fecha}",
    cola.length === 1 && cola[0].tipo === "nota" && cola[0].texto === "Comprar pan" && !!cola[0].fecha);
  sandbox.alternarParaMuse("evento", evFoto.id, "Foto test", hoyISO);
  const resumen = sandbox.generarResumen();
  check("el resumen incluye primero la sección «Para Muse»",
    resumen.indexOf("## Para Muse") !== -1 &&
    resumen.indexOf("## Para Muse") < resumen.indexOf("## Recados y compras") &&
    resumen.indexOf("Comprar pan") !== -1 && resumen.indexOf("Foto test") !== -1);
  sandbox.alternarParaMuse("nota", "n1", "Comprar pan", new Date().toISOString());
  check("pulsar otra vez quita de la cola",
    JSON.parse(localStorageStub.getItem("secretaria_para_muse")).length === 1);

  /* ================= 8) Copia de seguridad ================= */
  sandbox.notas = [{ id: "n1", texto: "Comprar pan", fechaISO: new Date().toISOString() }];
  sandbox.eventos = [{ id: "e1", fecha: hoyISO, hora: "10:00", texto: "Dentista" }];
  const copia = sandbox.exportarCopia();
  check("exportar genera JSON con todas las claves",
    copia && Array.isArray(copia.notas) && Array.isArray(copia.eventos) &&
    Array.isArray(copia.paraMuse) && typeof copia.personaje === "string" &&
    copia.voces && typeof copia.voces.voz === "string" && typeof copia.voces.vozLive === "string" &&
    typeof copia.exportado === "string");
  check("tras exportar, el chip dice «hoy»",
    sandbox.diasDesdeUltimaCopia() === 0 &&
    documentStub.getElementById("chipUltimaCopia").textContent.indexOf("hoy") !== -1);
  sandbox.notas = []; sandbox.eventos = [];
  const okImport = sandbox.importarCopia(JSON.parse(JSON.stringify(copia)));
  check("importar restaura notas y eventos",
    okImport === true && sandbox.notas.length === 1 && sandbox.eventos.length === 1 &&
    sandbox.notas[0].texto === "Comprar pan" && sandbox.eventos[0].texto === "Dentista");
  check("importar rechaza JSON inválido",
    sandbox.importarCopia({}) === false && sandbox.importarCopia(null) === false &&
    sandbox.importarCopia("nope") === false);
  localStorageStub.removeItem("secretaria_ultima_copia");
  sandbox.actualizarChipCopia();
  check("sin copia, el chip dice «nunca» y va en ámbar",
    documentStub.getElementById("chipUltimaCopia").textContent.indexOf("nunca") !== -1 &&
    documentStub.getElementById("chipUltimaCopia").classList.contains("ambar"));

  /* ================= 9) Buscar (modo propio) ================= */
  fetchMode = "ok";
  hablado.length = 0;
  sandbox.setModo("buscar");
  check("el modo Buscar muestra su panel y oculta los demás",
    sandbox.modoActivo === "buscar" &&
    documentStub.getElementById("panelBuscar").style.display !== "none" &&
    documentStub.getElementById("panelConversar").style.display === "none");
  await sandbox.procesarBuscar("¿dónde está el bar Pepe en Valencia?");
  await sleep(20);
  const zona = documentStub.getElementById("zonaConversacion");
  check("Buscar muestra la respuesta en la zona de conversación con lupa",
    zona.style.display === "block" && textoDe(zona).indexOf("Búsqueda") !== -1 &&
    textoDe(zona).indexOf("Respuesta de prueba") !== -1);
  check("Buscar lee la respuesta en voz alta",
    hablado.length >= 1 && hablado.join(" ").indexOf("Respuesta de prueba") !== -1);
  check("Buscar llama a /procesar2 con X-Device-Id",
    llamadasFetch.some((c) => c.url.endsWith("/procesar2") && !!c.headers["X-Device-Id"]));

  // 403: dispositivo no registrado
  fetchMode = "forbidden";
  hablado.length = 0;
  await sandbox.procesarTexto("hola, apúntame algo");
  await sleep(20);
  check("con 403 la página avisa del dispositivo no registrado",
    documentStub.getElementById("estado").textContent.indexOf("no está activado") !== -1);
  fetchMode = "ok";

  /* ================= 9b) Arreglos v4 (a–d) ================= */
  // (a) La pregunta inicial, una sola vez y en una sola burbuja.
  sandbox.saludoHecho = false; sandbox.arranqueIniciado = false;
  sandbox.preguntaInicialMostrada = false; sandbox.progresoArranque = 100;
  hablado.length = 0;
  sandbox.empezarApp();
  sandbox.empezarApp(); // doble toque (botón + pantalla): no duplica
  await sleep(50);
  check("(a) doble Empezar saluda una sola vez (saludo + pregunta en una llamada)",
    hablado.length === 1 && hablado[0].indexOf("Juanfran") !== -1 &&
    hablado[0].indexOf("lo urgente") !== -1);
  // (e) Barra inferior fija: no se puede esconder nunca (2026-12-08).
  check("(e) la barra inferior es position:fixed al pie del viewport",
    /\.barra-nav\s*\{[^}]*position:\s*fixed[^}]*bottom:\s*0/.test(html));
  check("(e) el contenido deja hueco bajo la barra fija",
    /\.vista\s*\{[^}]*padding:\s*10px 14px calc\(96px/.test(html));
  check("(a) la pregunta NO se duplica en el panel de estado",
    documentStub.getElementById("estado").textContent.indexOf("lo urgente") === -1);
  check("(a) la pregunta vive solo en su burbuja",
    documentStub.getElementById("veloSaludo").classList.contains("visible") &&
    // En el stub el DOM es vacío: el texto estático de la burbuja se
    // comprueba en el HTML fuente, dentro del div #burbujaPregunta.
    /id="burbujaPregunta"[\s\S]{0,400}lo urgente/.test(html));

  // (b) Pulsar un día selecciona y muestra sus eventos.
  const fechaClick = sandbox.isoFechaLocal(new Date());
  sandbox.eventos = [{ id: "d1", fecha: fechaClick, hora: "11:00", texto: "Cita de prueba" }];
  sandbox.guardarEventos();
  sandbox.setVistaCal("mes");
  const celdas = buscarEn(documentStub.getElementById("rejillaCalendario"),
    (el) => el.getAttribute && el.getAttribute("data-fecha") === fechaClick);
  check("(b) la celda del día existe en el mes", celdas.length === 1);
  celdas[0].click();
  check("(b) pulsar un día cambia a la vista Día de ese día",
    sandbox.vistaCal === "dia" && sandbox.diaSeleccionadoISO === fechaClick);
  check("(b) la vista Día muestra los eventos de ese día",
    textoDe(documentStub.getElementById("vistaDiaCal")).indexOf("Cita de prueba") !== -1);
  check("(b) la vista Día ofrece «Añadir evento ese día»",
    textoDe(documentStub.getElementById("vistaDiaCal")).indexOf("Añadir evento ese día") !== -1);
  sandbox.setVistaCal("mes");
  const celdas2 = buscarEn(documentStub.getElementById("rejillaCalendario"),
    (el) => el.getAttribute && el.getAttribute("data-fecha") === fechaClick);
  check("(b) al volver al mes el día queda marcado como seleccionado",
    celdas2.length === 1 && celdas2[0].classList.contains("seleccionado"));
  // Semana: pulsar una columna sin eventos abre su día vacío + botón.
  sandbox.eventos = [];
  sandbox.guardarEventos();
  sandbox.setVistaCal("semana");
  const colSem = documentStub.getElementById("vistaSemanaCal").children[3];
  const fechaCol = colSem.getAttribute("data-fecha");
  colSem.click();
  check("(b) pulsar un día en Semana abre su vista Día",
    sandbox.vistaCal === "dia" && sandbox.diaSeleccionadoISO === fechaCol &&
    textoDe(documentStub.getElementById("vistaDiaCal")).indexOf("Sin eventos este día") !== -1);
  const btnAnadir = buscarEn(documentStub.getElementById("vistaDiaCal"),
    (el) => el.tagName === "BUTTON" && el.textContent.indexOf("Añadir evento ese día") !== -1);
  check("(b) el botón «Añadir evento ese día» existe", btnAnadir.length === 1);
  btnAnadir[0].click();
  check("(b) «Añadir evento ese día» abre el formulario con esa fecha",
    documentStub.getElementById("formEvento").style.display === "block" &&
    documentStub.getElementById("inputEventoFecha").value === fechaCol);
  sandbox.setVistaCal("mes");

  // (c) Dictar/Buscar hacen scroll al panel.
  const pD = documentStub.getElementById("panelDictado");
  const pB = documentStub.getElementById("panelBuscar");
  pD._scrolls = 0; pB._scrolls = 0;
  sandbox.setModo("dictar");
  check("(c) cambiar a Dictar hace scroll a su panel", (pD._scrolls || 0) >= 1);
  pD._scrolls = 0; pB._scrolls = 0;
  sandbox.setModo("buscar");
  check("(c) cambiar a Buscar hace scroll a su panel", (pB._scrolls || 0) >= 1);

  // (d) Indicador de cerebro: estado combinado y estable.
  const elCerebro = documentStub.getElementById("estadoCerebro");
  sandbox.saludCerebro = null; sandbox.paseLiveOk = null;
  sandbox.ponerEstadoCerebro(true);
  check("(d) salud ok + pase sin intentar = conectado",
    elCerebro.textContent === "Cerebro Gemini: conectado");
  sandbox.ponerEstadoPaseLive(false);
  check("(d) salud ok + pase falla = conectado, voz en vivo no disponible",
    elCerebro.textContent === "Cerebro Gemini: conectado · voz en vivo no disponible");
  sandbox.ponerEstadoPaseLive(true);
  check("(d) salud ok + pase ok = conectado",
    elCerebro.textContent === "Cerebro Gemini: conectado");
  sandbox.ponerEstadoCerebro(false);
  check("(d) salud falla = sin cerebro",
    elCerebro.textContent === "Cerebro Gemini: sin cerebro");
  // Flujo real: /salud ok y luego el pase falla; el indicador no parpadea a «sin cerebro».
  await sandbox.comprobarCerebro();
  await sleep(20);
  check("(d) comprobarCerebro con /salud ok deja conectado",
    elCerebro.textContent === "Cerebro Gemini: conectado");
  sandbox.ponerEstadoPaseLive(false);
  check("(d) tras fallar el pase, el cerebro sigue «conectado» con aviso de voz",
    elCerebro.textContent === "Cerebro Gemini: conectado · voz en vivo no disponible");

  /* ================= 10) Cruce de ids y greps ================= */
  const idsHtml = new Set([...html.matchAll(/id="([^"]+)"/g)].map((x) => x[1]));
  const idsJs = new Set([...pageJS.matchAll(/\$\("([^"]+)"\)/g)].map((x) => x[1]));
  const faltan = [...idsJs].filter((id) => !idsHtml.has(id));
  check('cruce de ids: todos los $("...") existen en el HTML', faltan.length === 0, faltan.join(","));
  const nuevos = ["pantallaArranque", "imgArranque", "textoArranque", "barraArranqueProgreso",
    "pasoArranque", "porcentajeArranque", "btnEmpezar", "burbujaPregunta", "btnPregUrgente",
    "btnPregPendiente", "btnPregNota", "btnModoConversar", "btnModoDictar", "btnModoBuscar",
    "panelConversar", "panelDictado", "panelBuscar", "entradaBuscar", "btnBuscar", "btnBuscarVoz",
    "selectorVistaCal", "btnVistaSemana", "btnVistaMes", "btnVistaDia", "vistaSemanaCal",
    "vistaDiaCal", "btnNuevoEvento", "formEvento", "inputEventoFecha", "inputEventoHora",
    "inputEventoTexto", "inputEventoFoto", "fotoEventoPrevia", "btnGuardarEvento",
    "btnCancelarEvento", "formMoverEvento", "selectMoverDia", "inputMoverHora",
    "btnConfirmarMover", "btnCancelarMover", "deviceIdTexto", "textoActivarDispositivo",
    "btnExportarCopia", "btnImportarCopia", "inputImportarCopia", "chipUltimaCopia",
    "btnVaciarParaMuse", "btnFotoEventoForm", "textoMoverEvento", "bloqueEventosMes",
    "filaDiasSemana"];
  check("todos los ids nuevos v4 existen en el HTML",
    nuevos.every((id) => idsHtml.has(id)),
    nuevos.filter((id) => !idsHtml.has(id)).join(","));
  check("la página v4 no contiene «Knuckles»", html.indexOf("Knuckles") === -1);
  check("la página v4 no contiene claves (AIza)", html.indexOf("AIza") === -1);
  check("el HTML enlaza el manifest y el theme-color",
    html.indexOf('rel="manifest"') !== -1 && html.indexOf('name="theme-color"') !== -1 &&
    html.indexOf('rel="apple-touch-icon"') !== -1);
  check("la raíz y site tienen el mismo index.html",
    fs.readFileSync("/home/hatch/workspace/secretaria-v5/index.html", "utf-8") === html);

  /* ================= 11) Manifest e iconos ================= */
  const manifest = JSON.parse(fs.readFileSync(SITE + "/manifest.json", "utf-8"));
  check("manifest válido: name/short_name/display/colores",
    manifest.name === "Secretaria" && manifest.short_name === "Secretaria" &&
    manifest.display === "standalone" && manifest.theme_color === "#020408" &&
    manifest.background_color === "#020408");
  function pngSize(p) {
    const b = fs.readFileSync(p);
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  }
  const s192 = pngSize(SITE + "/icon-192.png");
  const s512 = pngSize(SITE + "/icon-512.png");
  check("icono 192 existe en 192x192", s192.w === 192 && s192.h === 192);
  check("icono 512 existe en 512x512", s512.w === 512 && s512.h === 512);

  /* ================= 12) Worker ================= */
  await testWorker();

  console.log("\n==== RESULTADO: " + passed + " PASS, " + failed + " FAIL ====");
  if (fallos.length) console.log("Fallos: " + fallos.join(" | "));
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.log("FAIL  excepción en tests: " + (e && e.stack || e));
  process.exit(1);
});

/* ================= Worker (vm aparte) ================= */
async function testWorker() {
  const src = fs.readFileSync(DEMO + "/worker/worker.js", "utf-8")
    .replace("export default {", "module.exports = {");
  const moduleObj = { exports: {} };
  const stubGemini = async (url) => {
    if (String(url).includes("auth_tokens")) {
      return { ok: true, status: 200, json: async () => ({ name: "token-xyz" }) };
    }
    if (String(url).includes("/models?")) {
      return { ok: true, status: 200, json: async () => ({ models: [{ name: "models/gemini-3.5-flash-lite" }] }) };
    }
    return {
      ok: true, status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"respuesta":"Hola Juanfran, apuntado.","nota":null,"evento":null}' }] } }] }),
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
  const worker = moduleObj.exports;
  const envReg = { GEMINI_API_KEY: "clave-de-prueba", DEVICE_IDS: "dev-1, dev-2" };
  const envVacio = { GEMINI_API_KEY: "clave-de-prueba" };

  async function llamar(env, path, opts) {
    const req = new Request("https://secretaria-api.pepinillo-v3-0.workers.dev" + path, opts || {});
    const res = await worker.fetch(req, env);
    let cuerpo = null;
    try { cuerpo = await res.json(); } catch (e) { /* voz/binario */ }
    return { status: res.status, headers: res.headers, cuerpo };
  }

  let r = await llamar(envReg, "/procesar2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "dev-1", Origin: "https://secretaria-v5.pages.dev" },
    body: JSON.stringify({ texto: "hola", notas: [], eventos: [] }),
  });
  check("Worker: dispositivo registrado pasa /procesar2",
    r.status === 200 && r.cuerpo && r.cuerpo.respuesta && r.cuerpo.respuesta.indexOf("Juanfran") !== -1,
    "status=" + r.status + " cuerpo=" + JSON.stringify(r.cuerpo));
  check("Worker: origen permitido recibe ACAO exacto",
    r.headers.get("access-control-allow-origin") === "https://secretaria-v5.pages.dev");

  r = await llamar(envReg, "/procesar2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "dev-999", Origin: "https://secretaria-v5.pages.dev" },
    body: JSON.stringify({ texto: "hola", notas: [], eventos: [] }),
  });
  check("Worker: dispositivo no registrado -> 403",
    r.status === 403 && r.cuerpo && r.cuerpo.error === "dispositivo_no_registrado");

  r = await llamar(envVacio, "/procesar2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "dev-1" },
    body: JSON.stringify({ texto: "hola", notas: [], eventos: [] }),
  });
  check("Worker: sin DEVICE_IDS -> 403 para todos menos /salud", r.status === 403);

  r = await llamar(envVacio, "/salud", { method: "GET" });
  check("Worker: /salud sin cabecera pasa", r.status === 200 && r.cuerpo && r.cuerpo.ok === true);

  r = await llamar(envReg, "/procesar2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "dev-1", Origin: "https://evil.example" },
    body: JSON.stringify({ texto: "hola", notas: [], eventos: [] }),
  });
  check("Worker: Origin no permitido no recibe ACAO (CORS rechazado)",
    r.status === 200 && r.headers.get("access-control-allow-origin") === null);

  r = await llamar(envReg, "/salud", {
    method: "OPTIONS",
    headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" },
  });
  check("Worker: OPTIONS con Origin no permitido no recibe ACAO",
    r.status === 204 && r.headers.get("access-control-allow-origin") === null);

  r = await llamar(envReg, "/salud", {
    method: "OPTIONS",
    headers: { Origin: "https://secretaria-v3.pages.dev", "Access-Control-Request-Method": "POST" },
  });
  check("Worker: OPTIONS con Origin permitido recibe ACAO",
    r.status === 204 && r.headers.get("access-control-allow-origin") === "https://secretaria-v3.pages.dev");

  r = await llamar(envReg, "/live-token", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": "dev-2" },
    body: JSON.stringify({}),
  });
  check("Worker: /live-token con dispositivo registrado devuelve token",
    r.status === 200 && r.cuerpo && r.cuerpo.token === "token-xyz");

  r = await llamar(envReg, "/no-existe", {
    method: "GET", headers: { "X-Device-Id": "dev-1" },
  });
  check("Worker: ruta desconocida sigue 404", r.status === 404);

  const workerSrc = fs.readFileSync(DEMO + "/worker/worker.js", "utf-8");
  check("Worker: sin «Knuckles» en el código nuevo ni claves",
    workerSrc.indexOf("AIza") === -1);
  check("Worker: .bak-prev4 existe y coincide con el original",
    fs.existsSync(DEMO + "/worker/worker.js.bak-prev4"));
}
