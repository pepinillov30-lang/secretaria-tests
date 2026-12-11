# RE-VERIFICACIÓN ANTES DE LA MAÑANA — 2026-12-09 (07:0x CET)

Revisión a fondo pedida por Juanfran antes de despertar: revisar TODO de nuevo y contar honestamente cada fallo, por pequeño que sea. Prefiere un error reconocido por arreglar que un fallo que no se note.

**Reglas de esta re-verificación:** no se escribió a Juanfran, no se tocó su PC, no se desplegó nada a secretaria-v5, no se probó /voz (cuota Gemini muerta, no se martillea).

## Resumen

- **33 comprobaciones en total, 18 de ellas suites de tests.**
- **Tests: 18 suites, 1051 PASS, 3 FAIL.** Los 3 FAIL tienen la misma causa conocida: falta el WAV del saludo neutro (y en la copia v5.3, el saludo de mañana que falta).
- **Ficheros, Drive, red y mascota autónoma: todo OK** salvo los pendientes ya conocidos.
- **Despliegue v5.3 nuevo: OK** (canónica 200), con 2 hallazgos (título v5.1 en vez de v5.3; la URL de preview tardó en responder, ya responde 200).
- **Dossier de Xavi: sin montar** (solo las 5 capturas). Hallazgo honesto, no escondido.

---

## 1. Suites de tests (re-ejecutadas todas, sin tocar código)

### ~/workspace/secretaria-v5/tests/

| Suite | PASS | FAIL | Detalle del fallo |
|---|---|---|---|
| verificacion-v4.js | 89 | 0 | — |
| verificacion-v4.1.js | 44 | 0 | — |
| verificacion-v4.2.js | 57 | 0 | — |
| verificacion-v4.2.1.js | 50 | 0 | — |
| verificacion-probar-voz.js | 28 | 0 | — |
| verificacion-v2v3-compat.js | 40 | 0 | — |
| verificacion-v5.0.js | 103 | 1 | FAIL F1: falta el saludo neutro único (WAV válido >50 KB) |
| verificacion-v5.1.js | 64 | 0 | — |
| verificacion-v5.2.js | 76 | 1 | FAIL X8: falta o es inválido saludo-neutro.wav |
| **Subtotal** | **551** | **2** | |

### ~/workspace/secretaria-v5-3-diseno/tests/

| Suite | PASS | FAIL | Detalle del fallo |
|---|---|---|---|
| verificacion-v5.3-diseno.js | 24 | 0 | — |
| verificacion-v4.js | 90 | 0 | — |
| verificacion-v4.1.js | 44 | 0 | — |
| verificacion-v4.2.js | 57 | 0 | — |
| verificacion-v4.2.1.js | 50 | 0 | — |
| verificacion-v5.0.js | 103 | 1 | FAIL F1: faltan los 9 saludos pregrabados (WAV válidos >50 KB) |
| verificacion-v5.1.js | 64 | 0 | — |
| verificacion-probar-voz.js | 28 | 0 | — |
| verificacion-v2v3-compat.js | 40 | 0 | — |
| **Subtotal** | **500** | **1** | |

**Total: 1051 PASS, 3 FAIL (18 suites).** Logs completos en `/tmp/testruns/`.

### Desviaciones respecto a lo esperado (no escondidas)

- **v4 en la copia v5 = 89 PASS (0 FAIL), en la copia v5.3 = 90 PASS.** Un test menos en la copia v5, sin fallos. No es una regresión (ya estaba así en la revisión nocturna: 89/89 en v5.2, 90/90 en v5.3), pero el número difiere entre copias y queda anotado.
- **v5.0 F1 en la copia v5** ya no apunta a `saludo-manana-2.wav`: el test en esta copia exige el **saludo neutro único**. El fallo es el mismo de fondo (falta el WAV neutro).
- **La copia v5.3 no tiene `verificacion-v5.2.js`** en `tests/` (su base es v5.1). Por eso no se ejecutó ninguna suite v5.2 allí. No es un fallo: es que no existe ese fichero en esa copia.

---

## 2. Ficheros (ls/md5, solo lectura)

### 2.1 Saludos — `secretaria-v5/site/saludos/` — OK

8 ficheros `.wav`, todos WAV válidos, hashes distintos (no son copias entre sí):

| Fichero | Tamaño (bytes) | md5 |
|---|---|---|
| saludo-manana-0.wav | 455610 | cbc956b6eb052a04921fd5dde153072c |
| saludo-manana-1.wav | 467130 | 3fa063099f25d3055dd153e0a9657f7d |
| saludo-noche-0.wav | 467130 | ed2e9ebb4787ef13f8dd888a80a94907 |
| saludo-noche-1.wav | 374970 | 5164ab2eb1996f367f7c8184efae7760 |
| saludo-noche-2.wav | 455610 | 527f02f631425dcbeaf4e9e1d29eed26 |
| saludo-tarde-0.wav | 424890 | 0019f72cd889e8775fe6dc48c50ab4c7 |
| saludo-tarde-1.wav | 376890 | c2a16086eda19aba780516e4279d3e84 |
| saludo-tarde-2.wav | 390330 | c8ae9ad84c2f72136a991e616da19c79 |

- **saludo-manana-2.wav: NO existe** (confirmado). Son 8 de 9, como ya se sabía.
- **saludo-neutro.wav: NO existe** (confirmado). Bloqueado por la cuota Gemini muerta.

### 2.2 Capturas Xavi — `fuentes/presentacion-xavi/` — OK

Las 5 existen, 2026-12-09 02:22, todas **850 × 1100 px, PNG 8-bit/color RGB**:

| Fichero | Tamaño (bytes) |
|---|---|
| arranque.png | 154068 |
| ella.png | 349633 |
| notas.png | 371913 |
| calendario.png | 374591 |
| ajustes.png | 378326 |

### 2.3 PENDIENTES.md — OK

Existe, **26453 bytes, 245 líneas, 30 ítems numerados** (del `## 1.` al `## 30.`), más la sección «Para mañana por la mañana».

### 2.4 METODOLOGIA.md — OK

Existe, **9487 bytes, 77 líneas**.

### 2.5 Voz de referencia — `fuentes/voz-referencia/` — OK

- RECETA.md: existe, **5466 bytes**.
- voz-referencia-despina-calmada.wav: **455610 bytes, md5 527f02f631425dcbeaf4e9e1d29eed26**.
- Comparación con `site/saludos/saludo-noche-2.wav`: **IDÉNTICOS** (mismo md5, mismo tamaño). La caja fuerte es copia exacta.

### 2.6 Mascota — `fuentes/mascota-demo/` — OK

- index.html: existe, **7610 bytes**.
- mascota-rasta-chibi.png: existe, **2421596 bytes, 1600 × 1600 px**.
- Nota: en esa carpeta hay además el duplicado de generación `media-generation-mascota-rasta-chibi-0-3150a6a5-cd2b-4c28-b76e-8c9835ad1f51.png` (mismo tamaño que el PNG bueno) y el nuevo `mascota-sola.html` (ver §5).

### 2.7 Dossier Xavi — SIN MONTAR (hallazgo honesto)

Búsqueda en todo `~/workspace` (`*xavi*`, `*dossier*`, `*.pdf`, `*.docx`): **cero resultados** de documento/PDF final del dossier. Solo existen las 5 capturas (§2.2) y notas de trabajo. **El dossier final NO está montado todavía.** Hay que hacerlo por la mañana (o decirle que va en formato presentación animada, que es lo que él barajó a las 05:21).

---

## 3. Drive (conector, verificado)

Carpeta **«00_MUSE — Proyectos»** (jf.musia, cuenta de pruebas) con sus 5 hijas y el léeme:

- 00_LEEME — Estructura.txt
- Memoria y método
- Obsidian — Enlace
- Oracle y Claudia OS
- Alvin en el PC
- Secretaria (con Fuentes / Presentaciones / Copias de seguridad)

**ESQUEMA-ALVIN está en «Alvin en el PC»**: `00_ESQUEMA-ALVIN — Cómo construir a Alvin.md`. OK.

---

## 4. Despliegue v5.3 en proyecto nuevo (vista previa)

- **Proyecto nuevo creado:** `secretaria-v53-diseno` (rama de producción `main`), wrangler 4.172.1, sin errores.
- **Despliegue:** 20 archivos subidos desde `~/workspace/secretaria-v5-3-diseno/site/` en 4,90 s. «Deployment complete!»
- **URL canónica:** https://secretaria-v53-diseno.pages.dev/ — **HTTP 200** (verificado dos veces).
- **URL de preview:** https://c79e5baf.secretaria-v53-diseno.pages.dev/ — al principio devolvía 000 («Empty reply from server»); **en la re-comprobación de las 07:0x ya responde HTTP 200**. Era propagación, no un fallo del despliegue.
- **No se tocó el proyecto secretaria-v5 ni el Worker.**

### Hallazgo 1 — el título dice v5.1, no v5.3

`<title>Secretaria — v5.1</title>` en la URL canónica. No es error de despliegue: la fuente local ya trae ese título. El diseño v5.3 dejó la etiqueta en 5.1 a propósito («subirla al fusionar»). **Pero cuando Juanfran abra la preview verá «v5.1» y puede pensar que es la versión vieja.** Hay que avisarle antes de enseñarla, o subir la etiqueta a 5.3 en la fuente y redesplegar (decisión para la mañana).

---

## 5. Mascota autónoma (nueva)

**Fichero:** `~/workspace/secretaria-v5/fuentes/mascota-demo/mascota-sola.html` — **3236405 bytes (~3,1 MB)**, sensato (por debajo de ~5 MB). El PNG pesa 2421596 bytes; su base64, 3228796 caracteres; el resto del HTML son ~7,6 KB.

- `node --check` del `<script>` extraído: **OK**.
- Data URI presente (`src="data:image/png;base64,..."`).
- **Cero referencias** a la imagen local: no queda `mascota-rasta-chibi.png` ni ningún otro `src`/`href` externo.
- Script byte a byte idéntico al de `index.html`: misma flotación, arrastre, bocadillo con los 4 saludos y salto espontáneo.
- `index.html` y el PNG original sin modificar.

---

## 6. Red (curl, sin coste Gemini)

- Worker `/salud`: **HTTP 200, `{"ok":true,"cerebro":true}`**. OK.
- https://secretaria-v5.pages.dev/ : **HTTP 200, `<title>Secretaria — v5.2</title>`, «Versión 5.2»**. OK. En vivo sigue la v5.2 con franja (no la neutra).

---

## 7. Fallos y cosas a revisar con Juanfran

Todo lo encontrado, por pequeño que sea. Nada escondido.

1. **Falta `saludo-neutro.wav`.** Causa los 2 FAIL de la copia v5 (v5.0 F1 y v5.2 X8). Bloqueado por la cuota Gemini muerta desde la madrugada. Hay que comprobar si se ha recuperado (sin martillear) y, si vuelve, generarlo con la receta limpia y desplegar la v5.2 neutra. Hasta entonces, la v5.2 en vivo es la de franja.
2. **Falta `saludo-manana-2.wav`.** Son 8 de 9 saludos por franja. Causa el FAIL de v5.0 F1 en la copia v5.3. Corrección honesta pendiente: a Juanfran se le dijo «los cinco audios» y eran 4 de 5. Con el saludo neutro, este fichero deja de ser necesario; pero si se vuelve a la vía de franja, sigue faltando.
3. **La preview v5.3 dice «v5.1».** La etiqueta visible no se subió al hacer el diseño. Al enseñarla hay que avisarle, o subirla a 5.3 y redesplegar. (La URL nueva es https://secretaria-v53-diseno.pages.dev/ — no entregada a nadie todavía.)
4. **El dossier de Xavi no está montado.** Solo las 5 capturas. Falta el documento/presentación final (para Xavi y para buscar financiación; formato en consideración: presentación animada que hable y suene).
5. **v4 da 89 en la copia v5 y 90 en la copia v5.3.** Sin fallos en ninguna, pero el número difiere entre copias. Anotado para que no parezca un error de conteo al enseñarlo.
6. **La copia v5.3 no tiene suite v5.2.** Su base es v5.1; la fusión con v5.2 sigue pendiente (diseño sobre código v5.2 + re-ejecutar suites + subir etiqueta).
7. **La URL de preview de v5.3 tardó en responder** (000 al principio, 200 después). Era propagación; ya responde. Si al enseñarla vuelve a fallar, usar la canónica.
8. **Sin micrófono no se pudo probar:** la conversación Live completa, la reconexión Live al cambiar un nivel, los ajustes de voz por voz en vivo ni la voz del saludo neutro en el móvil. Todo eso solo lo puede probar él en su móvil, y hay que decirlo así.
9. **La barra inferior:** el código tiene el padding desde v3 y Juanfran dice que en v5.1 funcionaba bien en su móvil; la duda vino solo de la captura del navegador cloud. Falta la comprobación en vivo a 390 px para cerrarlo del todo (también su idea de que el verde de abajo podría estar más arriba).
10. **Duplicado de generación de la mascota** en `fuentes/mascota-demo/` (`media-generation-...png`, mismo tamaño que el PNG bueno). Inofensivo, pero sobra: se puede borrar en la limpieza.
11. **La cuota Gemini sigue sin hora de recuperación conocida.** No se probó /voz en esta re-verificación, a propósito. Si sigue muerta por la mañana, las opciones de la v5.2 (esperar / apaño franja / desplegar neutro ya) se presentan DESPUÉS de que vea, no antes.

## 8. Verificación en vivo v5.2 (navegador real, 07:04–07:08 CET) + evidencia del registro

**Ventana usada: 1920×1000 px, NO ~390 px** (la herramienta no ofrece resize). Lo de «sin scroll» y la barra inferior a 390 px reales queda SIN PROBAR; el resto se comprobó a ancho de escritorio.

### Resultados punto por punto

- **Arranque: PASA.** «CARGANDO ASISTENTE», «Versión 5.2», EMPEZAR, pasos con porcentaje («Cargando memoria...», «Coordinando tareas…», «Lista»).
- **Saludo flotante: PASA a 1920 px.** Ventana traslúcida centrada, texto exacto «Buenos días, Juanfran. Ya estoy lista, ¿empezamos el día con buen pie?» + pregunta. Botones «Lo urgente», «Lo pendiente» y «Tomar nota» enteros y pulsables sin scroll. «Lo urgente» cerró el saludo: «Hoy no tienes nada apuntado, Juanfran. El día está libre.»
- **Tocar fuera: PASA.** Cierra la ventana y deja conversar.
- **Dictado por turnos (escrito, sin micrófono): PASA.** «pon la calma al 5» → «De acuerdo: calmada nivel 5 de 5.» (nivel absoluto real). «habla más dulce» → «(nivel 3 de 5).» Sin micrófono no se pudo dictar por voz.
- **Pestañas y barra inferior: PASA a 1920 px.** Las cuatro vistas se ven enteras y la barra es visible y pulsable en las cuatro, sin contenido tapado de forma permanente. Matiz: las pestañas no aíslan del todo; son secciones de una sola página larga con scroll y al cambiar quedan visibles paneles anteriores por encima (p. ej. el panel Dictar sobre CALENDARIO).
- **Enviar registro: PASA.** «✅ Registro enviado».
- **Calendario: PASA.** Semana, Mes y Día responden al tocar. **Typo confirmado en vivo:** «Diciembre De 2026», «Martes, 15 De Diciembre De 2026», «Semana Del 7 Al 13 De Diciembre De 2026» (la D de «De» en mayúscula).
- **Live: PASA hasta donde permite la nube.** Conecta en el intento 1/4 con `gemini-3.8-live`; después avisa de que no puede usar el micrófono. Sin conversación de voz real.
- **A ancho de escritorio la app se estira a pantalla completa** en vez de la columna móvil (solo el splash y el saludo van centrados). En su móvil es la columna; esto solo afecta al navegador cloud.

### La voz del saludo: FALLA en este navegador (y la causa está demostrada)

- El navegador no oyó nada capturable durante el saludo en dos arranques («Nothing played») y la etiqueta decía «Suena: voz del móvil (respaldo)».
- **CORRECCIÓN al informe del navegador:** dijo que «el camino Gemini funciona» porque al pulsar «Probar» sonó «Hola Juanfran, soy tu secretaria.» y la etiqueta cambió a «Suena: voz Gemini (Despina)». **Eso es incorrecto.** El registro del buzón (último registro 06:06:57Z, dispositivo cloud v5) demuestra:
  - `[saludo_pregrabado] fallo fetch saludos/saludo-manana-0.wav no-audio text/html; charset=utf-8` (el fichero no está en vivo; la franja de mañana pide un WAV que no existe desplegado).
  - **Nueve fallos `[voz] HTTP=502` entre las 06:04:39Z y las 06:05:58Z** (saludo y dos confirmaciones de dictado, 3 intentos cada una) → `[saludo] camino=movil`.
  - `[probar] voz=Despina via=local ok` (06:06:28Z): lo que sonó al pulsar «Probar» fue **el fichero local `voces-prueba/Despina.wav`**, no `/voz`. La etiqueta «voz Gemini (Despina)» describe la voz, no el camino.
- **Conclusión honesta: la cuota Gemini sigue muerta a las 07:06 CET.** El WAV neutro sigue sin poder generarse; las opciones de la v5.2 se presentan después de que vea, no antes. No se hicieron más intentos de `/voz` (no martillear).
- Lo que sí quedó demostrado: los niveles absolutos funcionan (`[ajuste_voz] rasgos=calmada:5`, `rasgos=dulce:3` en el registro).

## 9. Verificación visual v5.3-diseño (navegador real, 07:10–07:12 CET)

**URL:** https://secretaria-v53-diseno.pages.dev/ — **ventana 1920×1000 px, NO ~390 px** (no se pudo achicar). La app se ve como columna central de ~540 px sobre fondo a pantalla completa. Todo lo comprobado es a ese ancho; el layout móvil real (chips en una fila, rejilla, cajón a ancho completo) queda sin probar.

- **Arranque y título: CONFIRMADO v5.1, no v5.3.** Título «Secretaria — v5.1», arranque «Versión 5.1». Hallazgo ya conocido (§4): la etiqueta no se subió al hacer el diseño.
- **ELLA / Conversación: PARCIAL.** Burbujas de saludo en serif (Georgia), fondo oscuro con esquinas ámbar, interfaz en sans. Textos: «Hola, Juanfran. Soy Ámbar, tu secretaria. Estoy aquí, contigo.» y «Puedes hablarme o escribirme. Lo que me cuentes queda guardado aquí, en tu dispositivo.» NO se pudo verificar la distinción ámbar-izquierda / cian-derecha ni la hora discreta: no hay conversación previa en esta copia (origen nuevo, sin datos) y el cerebro no responde (origen no activado, esperado).
- **NOTAS: PARCIAL.** Los 5 chips de filtro están y funcionan («Hoy» pasa a ámbar al seleccionarlo). **Lista vacía: grupos plegables por día y fila de etiquetas por nota SIN PROBAR por falta de datos en esta copia.** Queda pendiente cerrar esto (vía: activar el dispositivo de este origen y crear notas, o sembrar datos).
- **CALENDARIO: SÍ.** «Diciembre 2026» en serif grande, celdas redondeadas con aire. Hoy (9) en ámbar; al tocar el 15 pasa a Día y al volver a Mes queda seleccionado con halo/borde cian y negrita. Botones ‹, Hoy, › y Mes/Semana/Día visibles y pulsables.
- **AJUSTES: SÍ.** Las 6 secciones plegables están (VOCES abierta por defecto, PERSONAJE, ESTE DISPOSITIVO, COPIA DE SEGURIDAD, PARA MUSE, ZONA DE PELIGRO en rojo/rosa). PERSONAJE y ESTE DISPOSITIVO se despliegan al tocar; el resto quedaron como cabeceras plegadas sin abrir una a una. Encabezado «AJUSTES» y «Versión 5.1».
- **Cajón de sesiones: SÍ, con un pero (HALLAZGO REAL).** El botón ☰ está en las cuatro vistas, abre el cajón «SESIONES» y cierra bien. **PERO el ☰ fijo tapa parcialmente el icono/título de la vista al estar arriba (se ve el iconito asomando bajo el botón en NOTAS y CALENDARIO) y al hacer scroll sigue flotando sobre el contenido (en AJUSTES tapaba la fila de Leda).** Con el cajón abierto, el velo tapa el botón ELLA de la barra inferior (comportamiento normal de modal, no es fallo). **Arreglo sugerido para la fusión: dar a los títulos el hueco izquierdo del ☰ o meter el ☰ en la fila del encabezado.**
- **Barra inferior: SÍ.** Visible y pulsable en las cuatro vistas, activa resaltada con pastilla. Al bajar al final de ELLA, el último bloque queda completo por encima de la barra, sin tapar contenido.
- **Sin scroll horizontal ni textos cortados** en lo probado; todos los botones probados respondieron (EMPEZAR, chips, días, cabeceras, navegación inferior).
- **Sin probar:** cerebro, voz y Live (error de acceso esperado), envío de mensajes y burbuja de Juanfran con su hora, notas reales con grupos/etiquetas/fotos, apertura individual de COPIA DE SEGURIDAD, PARA MUSE y ZONA DE PELIGRO, y todo el layout a ~390 px.

## 10. NOTAS con datos reales en la preview v5.3 (navegador, 07:13–07:15 CET)

Tras activar el origen y el dispositivo, el cerebro respondió a las 3 frases por escrito (pill «CEREBRO GEMINI: CONECTADO»). **/procesar2 funciona: solo la voz TTS está muerta, no el cerebro.**

- **Clasificación correcta:** «apúntame que tengo médico el jueves a las diez» creó un **evento** de calendario (jueves 11-XII-2026, 10:00), no una nota — es la regla de /procesar2 (compromiso con día = solo evento).
- **Notas creadas (2):** «Comprar pan y leche» y «Idea: calendario de adviento de cervezas».
- **NOTAS: SÍ, con datos reales.** Grupo «▼ HOY · 2 NOTAS» abierto por defecto; se pliega y se reabre al tocarlo. Cada nota: fecha/hora en ámbar («MIÉ, 9 DIC · 07:14»), título en serif, línea «Dijiste: «…»» con el texto original, y **su tema como chip, puesto por el cerebro: «compras» e «ideas»** (el etiquetado automático funciona). Botones «→ Muse» y «🗑 Borrar» por nota.
- **Filtros: SÍ.** «Hoy» muestra las 2; «Para Muse» vacía la lista con el mensaje «Nada para Muse todavía. Toca «→ Muse» en una nota y aparecerá aquí.» («Esta semana» y «Con foto» no se pulsaron; ninguna nota tiene foto).
- **ELLA / Conversación en Dictar: HALLAZGO REAL (heredado de la base, no un fallo del diseño v5.3).** Los mensajes escritos NO aparecen como burbuja cian a la derecha y las respuestas de ella salen en la caja del panel DICTADO (oscura, borde verdoso, serif a la izquierda), una cada vez, sustituyendo a la anterior. Ninguna línea lleva hora en Dictar. **Causa verificada en código:** `aplicarRespuesta2` (el camino normal de dictado por /procesar2) llama a `ponerRespuesta` y a `registrarTurno`, pero NO a `lineaConversacion`; solo lo hace para Buscar y para los interceptos (pregunta por la voz, ajuste de voz, envío a Muse). Los turnos sí se repintan como líneas al recargar (`pintarRegistroConversacion` los lee del registro guardado), y `lineaConversacion` en v5.3 sí añade la hora discreta. **Comprobado que la v5.2 local tiene exactamente el mismo código** (su `aplicarRespuesta2` tampoco pinta líneas y su `lineaConversacion` no lleva hora). **Arreglo (para la fusión, no aplicado ahora): dos llamadas a `lineaConversacion("el"/"ella")` en `aplicarRespuesta2`.** Es el modo que más usa Juanfran, así que conviene enseñárselo como hallazgo y no como sorpresa.
- **Cosmético:** la primera burbuja de saludo cambió a «✅ Guardado.» tras guardar notas (el estado se escribe en esa zona).
- **Sin probar:** grupo «Ayer» (no hay notas de ayer), filtro «Con foto», nota marcada «Para Muse» con contenido, que el médico se vea en el CALENDARIO el día 11, y las burbujas ámbar/cian con hora en Live/Conversar (sin micrófono en cloud).
