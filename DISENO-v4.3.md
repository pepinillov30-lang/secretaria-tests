# Diseño v4.3 — Secretaria (Juanfran)

**Estado:** diseño pensado a partir de las ideas de Juanfran por voz el 2026-12-08 ~21:17 CET.
**NO construido.** Solo diseño, para que él lo revise antes de picar nada.
**Dependencia:** la v4.2 (registro + ajuste de voz en directo + envío por voz) sigue en corrección;
nada de la v4.3 se construye hasta que la v4.2 esté cerrada y probada por él en su móvil.
**Dónde construir:** en la versión TEST primero (cambios serios van a test, regla suya);
la v4 no se toca.

## La idea en una frase (suya)

«Ella recoge, Muse piensa.» La secretaria guarda el registro completo y literal;
el discernir y resumir es trabajo de Muse, que revisa el registro.

## 1. Notas: de lista interminable a sesiones con etiquetas

**Problema (palabras suyas):** guarda una nota por cada interacción, hasta tonterías,
y la pantalla es interminable; hay que bajar y bajar.

**Diseño:**
- **Sesión = un rato de conversación.** Las interacciones se agrupan en sesiones por
  momento/turno (p. ej. mañana/tarde/noche, o por hueco sin hablar). Cada sesión lleva
  un título que ella misma pone según de qué va («Prueba de voz», «Médico», «Ideas trabajo»).
- **Etiquetas.** Al crear una sesión o una nota, etiqueta: personales, trabajo, tareas,
  ideas, registro de sesiones… (lista inicial propuesta; él puede cambiarla).
  Filtro por etiqueta: botones laterales o desplegable, no lista única infinita.
- **Regla de oro: solo es nota lo que él le diga.** «Apunta esto» → nota.
  Todo lo demás (charla, pruebas, tonterías) queda solo en el registro, no en notas.
- El registro completo sigue existiendo (viene de la v4.2) y es lo que Muse revisa.

**Decisión suya pendiente:** ¿las sesiones se parten por tiempo (p. ej. 1 h sin hablar =
nueva sesión) o solo cuando cambia el tema? Propuesta: por tiempo, simple; el título
lo pone ella por tema.

## 2. Resumen: ella transcribe, Muse resume

**Problema (palabras suyas):** el resumen no resume, transcribe; lo literal lo hace ella,
pero discernir es trabajo de Muse.

**Diseño:**
- El botón «Enviar a Muse» manda el **registro completo** de la sesión (conversación
  entera, literal), no un resumen inventado por ella.
- El resumen que se ve en pantalla queda como «transcripción ordenada», sin pretender
  que sea un resumen.
- Así Muse puede decir «revisa la conversación que tuvimos ayer» sin perder contextos
  ni historias, y clasificar las conversaciones.
- Las conversaciones se pueden clasificar por tema (voz, trabajo, personal…) al enviarlas.

**Decisión suya pendiente:** ninguna de fondo; es aplicar lo que ya dijo («ella recoge,
yo pienso»). Solo confirmar que el envío a Muse lleva el registro entero por defecto.

## 3. Identidad: que se conozca a sí misma

**Problema (palabras suyas):** le preguntó «¿qué voz tienes?» y no supo decir su nombre
ni de dónde sale su voz. Pregunta suya: ¿será una asistente que crece conociéndole o
siempre una empleada simple sin memoria salvo lo que lea o le pida?

**Diseño:**
- Respuesta fija que ella sabe decir, sin inventar: quién es, cómo se llama (cuando él
  le ponga nombre), y con qué voz habla: **Despina, voz neuronal de Gemini, calmada**
  (con el ajuste de estilo que se acuerde en la v4.2).
- Ejemplo de respuesta: «Soy tu secretaria. Hablo con la voz Despina, una voz neuronal
  calmada, y te ayudo con notas, calendario y recordatorios.»
- **Memoria que crece:** ella no memoriza sola; su memoria es el registro + las notas
  que él le manda guardar + lo que Muse le pasa. Cada vez que Muse revisa el registro,
  puede devolverle contexto («ayer hablasteis de…») para que la siguiente conversación
  parta de ahí. No es memoria mágica: es el bucle registro → Muse → secretaria.
- Eso responde a su pregunta: crece conociéndole **a través de Muse y del registro**,
  no sola.

**Decisión suya pendiente:** ¿le ponemos nombre propio o sigue siendo «tu secretaria»?
Si quiere nombre, lo elige él; no se inventa uno.

## 4. Saludo: ventana flotante, sin bajar la pantalla

**Problema (palabras suyas):** el saludo pregunta (urgente / pendiente / tomar nota) pero
para pulsar hay que bajar la pantalla.

**Diseño:**
- Al saludar, aparece una **ventana flotante traslúcida** encima de la pantalla con los
  botones (urgente / pendiente / tomar nota). Tocar fuera la cierra y se pone a conversar.
- **Saludo pregrabado/cacheado:** el saludo de voz se graba una vez (con Despina) y se
  guarda en local, para que arranque al instante sin esperar a Gemini ni gastar cuota.
  Solo se vuelve a generar si cambia la hora del día (mañana/tarde/noche) o el estilo.

**Decisión suya pendiente:** ninguna; es tal cual lo propuso él.

## Qué NO entra en la v4.3

- No se borra ninguna nota antigua al organizar: primero se agrupan, luego él decide
  si se archiva algo.
- No se construye nada en la v4 directamente; todo va a TEST primero.
- No se cambia la voz acordada (Despina calmada, con el ajuste en directo de la v4.2).

## Para construirla (cuando él diga)

1. Él confirma: nombre (o «tu secretaria»), lista de etiquetas y corte de sesión por tiempo.
2. Construir en TEST con backup, verificar en navegador real a 390 px (barra inferior,
   ventana flotante, filtros).
3. Él la prueba en su móvil; si pasa, pasa a v4.

## Fuentes

- Ideas por voz de Juanfran, 2026-12-08 21:17 CET (chat «Secretaria — demo 0.5»):
  sesiones/etiquetas, solo guardar como nota lo que él diga, resumen que transcribe,
  identidad, saludo flotante + pregrabado.
- Voz acordada: Despina calmada (confirmada 2026-12-08 ~19:52); ajuste en directo en v4.2.
- Regla: cambios serios primero en TEST (pausa de TEST hasta cerrar v4.2, decisión suya
  2026-12-08 ~19:04).
