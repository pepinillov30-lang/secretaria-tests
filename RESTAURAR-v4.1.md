# Volver atrás de la v4.1

La v4.1 tocó tres cosas: la página (`secretaria-v4/index.html`), el Worker
compartido (`secretaria-demo/worker/worker.js`) y la configuración del Worker
(`secretaria-demo/worker/wrangler.toml`, solo añade el namespace KV `BUZON`).

Antes de tocar nada se hicieron copias de seguridad:

- Página: `~/workspace/secretaria-v4/backup-pre-v4.1/` (copia completa de la
  v4 tal como estaba, verificada idéntica con `diff -r`).
- Worker: `~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.1`
  (verificado idéntico con `diff`).
- `wrangler.toml` no tiene backup propio: su cambio es solo el bloque
  `[[kv_namespaces]]` del final; para volver atrás basta borrar ese bloque.

Nota: los audios precargados `site/voces-prueba/*.wav` (5 voces) llegaron
DESPUÉS del backup, así que no están dentro de `backup-pre-v4.1/`. Al
restaurar la página no se borran (son ficheros aparte y la v4.0 los ignora);
si se quieren quitar, borrar el directorio `site/voces-prueba/`.

## Restaurar solo la página

```bash
cp ~/workspace/secretaria-v4/backup-pre-v4.1/index.html ~/workspace/secretaria-v4/index.html
cp ~/workspace/secretaria-v4/backup-pre-v4.1/index.html ~/workspace/secretaria-v4/site/index.html
cd ~/workspace/secretaria-v4/site
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy . --project-name=secretaria-v4 --branch=main
```

## Restaurar solo el Worker

```bash
cp ~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.1 ~/workspace/secretaria-demo/worker/worker.js
cd ~/workspace/secretaria-demo/worker
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler deploy
```

Si además se quiere quitar el buzón, borrar el bloque `[[kv_namespaces]]`
del final de `wrangler.toml` y volver a desplegar el Worker. El namespace KV
`secretaria-buzon` en sí puede quedarse (no molesta) o borrarse con:

```bash
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler kv namespace delete --namespace-id=fbeaf75e30ee4ac68a1d4a199e1f87ef
```

## Restaurar todo (página + Worker)

Hacer los dos bloques anteriores, primero la página y luego el Worker.
Después comprobar:

- `https://secretaria-v4.pages.dev/` carga y saluda (navegador real).
- `curl https://secretaria-api.pepinillo-v3-0.workers.dev/salud` responde
  `{"ok":true,...}`.

## Qué cambió la v4.1 (para saber qué se pierde al volver atrás)

1. Voz: reintento de `/voz` ante 429/502/503 (2 reintentos, 6 s), aviso
   «Voz neuronal ocupada, reintentando…», AudioContext en el primer toque,
   y prueba de voz con fichero local `voces-prueba/<voz>.wav` antes de
   pedir a `/voz`.
2. Registro de conversación (localStorage `secretaria_conversacion_v1`,
   tope 100 turnos) con botones para guardar la conversación entera como
   nota, copiarla y compartirla; `/procesar2` recibe `historial` (últimos
   6 turnos) para que el cerebro pueda crear notas de lo hablado.
3. Buzón para Muse: `POST /buzon` y `GET /buzon` en el Worker (KV
   `secretaria-buzon`, tope 50 entradas) y botones «Enviar a Muse» en el
   Resumen y «Enviar conversación a Muse» en la conversación.

Al volver atrás se pierden esas tres cosas; las notas, eventos, copia de
seguridad y el registro de conversación guardado en el móvil NO se tocan
(el registro vive en el `localStorage` del teléfono y la v4.0 simplemente
lo ignora).
