# PENDIENTES de la secretaria — barrida completa

**Creado: 2026-12-09 ~05:30, por orden de Juanfran** («revisa la conversación para que no se olvide ningún "para mañana"»).
**Propósito:** una sola lista con todo lo que se ha ido dejando para después, para que nada se pierda. Cuando algo se haga, se marca aquí y se anota la fecha; si algo se descarta, se anota quién lo descartó y por qué.
**Fuentes:** `~/MEMORY.md` (sección secretaria), `secretaria-v5/REVISION-NOCHE-2026-12-09.md`, `secretaria-v5-3-diseno/DISEÑO-v5.3.md`, `secretaria-v5/fuentes/METODOLOGIA.md`, y la conversación del hilo «La secretaria».
**Fuera de este archivo:** Alvin vive en su propio hilo («Alvin en el PC») y no se mezcla aquí, por orden suya 05:21.

Estados: **hecho** / **en curso** / **pendiente** / **bloqueado** (con el motivo).

---

## 1. Diseño de notas por sesiones/etiquetas; que solo guarde como nota lo que él diga

- **Qué es:** hoy se guarda una nota por cada interacción, hasta tonterías, y la pantalla de NOTAS es interminable. Hay que organizar por sesiones/momentos, que ella misma diga de qué va cada conversación y añada etiquetas (personales, registro de sesiones, trabajo, tareas, ideas…), con desplegables/filtros/botones laterales. Y que solo guarde como nota lo que él le diga; el resto queda en el registro.
- **De dónde sale:** ideas suyas 2026-12-08 21:17 (voz suya, apuntadas, no construidas) — en `MEMORY.md`, «V4.3 — IDEAS DE JUANFRAN».
- **Estado: en curso (UI) / pendiente (cerebro).** La UI está en la v5.3-diseño: NOTAS agrupadas por día plegables, 5 chips de filtro (Todas, Hoy, Esta semana, Con foto, Para Muse) y fila de etiquetas lista para `nota.etiquetas`. El etiquetado automático por el cerebro (que ella clasifique) viene después, no está construido.
- **Relacionado:** «el resumen no resume, transcribe»: las conversaciones deberían poder clasificarse por tema («Prueba la voz», «Problemas con las voces») y poder pedirle «revisa la conversación que tuvimos ayer». El registro completo es lo que a Muse le viene mejor para revisar.
- **Dónde vive:** UI en `~/workspace/secretaria-v5-3-diseno/` (`DISEÑO-v5.3.md`); etiquetado futuro en el Worker (`/procesar2`) y su prompt.

## 2. Nombre propio e identidad de la secretaria + memoria creciente

- **Qué es:** no tiene nombre propio y «no se conoce a sí misma»: le preguntó «¿qué voz tienes?» y no supo decir su nombre ni de dónde sale su voz. Falta identidad (nombre + saber quién es y con qué voz habla). Y la pregunta abierta: ¿será una asistente que crece conociéndole o siempre una empleada simple sin memoria salvo lo que lea o le pida?
- **De dónde sale:** ideas suyas 2026-12-08 21:17 — en `MEMORY.md`, «V4.3» (3).
- **Estado: pendiente.** En v5.0 se le dio conocimiento de su voz real (Despina, neuronal, calmada) y responde «¿qué voz estás usando?», pero el nombre propio sigue sin decidir. No inventar uno. La memoria creciente debe hacerse sin gastar tokens de Muse (prioridad fijada por él 2026-12-08 21:24: ella piensa y razona lo máximo; Muse solo entra cuando hace falta).
- **Dónde vive:** hilo «La secretaria» (decisión suya pendiente).

## 3. Voz por trozos / streaming

- **Qué es:** que la voz empiece a hablar en ~1-2 s en vez de esperar a que Gemini genere el audio entero (un saludo corto ha tardado entre 16 y 51 s). Reproducir por trozos en streaming.
- **De dónde sale:** lista pedida por él 2026-12-08 («V4.2 pendiente», punto 1) — en `MEMORY.md`.
- **Estado: pendiente.** No construido. Probar en la versión TEST cuando se levante la pausa.
- **Dónde vive:** TEST `https://secretaria-test.pages.dev` — **en pausa por orden suya desde 2026-12-08 19:04** (primero terminar la v4). No tocarla sin que él levante la pausa.

## 4. Segundo cerebro / respaldo TTS cuando Gemini se satura

- **Qué es:** respaldo cuando Gemini se satura (429/502) para que la voz y el cerebro no caigan a la voz robótica del móvil.
- **De dónde sale:** lista pedida por él 2026-12-08 («V4.2 pendiente», punto 2); investigación 2026-12-08 19:52 — en `MEMORY.md`, «Respaldo TTS ante la saturación».
- **Estado: pendiente / sin cerrar.** Candidato: Workers AI MeloTTS en español (mismo Cloudflare, sin cuenta nueva) — la prueba directa con `cf-api` dio error de autenticación (el token guardado no tiene ese permiso); **pendiente probar desde el Worker con binding `ai` (la vía real)**. Google AI Plus NO sube la cuota de la API (la suscripción es para la app de Gemini; la API va por AI Studio aparte). Groq descartado como principal (gratis pero baja a 100 pet./día el 14 dic 2026; su TTS solo inglés/árabe, no sirve). Alternativas pesadas: Google Cloud TTS WaveNet o Azure TTS (exigen proyecto y facturación). Mitigación actual: reintento (3 intentos) + voces precargadas + saludo pregrabado.
- **Dónde vive:** `~/workspace/secretaria-demo/worker/worker.js` (endpoint `/voz`).

## 5. Compartir notas/tareas con Xavi, Muse y otros usuarios

- **Qué es:** botón o sistema para compartir notas/tareas con Xavi, con Muse y con los otros usuarios registrados (que lo compartido aparezca en la secretaria del otro).
- **De dónde sale:** idea apuntada 2026-12-08 (multiusuario) + lista «V4.2 pendiente», punto 6 — en `MEMORY.md`.
- **Estado: pendiente.** No construido.
- **Relacionado:** el supervisor propuso un botón «Esto para Xavi» (auditoría 2026-12-04, `secretaria-v3/AUDITORIA-SUPERVISOR.md`).
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 6. Activar a su compañero, madre o hermano

- **Qué es:** dar acceso a otras personas (su compañero, su madre, su hermano; gastan poco), uno a uno, con el código de dispositivo de cada uno.
- **De dónde sale:** decisión de acceso 2026-12-08 — en `MEMORY.md` (multiusuario; consejo de Muse: 3-5 usuarios como mucho, no 10, porque diez hablando todo el día podrían agotar la cuota gratuita).
- **Estado: pendiente, solo si él lo decide.** Nadie activado salvo su móvil y el navegador cloud.
- **Dónde vive:** secreto `DEVICE_IDS` del Worker; cada código se ve en Ajustes → «Este dispositivo».

## 7. Exportar eventos a Google Calendar con alarma (.ics)

- **Qué es:** exportar los eventos del calendario a Google Calendar con alarma, mediante `.ics`.
- **De dónde sale:** recomendación del supervisor (auditoría 2026-12-04) + lista «V4.2 pendiente», punto 7 — en `MEMORY.md`.
- **Estado: pendiente.** Hablado y recomendado, no implementado.
- **Dónde vive:** sin archivo; idea en `secretaria-v3/AUDITORIA-SUPERVISOR.md`.

## 8. Alarmas y temporizadores reales del teléfono

- **Qué es:** que la secretaria ponga alarmas y temporizadores reales en el teléfono (p. ej., avisar de un evento).
- **De dónde sale:** decisiones para la v4, 2026-12-08 — en `MEMORY.md` (la vía prevista era eventos de Google Calendar con alarma, cuenta jf.musia).
- **Estado: pendiente.** No implementado; depende en parte del punto 7.
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 9. Copia automática en Drive

- **Qué es:** que la copia de seguridad llegue sola a Google Drive, sin que él tenga que exportar el JSON a mano y guardarlo.
- **De dónde sale:** lista «V4.2 pendiente», punto 9; lo notó él mismo 2026-12-09 04:40 («la conexión con Drive no está hecha») y lo confirmó 05:21 («se te ha olvidado eso y mucho más»).
- **Estado: pendiente, con vía recomendada escrita.** Hoy solo existe exportar/importar JSON manual (`exportarCopia()` → `secretaria-copia-YYYY-MM-DD.json`). **Vía recomendada (revisión nocturna §4):** la app manda la copia al buzón con un tipo nuevo `'copia'` (una palabra en la whitelist del Worker) y Muse la sube a Drive con el conector (verificado conectado) en una pasada programada. Sin OAuth en la app, sin caducidad de 7 días, sin secretos nuevos. Límites: llega con el retraso de la pasada; tope de 50 entradas del buzón; la cuenta de Drive conectada hoy es la de pruebas (al pasar a oficial, apuntar a la cuenta buena). Descartadas: Drive API directa desde el Worker (refresh token caduca a 7 días) y Apps Script (segunda base de código).
- **Dónde vive:** propuesta en `~/workspace/secretaria-v5/REVISION-NOCHE-2026-12-09.md` (§4); buzón KV `secretaria-buzon`; conector de Google Drive.

## 10. PDF adjuntos a eventos

- **Qué es:** adjuntar documentos PDF a eventos (p. ej., del abogado o de una multa), además de las fotos que ya se pueden adjuntar.
- **De dónde sale:** lista «V4.2 pendiente», punto 8 — en `MEMORY.md`.
- **Estado: pendiente.** Solo fotos por ahora; PDF sería una fase posterior, probablemente vía Drive.
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 11. Mascota flotante

- **Qué es:** un muñequito siempre presente, que se toca para hablar, se arrastra arriba/abajo si molesta, se mueve y está atento. Estilo por decidir (manga, chibi gracioso, minion…).
- **De dónde sale:** idea suya (fase 2 desde la v4); precisada 2026-12-09 03:17 y 04:40 — en `MEMORY.md`.
- **Estado: en curso (prototipo 2D hecho) / pendiente (3D real).** Prototipo terminado 2026-12-09 04:43 y verificado (JS OK, viewport móvil, sin llamadas externas ni a `/voz`): demo en `fuentes/mascota-demo/index.html` + `mascota-rasta-chibi.png` (Rasta chibi 1600×1600); flota, se arrastra con el dedo, al tocarla salta y saluda con bocadillo (4 frases rotando), salta sola cada 6-10 s, punto verde «Atenta». Pendiente verificación táctil en vivo por la mañana. El modelo 3D de verdad (riggeado, GLB, animaciones, boca que se mueve con la voz) es trabajo de Xavi, su compañero diseñador — la demo es 2D con animaciones CSS, no un modelo 3D. Una web sola no puede flotar sobre otras apps de Android; la mascota flotante de verdad necesitaría un envoltorio nativo pequeño (fase 2).
- **Dónde vive:** prototipo en `~/workspace/secretaria-v5/fuentes/mascota-demo/`; 3D pendiente del dossier para Xavi (punto 19).

## 12. Avisos hablados al acercarse un evento

- **Qué es:** que la secretaria avise por voz cuando se acerca un evento, con la página abierta.
- **De dónde sale:** lista «V4.2 pendiente», punto 4 — en `MEMORY.md`.
- **Estado: pendiente.** Propuesta, no construida.
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 13. Acceso directo en el móvil que abra Dictar

- **Qué es:** un acceso directo en el móvil que abra la app directamente en el modo Dictar.
- **De dónde sale:** lista «V4.2 pendiente», punto 5 — en `MEMORY.md`.
- **Estado: pendiente.** Propuesta, no construida. (La PWA instalable con manifiesto e iconos sí existe desde la v4.)
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 14. Llamada programada

- **Qué es:** que la secretaria le «llame» a una hora, p. ej. mañana a las 10 para decirle lo del abogado — él silencia alarmas, pero una llamada sería distinta.
- **De dónde sale:** propuesta suya; lista «V4.2 pendiente», punto 10 — en `MEMORY.md`.
- **Estado: pendiente, sin decisión.** Una página web no puede hacer llamadas telefónicas reales; a 0 € no hay servicio de llamadas para esto. Alternativa propuesta (no acordada ni construida): que Muse le mande una nota de voz a la hora exacta. Pista nueva: la revisión nocturna §6 (Eve/Yaven) muestra que la «llamada programada» existe en el mundo real como aviso que suena como una llamada (tono, «Hablar / Luego / Ahora no», horas de silencio, máximo 3 al día).
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 15. Voz según avatar (Rasta→Despina, Ámbar→Sulafat)

- **Qué es:** si está puesta la Rasta, la voz es Despina; si está Ámbar, la jovial Sulafat.
- **De dónde sale:** idea suya 2026-12-08 22:04 — en el resumen de la conversación.
- **Estado: pendiente.** Él mismo la clasificó como secundaria o terciaria. **No construir sin nueva orden.** Contexto: las voces están congeladas por orden suya 2026-12-08 21:24 (Despina por defecto + ajuste hablando con ella; los selectores se quedan como están).
- **Dónde vive:** sin archivo; hilo «La secretaria».

## 16. Plan de oficialización (cuando diga que le gusta)

- **Qué es:** cuando Juanfran diga que la secretaria «ya le gusta» o pase a oficial, proponer antes el plan: casa definitiva, separación plena de cuentas, claves nuevas/rotadas y endurecimiento.
- **De dónde sale:** resumen de la conversación (pendientes abiertos, punto 16).
- **Estado: pendiente.** No tocar nada de eso sin su OK. En TESTS/prototipos manda rapidez con la cuenta compartida jf.musia; la seguridad estricta y la rotación de claves se aplican al pasar a OFICIAL, avisándole antes.
- **Dónde vive:** sin archivo; cuentas: pepinillo.v3.0@gmail.com (proyectos finales) y jf.musia@gmail.com (pruebas) — no mezclar Drive ni accesos entre ambas.

## 17. Deberes v5.3 suyos (mejoras que tiene pensadas y aún no ha enviado)

- **Qué es:** Juanfran tiene mejoras pensadas para la v5.3 y teme olvidarlas. Se le pidió que las enviara en una nota rápida.
- **De dónde sale:** resumen de la conversación (deberes v5.3 pendientes).
- **Estado: pendiente de él.** Aún no las ha enviado. No construir nada de la v5.3 (salvo el rediseño visual, punto 24, ya encargado) hasta terminar y entregar la v5.2.
- **Dónde vive:** hilo «La secretaria» (cuando las envíe).

## 18. v5.2: las 3 opciones de la mañana (ver primero, decidir después)

- **Qué es:** el código neutro de la v5.2 está completo en local (10 puntos + saludo neutro + frase de estilo limpia; tests 551 PASS, 2 FAIL, ambos por falta de `saludo-neutro.wav`), pero el WAV está bloqueado por la cuota muerta de Gemini (punto 21) y en vivo sigue la v5.2 con franja. Las 3 opciones: (1) esperar a que vuelva la cuota, generar el neutro y desplegar la v5.2 neutra completa (vía ordenada); (2) apaño: desplegar franja + los WAV de disco para tener el saludo pregrabado hoy; (3) desplegar el neutro ya y aceptar saludo robótico hasta que vuelva la cuota.
- **De dónde sale:** informe final del constructor v5.2, 2026-12-09 04:04, verificado por Muse con `ls` + `curl` — en `MEMORY.md`, «V5.2 INFORME FINAL».
- **Estado: en espera de la mañana. Por la mañana NO quiere decidir, quiere VER** (orden suya 2026-12-09 04:40 y 05:21): que vea primero la v5.2 en vivo tal como está, y las 3 opciones después.
- **Matices que cambian la opción 2:** el build con franja desplegado **no tiene copia en disco** (solo vive en Pages; `backup-pre-v5.2/` es la v5.1), así que el apaño exige reconstruirlo; y `saludo-manana-2.wav` no existe (punto 21), así que los días con índice 2 caerían a `/voz`.
- **Dónde vive:** código neutro en `~/workspace/secretaria-v5/` (local, sin desplegar); en vivo `https://secretaria-v5.pages.dev` (v5.2 con franja).

## 19. Dossier para Xavi (y para buscar financiación)

- **Qué es:** un documento de presentación del proyecto para su compañero Xavi, diseñador gráfico 3D, con qué es la secretaria, qué hace, adónde va y capturas, para que dé ideas y modele el avatar (y la mascota). También servirá para buscar financiación.
- **De dónde sale:** pedido suyo 2026-12-09 03:17; precisado 05:21 (para Xavi Y para buscar financiación; formato en consideración: **presentación animada que hable y suene**, no un documento plano; lo deja en manos de Muse).
- **Estado: pendiente, formato por decidir.** No construir aún. Capturas listas: 5 PNG en `fuentes/presentacion-xavi/` (arranque, ella, notas, calendario, ajustes; 850×1100, verificadas visualmente arranque y ella). La mascota prototipo (punto 11) le ayudará a explicárselo a Xavi: probando se inspira mucho más.
- **Dónde vive:** capturas en `~/workspace/secretaria-v5/fuentes/presentacion-xavi/`; dossier por construir.

## 20. Verificación en vivo pendiente (regla del examen, ~390 px)

- **Qué es:** verificar en navegador real, a tamaño de móvil, antes de entregar: v5.2 (arranque, saludo en ventana flotante, botones sin scroll, tocar fuera la cierra, «pon la calma al 5» con el número real, ajuste en Live con reconexión, envío a Muse sin voz encima de Live, calendario, ajustes, copia de seguridad, nada tapado por la barra inferior) y v5.3-diseño (burbujas, plegables, chips, cajón ☰, calendario) y la mascota táctil (arrastre, toque, bocadillo).
- **De dónde sale:** regla del examen fijada por él 2026-12-08 («cuando entregas un examen, ya está entregado»); checklists en `REVISION-NOCHE-2026-12-09.md` §7 y `DISEÑO-v5.3.md`.
- **Estado: pendiente (mañana por la mañana).** Dos notas:
  - **Barra inferior:** Juanfran insiste (05:21) en que **ya estaba arreglada y funcionaba sin problemas en v5.1 en su móvil**; no entiende la duda, que vino solo de la captura del navegador cloud. La revisión nocturna §3 lo confirma en código: `.vista` tiene `padding-bottom: calc(96px + safe-area)` frente a una barra de ~69 px, igual desde la v3; lo de `ella.png` es casi seguro artefacto de la captura PDF. **Cerrar con la comprobación en vivo a 390 px** (ELLA con conversación larga, NOTAS con varias notas, CALENDARIO: bajar al final y comprobar que nada queda tapado). Si ahí se viera tapada, el arreglo es de una línea: subir el hueco de 96 px a ~110 px.
  - **Reconexión Live:** el código tiene todas las guardas, pero nadie la ha visto funcionar (sin micrófono en cloud); solo la puede probar él en su móvil. Debe decirse así, no darse por hecha.
- **Dónde vive:** checklists en `~/workspace/secretaria-v5/REVISION-NOCHE-2026-12-09.md` (§7) y `~/workspace/secretaria-v5-3-diseno/DISEÑO-v5.3.md`.

## 21. WAVs: saludo neutro bloqueado; saludo-manana-2.wav no existe

- **Qué es:** (a) `saludo-neutro.wav` no existe: es el único motivo de los 2 FAIL de tests (v5.0 F1, v5.2 X8). (b) `saludo-manana-2.wav` tampoco existe: en disco hay 8 de 9 WAV por franja.
- **De dónde sale:** informe final v5.2 (04:04) + revisión nocturna R1/R2; verificado por Muse con `ls` + `find` + `curl`.
- **Estado: bloqueado (a) / pendiente (b).** (a) La cuota de Gemini lleva ~2,5 h devolviendo 429 (últimos intentos 03:02–03:04 UTC, 4/4 con `estado_gemini: 429` tras 90 min sin pedir nada); sin hora de recuperación conocida; no hay más reintentos programados — seguir martilleando solo alargaría el 429. (b) Corrección al informe del constructor, que afirmó que «los 9 WAV existen»: falso, verificado dos veces. Con el saludo neutro es irrelevante; sin él, hay que generar también ese WAV cuando vuelva la cuota (afecta a la opción 2 del punto 18: los días con índice 2 caerían a `/voz`). En vivo: `saludo-noche-0.wav` sirve 200 `audio/wav` (el saludo nocturno pregrabado funciona); `saludo-manana-0.wav` da 200 `text/html` (no está desplegado) → esta mañana el saludo cae a `/voz` (429) → voz del móvil.
- **Dónde vive:** `~/workspace/secretaria-v5/site/saludos/` (8 ficheros); la voz de referencia y su receta completa en `~/workspace/secretaria-v5/fuentes/voz-referencia/` (`RECETA.md`).

## 22. Vigilante del registro (reorganizado)

- **Qué es:** revisar el buzón de la secretaria (registro, conversaciones, resúmenes) y avisar solo cuando haya algo nuevo y relevante.
- **De dónde sale:** idea suya 2026-12-08 21:02 (el registro/log); cron creado 2026-12-09 00:56; **reorganizado por orden suya 2026-12-09** — en `MEMORY.md`, «Vigilante del buzón de la secretaria (reorganizado)».
- **Estado: en curso (reorganizado).** Régimen actual (sustituye al anterior de «cada 2 h solo si hay algo nuevo»): **informe cada mañana ~08:00 SIEMPRE, aunque no haya fallos** (qué hizo ayer, qué funcionó, qué falló y por qué, más ideas de Muse); **pausa nocturna sin leer ni escribir**, adaptada a su ritmo real (suele trabajar hasta las 02:00–03:00; quiere pasar a horario diurno); de día solo escribe si hay algo que merezca la pena; en vivo, la revisión va dentro de la conversación.
- **Dónde vive:** script `~/workspace/secretaria-v5/registro-watch/revisar-buzon.py` + estado `buzon-visto.json`; hilo «La secretaria».

## 23. Pantalla de carga: varias barras + sonidito

- **Qué es:** en vez de una sola barra de carga, varias barras con pasos («cargando memoria», «cargando asistente», «cargando usuario»…) y un sonidito sutil (una melodía/destello, no 8 bits). Algo chulo para enseñar.
- **De dónde sale:** idea suya 2026-12-09 04:40 — en `MEMORY.md`, «Noche 04:40».
- **Estado: pendiente, con propuesta escrita.** Hoy hay una sola barra (`#barraArranqueProgreso`) y el paso rota por `PASOS_ARRANQUE = ["Cargando memoria…", "Coordinando tareas…", "Conectando cerebro…", "Lista"]`. Propuesta (revisión nocturna §5): tres mini-barras ligadas a los pasos reales que ya se calculan + campanilleo sintetizado con WebAudio al pulsar EMPEZAR (el audio no puede sonar antes del primer gesto; sin ficheros, 0 €; respeta el modo silencio). ~40 líneas, sin tocar cerebro ni voz.
- **Dónde vive:** propuesta en `~/workspace/secretaria-v5/REVISION-NOCHE-2026-12-09.md` (§5); pantalla de arranque en `~/workspace/secretaria-v5/index.html`.

## 24. Fusión v5.3-diseño sobre v5.2 (tras entregar la 5.2)

- **Qué es:** aplicar el rediseño visual de la v5.3 (copia en `secretaria-v5-3-diseno/`, base v5.1) sobre el código de la v5.2, para que diseño y voz queden en una sola versión.
- **De dónde sale:** encargo de diseño 2026-12-09 02:55; notas de fusión en `DISEÑO-v5.3.md`; revisión nocturna §1.
- **Estado: pendiente (después de entregar la 5.2).** Riesgo de fusión bajo: la v5.2 no reescribió `pintarNotas` ni `lineaConversacion` (la v5.3 sí, de forma aditiva); la fusión es aplicar el diseño sobre el código v5.2, re-ejecutar las 9 suites y subir la etiqueta visible (quedó en 5.1 a propósito). El saludo no se tocó en la v5.3 (es de la v5.2).
- **Dónde vive:** `~/workspace/secretaria-v5-3-diseno/` → `~/workspace/secretaria-v5/`.

---

## Extras encontrados fuera de la lista semilla

## 25. Typo «Diciembre De» en el calendario

- **Qué es:** en la captura del calendario se lee «Diciembre De 2026», con la D de «De» en mayúscula.
- **De dónde sale:** informe del navegador cloud, capturas 2026-12-09 03:19–03:21.
- **Estado: pendiente (mini-arreglo).** Una línea, al pasar.
- **Dónde vive:** `~/workspace/secretaria-v5/index.html` (calendario).

## 26. El velo del saludo tapa el botón Conversar mientras está abierto

- **Qué es:** la ventana flotante del saludo es modal: mientras está abierta, tapa el centro (incluido el botón Conversar) hasta tocar fuera o elegir.
- **De dónde sale:** revisión nocturna R8 (menor).
- **Estado: pendiente (menor).** Por diseño y aceptable; si molesta, que el velo no cubra la zona del botón. No prioritario.
- **Dónde vive:** `~/workspace/secretaria-v5/index.html` (`#veloSaludo`).

## 27. El bocadillo de la mascota se recorta si se arrastra al borde superior

- **Qué es:** en el prototipo de mascota, si se arrastra hasta el borde superior, el bocadillo puede quedar recortado por arriba (no se recoloca).
- **De dónde sale:** informe del prototipo de mascota, 2026-12-09 04:43 (limitación conocida).
- **Estado: pendiente (menor).** Arreglar al integrar la mascota de verdad.
- **Dónde vive:** `~/workspace/secretaria-v5/fuentes/mascota-demo/index.html`.

## 28. Aviso cuando Live conecta sin herramientas

- **Qué es:** avisar en pantalla cuando la conversación Live conecta sin herramientas (sin funciones ni búsqueda), para que él sepa en qué modo está.
- **De dónde sale:** ideas del supervisor, auditoría 2026-12-04 (bonus) — en el resumen de la conversación.
- **Estado: pendiente.** No construido.
- **Dónde vive:** sin archivo; idea en `secretaria-v3/AUDITORIA-SUPERVISOR.md`.

## 29. Cinco ideas robadas de proyectos similares (para valorar, no construir)

- **Qué es:** YUI (personaje VRM con iniciativa contenida, cerebro intercambiable — la referencia más cercana a mascota + Alvin juntos), Lumen (orbe que respira según el estado + un sonido por evento), BuddyChat (burbuja flotante + Gemini en Android, mismo alcance que la secretaria), Hitomi (erizo flotante + mini-ventana en la burbuja), Eve/Yaven (Eve flotante arrastrable + la «llamada programada» existe como aviso que suena como llamada real).
- **De dónde sale:** revisión nocturna §6, con fuentes (GitHub/itch.io/appbrain/yaven.me).
- **Estado: pendiente (valorar).** Ideas para inspirarse; nada de esto está encargado ni construido.
- **Dónde vive:** `~/workspace/secretaria-v5/REVISION-NOCHE-2026-12-09.md` (§6).

## 30. El verde de la pestaña activa podría estar más arriba

- **Qué es:** idea suya de comodidad: el indicador verde de la pestaña activa de la barra inferior podría estar más arriba (que igual es más cómodo).
- **De dónde sale:** mensaje suyo 2026-12-09 05:21 — recogido en `MEMORY.md`.
- **Estado: pendiente (menor, idea de comodidad).** Valorar con la verificación en vivo de la barra (punto 20).
- **Dónde vive:** sin archivo; hilo «La secretaria».

---

## Para mañana por la mañana (enseñar, no decidir)

Juanfran lo dejó claro: **por la mañana quiere VER, no decidir**. Orden de la mañana:

1. **La v5.2 en vivo tal como está** (con franja + ventana flotante): arranque, saludo, botones, tocar fuera, «pon la calma al 5», envío a Muse, calendario, ajustes, copia. Con la evidencia de la verificación a 390 px, incluida la barra inferior (punto 20) para cerrar ese caso.
2. **El diseño v5.3** en su copia (burbujas, plegables, chips, cajón de sesiones, calendario) — enseñar, no fusionar aún.
3. **La mascota prototipo** (`fuentes/mascota-demo/`): que la toque, la arrastre y le dé ideas para Xavi.
4. **El dossier para Xavi**: proponer el formato (presentación animada que hable y suene) y enseñar las 5 capturas.
5. **Las 3 opciones de la v5.2 DESPUÉS de que vea** (punto 18), no antes.
6. **Corrección honesta que hay que decirle:** los «cinco audios» eran 4 de 5 — `saludo-manana-2.wav` nunca se generó (punto 21).
7. **Estado de la cuota:** si se recuperó, generar `saludo-neutro.wav` con la receta limpia y desplegar la v5.2 neutra completa (opción 1).
8. **Recordarle los deberes v5.3** (punto 17): que los envíe en una nota rápida antes de que se le olviden.
9. **El informe de revisión nocturna** (qué está sólido, la vía de Drive, la pantalla de carga, las 5 ideas) para que lo tenga a mano.
