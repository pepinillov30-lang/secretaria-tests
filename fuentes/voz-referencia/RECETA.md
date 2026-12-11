# Voz de referencia — la voz de la secretaria

**Guardado: 2026-12-09 ~03:00, por orden de Juanfran ("guárdala en la caja fuerte").**
**Veredicto suyo (2026-12-09 02:44, tras escuchar el fichero): "esa es la voz que quiero para todo" — perfecta, lo más parecido a la voz de Muse (Vanessa), le motiva, le calma, le relaja. "A esa chica quiero contratar yo".**

Esta receta es COMPLETA: cualquier agente (Muse, Hermes, otro) que la siga al pie de la letra debe generar esta misma voz. Si el resultado no suena como el fichero de referencia, la receta no se ha seguido (o Google está saturado: ver §5).

## 1. El fichero de referencia (la verdad auditiva)

- `voz-referencia-despina-calmada.wav` — copia exacta de `saludo-noche-2.wav` (md5 `527f02f631425dcbeaf4e9e1d29eed26`).
- Generado: 2026-12-08 22:08. Duración 9,49 s, 227.783 muestras.
- Formato: **WAV, PCM 16 bit, mono, 24.000 Hz**.
- También vive en la app como `site/saludos/saludo-noche-2.wav`.
- **Criterio de aceptación:** lo que se genere con esta receta debe sonar, de oído, igual que este fichero: calmada, joven, cálida y cariñosa. Si suena robótica, mayor, fría o distinta, no vale.

## 2. La receta (paso a paso)

### Voz y modelo
- **Voz:** `Despina` (voz prebuilt de Gemini).
- **Modelo TTS:** `gemini-2.5-flash-preview-tts`.
- **Idioma:** `es-ES`.

### El texto que se envía (esto es lo decisivo)
El texto que llega al modelo NO es el texto pelado. Lleva antepuesta una **frase de estilo** que Gemini usa como instrucción de tono y **no la habla** (verificado: la instrucción cambia el tono y no se oye en el audio):

```
Di esto con voz calmada, joven, cálida y cariñosa: <texto>
```

- `<texto>` es el texto a locutar (por ejemplo el saludo).
- Texto del fichero de referencia:
  `Buenas noches, Juanfran. ¿Repasamos lo de mañana antes de descansar? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?`
- La frase de estilo es con **palabras, sin números**. Una frase con números ("con calmada nivel 2 de 5, joven nivel 2 de 5 y sensual nivel 5 de 5") es sospechosa de diluir el efecto: los números van solo en confirmaciones, registro y la línea de niveles de la instrucción Live, nunca en la frase de estilo.

### La llamada (vía Worker de la secretaria)
```
POST https://secretaria-api.pepinillo-v3-0.workers.dev/voz
Content-Type: application/json
X-Device-Id: <código del dispositivo activado>

{"texto": "Di esto con voz calmada, joven, cálida y cariñosa: <texto>", "voz": "Despina"}
```
- Respuesta 200: `audio/wav` con el audio (PCM 16 bit mono 24.000 Hz).
- La página de la secretaria hace exactamente esto en `reproducirTrozoGemini` (la frase de estilo se antepone en la página, no en el Worker).

### La llamada directa a Gemini (si se tiene clave propia)
```
POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent
Content-Type: application/json
x-goog-api-key: <clave>

{"contents": [{"parts": [{"text": "Di esto con voz calmada, joven, cálida y cariñosa: <texto>"}]}],
 "generationConfig": {"responseModalities": ["AUDIO"],
  "speechConfig": {"languageCode": "es-ES",
   "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Despina"}}}}}
```
- La respuesta trae el audio en base64 en `candidates[0].content.parts[].inlineData.data` (PCM crudo, sin cabecera WAV: hay que envolverlo en WAV 24.000 Hz mono 16 bit, como hace `pcmAWav` en el Worker).

## 3. Límites (aceptables, no negociables sin avisar)

- **Texto máximo: 800 caracteres por llamada.** El Worker recorta a 800 (`MAX_TEXTO_VOZ`). Para textos largos, partir en trozos y unir los audios.
- **No hay streaming:** Gemini genera el audio entero antes de enviarlo. Un saludo corto ha tardado entre 16 y 51 segundos según la muestra. Cambiar el hosting no lo arregla.
- **La clave Gemini vive solo como secreto del Worker.** Nunca en la página, nunca en el chat, nunca en esta receta.
- **Cada dispositivo tiene su propio código** (`X-Device-Id`). Un dispositivo nuevo se activa desde Ajustes de la app y Juanfran decide si se añade a `DEVICE_IDS`. Esta receta no contiene ningún código.
- **Vanessa (la voz de Muse) no es una voz Gemini.** Es otro sistema y no puede meterse en la secretaria. La referencia aquí es Despina con esta frase de estilo.

## 4. Qué NO hacer (errores ya cometidos y pagados)

- No usar la voz llana sin la frase de estilo: suena distinta (más mayor, menos cálida).
- No meter números en la frase de estilo.
- No cambiar la voz sin que Juanfran lo pida: Despina es la acordada. Sulafat es la cálida alternativa, no la referencia.
- No "arreglar" un 502 cambiando la receta (ver §5).

## 5. Si falla (saturación de Google)

- El Worker devuelve **502 `error_voz`** ante cualquier fallo de Gemini, incluido el 429 por saturación. Un 502 NO significa que la receta esté mal.
- Reintentar hasta 3 veces con esperas (~6-12 s entre intentos). Si sigue fallando, es saturación: esperar y probar más tarde.
- Las voces precargadas (`site/voces-prueba/*.wav`) y el saludo pregrabado existen precisamente para que la app suene bien aunque `/voz` esté saturado.

## 6. Para el futuro (agente local)

Cuando el agente corra en local (Claudia OS / equipo propio), esta misma receta —voz Despina + frase de estilo limpia + modelo— es la que debe usar su TTS. Si el TTS local no es Gemini, la referencia auditiva sigue siendo este WAV: la voz que suene debe compararse de oído con él.
