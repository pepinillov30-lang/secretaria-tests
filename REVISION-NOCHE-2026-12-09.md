# Revisión nocturna — Secretaria v5.2 y v5.3-diseño

**Fecha:** 2026-12-09, ~04:45 CET. **Autor:** auditoría de solo lectura (Muse).
**Reglas de esta revisión:** no se modificó código, no se desplegó nada, no se tocó el Worker ni DEVICE_IDS, no se llamó a `/voz` (cuota muerta), no se escribió a Juanfran.

**Alcance revisado:** `~/workspace/secretaria-v5/index.html` (5.871 líneas; raíz y `site/index.html` idénticas, `cmp` OK), `tests/`, `~/workspace/secretaria-v5-3-diseno/` + `DISEÑO-v5.3.md`, captura `fuentes/presentacion-xavi/ella.png`, `fuentes/voz-referencia/RECETA.md`.

## Resumen ejecutivo

- **La v5.2 neutra está sólida en código.** Los 10 puntos del encargo + los 2 cambios de plan (saludo neutro, frase de estilo limpia) están implementados y los tests los cubren. **He re-ejecutado las 9 suites: 551 PASS, 2 FAIL** — los 2 fallos son el mismo motivo, la falta de `saludo-neutro.wav` (v5.0 F1, v5.2 X8). Sintaxis JS verificada (`node`, 178.860 caracteres de script).
- **Lo único que falta para entregar es el WAV neutro**, bloqueado por la cuota de Gemini (429, ~2,5 h muerta). No es un defecto de código.
- **La barra inferior NO es una regresión de la v5.2.** El código la protege desde la v3 (96 px de hueco frente a ~69 px de barra). Lo que se ve en la captura es casi seguro un artefacto de la captura PDF a página completa. Falta cerrarlo con una comprobación en vivo a 390 px (ver §3).
- **La copia en Drive no existe** (solo exportar/importar JSON manual). Recomiendo UNA vía (§4): la app manda la copia al buzón y Muse la sube a Drive con el conector (ya conectado, verificado) en una pasada programada. Sin OAuth en la app, sin caducidad de 7 días, sin secretos nuevos.
- **La pantalla de carga** puede pasar a varias barras + un sonidito sintetizado sin ficheros (§5).
- **5 ideas robadas** con fuente (§6): YUI, Lumen, BuddyChat, Hitomi y Eve/Yaven.

## 1. Qué está sólido (v5.2, con evidencia de código)

| Punto del encargo | Evidencia |
|---|---|
| Niveles absolutos («pon la calma al 5», combinadas, dígitos y palabras uno-cinco) | `detectarAjusteVoz` (l. 3443), `NUMERO_RE = "(\\d\|uno\|dos\|tres\|cuatro\|cinco\|cero)"` (l. 3479), `NUMERO_VALOR` (l. 3480). Confirmación con números reales (l. 3595-3600) y `[ajuste_voz] niveles=` (l. 3610). |
| Reconexión Live en caliente | `reconexionLiveEnCurso` (l. 3173), `pedirReconexionVoz()` espera a que ella termine su turno, 6 s de respaldo (l. 3181-3195); `reconectarLivePorVoz()` arranca la sesión nueva en paralelo (l. 3199-3210); todos los handlers Live ignoran la sesión vieja hasta el cambio (`live !== sesion && !sesion.esReconexion`, l. 4101-4242); cierre silencioso de la vieja (l. 3212+). Un ajuste = una reconexión como mucho. |
| Saludo neutro único | `SALUDO_NEUTRO` (l. 4992) y `SALUDO_NEUTRO_CUERPO` (l. 4993); `saludoParaHora()`/`SALUDOS` eliminados (0 ocurrencias); `saludoUnaVez()` pide siempre `saludos/saludo-neutro.wav` (l. 5029). |
| Sin confirmaciones habladas durante Live | `hablarSiNoLive(texto) { if (!live) hablar(texto); }` (l. 3707), usado en las 4 ramas del envío (l. 3724-3752). En turno Live: pregunta por la voz → solo línea de sistema; ajuste → solo línea de sistema + reconexión; envío → `ejecutarEnvioAMuse` (l. 3966-4007). `aplicarAjusteVoz` no habla por sí misma (devuelve el texto; lo habla quien llama solo en dictado, l. 2651). |
| Instrucción Live honesta | l. 3096-3115: niveles solo los de la conexión, nunca inventar; no puede cerrar la llamada; no tiene memoria entre sesiones; la app aplica los cambios y reconecta; velocidad/tono solo vía «habla más despacio/agudo». |
| Rasgos despacio, aguda, traviesa | `RASGOS_NIVELES` (l. 1552): calmada, joven, cálida, cariñosa, sensual, dulce, alegre, pícara, traviesa, despacio, aguda. Detector normaliza `travieso→traviesa`, `agudo→aguda`, `lent[oa]→despacio` (l. 3467-3469). |
| Dedupe por turno | `rasgosVistos` en `aplicarAjusteVoz` (l. 3595+): un rasgo solo sube/baja un nivel por frase. |
| Ventana flotante del saludo | `#veloSaludo` (l. 990): `position: fixed; inset: 0; z-index: 80`, velo traslúcido, `#burbujaPregunta` centrada (máx. 420 px), tocar fuera la cierra. Confirmada visualmente en `ella.png`. |
| Endurecimiento pregrabado | l. 5043: `if (!blob.type || blob.type.indexOf("audio/") !== 0)` → registra `fallo fetch … no-audio` y cae a `hablar()`. Antes el HTML de error se registraba mal como `fallo audio`. |
| Frase de estilo limpia | `estiloVozDesdeNiveles()` (l. 1614+): nivel 1-2 en la base, nivel 2 además «un poco más X», nivel 3+ solo «muy X». Con los defaults sale exacto «voz calmada, joven, cálida y cariñosa» (la receta de `saludo-noche-2.wav`). Números solo en confirmaciones, registro y línea de niveles Live. Tests Z1-Z6 en verde. |

**Tests re-ejecutados por mí (Node, 2026-12-09 ~04:45):** v4 89/89, v4.1 44/44, v4.2 57/57, v4.2.1 50/50, probar-voz 28/28, v2v3-compat 40/40, v5.0 103/104 (solo F1), v5.1 64/64, v5.2 76/77 (solo X8). **Total 551 PASS, 2 FAIL**, ambos por `saludo-neutro.wav`. (v4 es 89 y no 90 porque la suite perdió un check al eliminar `saludoParaHora`; cambio intencionado, no regresión.)

**v5.3-diseño (copia en `secretaria-v5-3-diseno/`, base v5.1):** suite nueva 24/24 (verificada por el constructor; heredadas en verde en su copia). Cambios coherentes y acotados: serif Georgia para las palabras, burbujas, notas por día plegables + filtros + etiquetas (`nota.etiquetas` lista), calendario de 48 px, Ajustes en 6 `<details>`, cajón de sesiones ☰. JS mínimo anotado `// v5.3-diseño`, sin IDs cambiados. **Riesgo de fusión bajo:** la v5.2 no reescribió `pintarNotas` ni `lineaConversacion` (la v5.3 sí, y de forma aditiva); la fusión es aplicar el diseño sobre el código v5.2, re-ejecutar las 9 suites y subir la etiqueta visible (quedó en 5.1 a propósito). El saludo no se tocó en la v5.3 (es de la v5.2).

## 2. Qué está roto o en riesgo

### R1 — Falta `saludo-neutro.wav` (bloqueante para la entrega, no es defecto de código)
Los 2 únicos FAIL de tests son su ausencia. La cuota de Gemini lleva ~2,5 h devolviendo 429 (últimos intentos 03:02–03:04 UTC, 4/4 con `estado_gemini: 429`). Sin el WAV, el saludo neutro cae a `/voz` (429) → voz del móvil a todas las horas. En vivo sigue la v5.2 con franja: de noche suena pregrabado (`saludo-noche-0.wav` sirve 200 `audio/wav`), de mañana `saludo-manana-0.wav` da 200 `text/html` (no está desplegado) → voz del móvil. **Mañana Juanfran quiere VER, no decidir:** que vea primero la v5.2 con franja + ventana flotante funcionando, y las 3 opciones después.

### R2 — `saludo-manana-2.wav` no existe (el informe del constructor se equivoca)
El constructor afirmó que «los 9 WAV por franja existen en disco». **Falso, verificado por mí dos veces (`ls` + `find`): son 8 de 9.** Falta `saludo-manana-2.wav` en todo `secretaria-v5/`. Afecta a la opción 2 (desplegar franja + WAVs): los días con índice 2 (día 11, 14, …) caerían a `/voz` en franja mañana. Con el saludo neutro es irrelevante; sin él, hay que generar ese WAV también cuando vuelva la cuota.

### R3 — La barra inferior (veredicto completo en §3)
No es regresión de la v5.2. Queda una comprobación en vivo por la mañana para cerrarlo del todo.

### R4 — El build desplegado no es el código local
En vivo está la v5.2 **con franja** (título «Secretaria — v5.2», saludo nocturno, ventana flotante); en local está el código **neutro** (`SALUDO_NEUTRO` presente, `saludoParaHora` eliminado). El build con franja **no tiene copia en disco** (solo vive desplegado; `backup-pre-v5.2/` es la v5.1). Consecuencia: la opción 2 (franja + WAVs) exige reconstruir el build con franja o recuperar el despliegue; no es «desplegar la carpeta tal cual» (eso desplegaría el neutro = opción 3).

### R5 — La reconexión Live no se ha probado en vivo
El código tiene todas las guardas (sesión paralela, sustitución solo con `setupComplete`, vieja viva si falla, un ajuste = una reconexión), pero sin micrófono en cloud nadie la ha visto funcionar. Solo la puede probar él en su móvil. Debe decirse así en la entrega, no darse por hecha.

### R6 — Copia en Drive: no implementada (ver §4)
Hoy solo `exportarCopia()` → descarga manual de `secretaria-copia-YYYY-MM-DD.json` (notas, eventos, paraMuse, personaje, voces) e `importarCopia()` con validación. Funciona, pero depende de que él recuerde exportar y guarde el fichero.

### R7 — Menor: el rasgo con nivel 2 sale dos veces en la frase de estilo
`estiloVozDesdeNiveles()`: un rasgo con nivel 2 entra en la base Y en «un poco más X» («voz calmada, joven, …, un poco más calmada y joven»). Es intencionado y está cubierto por el test Z1 (la frase exacta pasa). Se lee natural en español. No tocar.

### R8 — Menor: el velo del saludo tapa el botón Conversar mientras está abierto
Por diseño (modal hasta que se toca fuera o se elige). Aceptable; si molesta, que el velo no cubra la zona del botón (no prioritario).

## 3. Veredicto: la barra inferior

**Veredicto: NO es una regresión de la v5.2 y, según el código, NO tapa contenido. Lo de la captura es casi seguro un artefacto de captura. Falta la confirmación en vivo a 390 px.**

**Evidencia de código (v5.2, idéntica en v4.2.1, v5.1 y v5.3-diseño):**

- `.barra-nav` (l. 776): `position: fixed; bottom: 0; left: 0; right: 0; z-index: 40; padding: 6px 4px calc(6px + env(safe-area-inset-bottom))`. Altura real: botones `.nav-btn` (icono 21 px + hueco 3 px + etiqueta ~16 px + padding 8+8 px = ~56 px) + padding de la barra 12 px + borde 1 px ≈ **69 px** (con `safe-area-inset-bottom` = 0 en Chrome Android).
- `.vista` (l. 712): cada vista es su propio contenedor con scroll (`height: 100%; overflow-y: auto`) y **`padding: 10px 14px calc(96px + env(safe-area-inset-bottom))`**, con el comentario *«Hueco inferior para que la barra fija no tape nunca el contenido»*. **96 px > 69 px: quedan ~27 px de margen.** No hay ninguna otra regla `.vista` ni ningún override de `#vistaElla` (verificado: una sola regla de padding en todo el fichero).
- La geometría se autoprotege: si el `safe-area-inset-bottom` crece (móviles con muesca), la barra Y el hueco crecen en la misma cantidad; el margen de 27 px se conserva.
- La fila «Compartir / Enviar conversación a Muse» (l. 1207-1208) vive dentro de `#panelConversar`, dentro de `#vistaElla` — es decir, DENTRO del contenedor con los 96 px de hueco. A máximo scroll su borde inferior queda 27 px por encima de la barra.
- El mismo CSS está byte a byte en v4.2.1 y v5.1: la v5.2 no tocó ni la barra ni el hueco. Una regresión exigiría un cambio que no existe.

**Por qué la captura muestra lo contrario:** `ella.png` viene de un PDF de página completa del navegador cloud (ventana 1920×1000, página renderizada a 850×1100). En una captura a página completa, un elemento `position: fixed` se pinta al pie de la PÁGINA capturada, no del viewport, y se superpone al contenido que en vivo solo se alcanza haciendo scroll dentro de `.vista` — donde el hueco de 96 px lo protege. La barra de la captura mide además ~100 px en coordenadas de imagen, no ~69 px: es la barra re-escalada de la captura, no la barra real.

**Qué falta para cerrarlo (mañana, navegador real a ~390 px):** abrir ELLA con una conversación larga, bajar hasta el final y comprobar que la fila «Compartir / Enviar conversación a Muse» queda entera por encima de la barra; lo mismo en NOTAS con varias notas y en CALENDARIO. Si ahí se ve tapada, el veredicto cambia y el arreglo es de una línea: subir el hueco de `.vista` de 96 px a ~110 px. Si se ve bien, el caso queda cerrado como artefacto de captura.

## 4. Recomendación: copia de seguridad en Drive (UNA vía)

**Vía recomendada: la app manda la copia al buzón y Muse la sube a Drive en una pasada programada. Sin OAuth en la app.**

Cómo funciona (nada de esto está construido; es la propuesta):
1. La app reutiliza `exportarCopia()` (ya construye el JSON exacto: notas, eventos, paraMuse, personaje, voces) y lo envía con el `POST /buzon` existente con un tipo nuevo `'copia'`. El Worker solo necesita añadir `"copia"` a la whitelist de tipos (hoy: resumen, conversacion, nota, registro) — una palabra.
2. Un trabajo programado (como el vigilante del registro, que ya revisa el buzón cada 2 h) lee el buzón con `GET /buzon`, toma la última copia y la sube a Drive con el conector de Google Drive (`hatch_gws_cli drive … +upload`, con `--name secretaria-copia-YYYY-MM-DD.json` y carpeta propia). El conector **está conectado** (verificado ahora mismo: `{"ok":true,"status":"connected"}`).
3. La app puede mandar la copia sola cada vez que Juanfran pulse «Exportar» (además de descargar el JSON, lo manda al buzón) o con un botón «Guardar copia en Drive»; y el trabajo programado la recoge.

**Límites honestos:** la copia llega a Drive con el retraso del envío + la pasada programada (no es instantánea); el buzón KV tiene tope de 50 entradas (una copia es una entrada; sobra); la copia viaja por el mismo buzón que ya llevan notas y conversaciones (mismo nivel de confianza, nada nuevo); la cuenta de Drive es la conectada hoy (la de pruebas) — al pasar a oficial hay que apuntar a la carpeta de la cuenta buena; si el móvil no tiene red, la copia espera en `localStorage` hasta el próximo envío (como el registro).

**Por qué no las otras vías:**
- *Drive API directa desde el Worker con refresh token guardado:* bloqueada por lo ya sabido — los refresh tokens de apps en modo testing de Google caducan a los 7 días. Es el mismo muro que tumbó el OAuth en la app.
- *Google Apps Script como puente:* gratis y sin caducidad de 7 días para un script propio, pero es una segunda base de código que Juanfran tendría que poseer y mantener, con su propio despliegue y URL secreta. Más piezas que la vía del buzón, que reutiliza todo lo que ya existe.
- *Seguir con la descarga manual:* válido como respaldo, pero depende de su memoria; él mismo notó que la conexión con Drive no está hecha.

## 5. Propuesta: pantalla de carga con varias barras + sonidito

**Hoy:** una sola barra (`#barraArranqueProgreso`, l. 971), texto «CARGANDO ASISTENTE», paso (`#pasoArranque`, l. 976) que rota por `PASOS_ARRANQUE = ["Cargando memoria…", "Coordinando tareas…", "Conectando cerebro…", "Lista"]` según el progreso (25/50/90 %, l. 4934-4943), porcentaje y botón EMPEZAR. Los pasos ya existen; falta mostrarlos como barras.

**Propuesta (sin tocar el cerebro ni la voz):**
- Tres mini-barras apiladas, cada una con su etiqueta y su propio relleno, ligadas a los pasos reales que ya se calculan: «Cargando memoria…» (0-25 %), «Coordinando tareas…» (25-50 %), «Conectando cerebro…» (50-90 %), y «Lista» (90-100 %) como destello final. Cada barra se llena cuando su paso está activo y queda completa al pasar al siguiente; la barra general actual puede quedarse como barra maestra fina encima o desaparecer.
- **Sonido:** sin fichero de audio y sin `/voz` (la cuota está muerta y un WAV sería otro punto de fallo). Un campanilleo sintetizado con WebAudio al pulsar EMPEZAR: 3 notas suaves (por ejemplo, Mi5–Sol5–Si5, onda sinusoidal con caída exponencial, ~600 ms en total, volumen bajo). Por qué al pulsar EMPEZAR y no al cargar: los navegadores bloquean el audio antes del primer gesto del usuario; la pantalla de arranque carga sola, así que el sonido solo puede sonar tras su toque — que es justo el momento del «destello». Si algún día se quiere sonido durante la carga, haría falta un toque previo (el mismo EMPEZAR, que ya existe).
- Coste 0 €, sin red, sin ficheros nuevos, ~40 líneas. Riesgo: que el campanilleo se oiga a deshora si pulsa EMPEZAR con el móvil en silencio — no suena, porque respeta el modo silencio del sistema (WebAudio pasa por el altavoz multimedia; en silencio, nada). Se puede añadir un interruptor en Ajustes («Sonido al empezar») si le molesta.

## 6. Ideas robadas (proyectos similares, con fuente)

1. **YUI — «Make your own waifu live on your desktop»** — https://github.com/yw0nam/YUI — Personaje VRM que vive ENCIMA de las ventanas del escritorio, sigue el cursor con la mirada, camina y salta entre ventanas, y «habla primero, con moderación» (saluda, pregunta si llevas callado, y calla cuando no hay nada que decir). Tú eliges su cerebro: modelo local, API o tu propio agente. Tiene demo en el navegador. **Qué robar:** la mascota no es un botón, es un personaje con iniciativa contenida (saluda al abrir, no atosiga); y el cerebro intercambiable — exactamente el modelo secretaria (Gemini) / Alvin (Gemini + control local). Es la referencia más cercana a la mascota flotante + Alvin juntos.
2. **Lumen Assistant** — https://github.com/Oneil974/lumen-assistant — Asistente de escritorio local-first con «una barra viva»: cápsula flotante con un orbe animado que respira, escucha y reacciona; o tu propio modelo GLB animado cuyos gestos siguen el estado del asistente. Cada tipo de evento tiene su propio sonido y su señal en el orbe. Y compañera móvil (PWA) con código TOTP por perfil. **Qué robar:** el orbe que cambia con el estado (la secretaria ya tiene el anillo que escucha; falta el «respira en reposo / piensa / habla» diferenciado) y que cada evento tenga su sonidito propio (la misma idea que la §5, llevada a toda la app).
3. **BuddyChat** — https://norvixadam.itch.io/buddychat — Burbuja de chat flotante en Android, arrastrable, con clave de Gemini, que crea tareas, recordatorios, eventos de calendario y notas hablando; entrada por voz. **Qué robar:** es la prueba de que la mascota flotante + Gemini en Android ya funciona como producto; y su lista de acciones por voz (tareas, recordatorios, calendario, notas) es el espejo exacto del alcance de la secretaria — valida no añadir más hasta clavar eso.
4. **Hitomi, la eriza flotante** — https://www.appbrain.com/app/hitomi-floating-ai-assistant/ai.agent1c.hitomi — Un erizo diminuto que flota sobre la pantalla, se arrastra, chatea en una burbujita compacta, tiene mini-navegador propio y comandos por Termux. 2,88 MB. **Qué robar:** que una mascota pequeña y tonta (un erizo) puede llevar todo el producto; y la mini-ventana dentro de la burbuja — para la secretaria, la burbuja del saludo podría abrir una mini-ventana (nota rápida, temporizador) sin entrar en la app entera.
5. **Eve (Yaven)** — https://yaven.me/eve — Asistente de voz en tiempo real (dúplex, se le puede interrumpir, turnos semánticos), y dos ideas que son nuestras: (a) «Use the app» encoge la conversación a una Eve flotante y arrastrable que sigue escuchando mientras te mueves por la app; (b) **la app cerrada suena como una llamada real** — con tono, «Hablar / Luego / Ahora no», horas de silencio y máximo 3 llamadas al día. **Qué robar:** la «llamada programada» de Juanfran existe en el mundo real con esa forma (no como llamada telefónica, sino como aviso que suena como una llamada). Y la Eve flotante dentro de la app es el puente entre nuestra ventana flotante del saludo y la mascota flotante de verdad.

## 7. Pendiente de verificación en vivo (mañana, regla del examen, ~390 px)

- Arranque: 4 pasos, barra al 100 %, EMPEZAR, etiqueta «Versión 5.2».
- Saludo en ventana flotante (texto según el build que haya en vivo), botones sin scroll, tocar fuera la cierra.
- «pon la calma al 5» → confirmación con el número real; «cinco de sensualidad, cuatro de juventud y cuatro de calma» → los tres aplicados.
- Ajuste en Live con reconexión (solo él, con micrófono): que confirme directo y que la voz nueva se note tras la reconexión.
- Envío a Muse durante Live: solo texto, sin voz robótica encima.
- **Barra inferior (§3):** ELLA con conversación larga, NOTAS con varias notas, CALENDARIO — bajar al final y comprobar que nada queda tapado.
- Calendario Día/Semana/Mes, Ajustes, copia de seguridad, nada tapado por la barra inferior.
- v5.3-diseño (en su copia o tras fusionar): burbujas, plegables, chips, cajón ☰, calendario.
- Si el WAV neutro ya salió: que el saludo suene con la voz de `saludo-noche-2.wav`.
