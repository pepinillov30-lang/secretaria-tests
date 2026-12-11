# Volver atrás de la v4.2.1 (ronda de corrección sobre la v4.2)

La v4.2.1 tocó la página (`secretaria-v4/index.html`) y UNA línea del
Worker compartido (`secretaria-demo/worker/worker.js`): la whitelist
de tipos de `/buzon`, que ahora acepta `'registro'`.

Antes de tocar nada se hicieron copias de seguridad:

- Página: `~/workspace/secretaria-v4/backup-pre-v4.2.1/` (copia completa
  de la v4.2 tal como estaba desplegada: `index.html`, `site/`,
  `manifest.json`, iconos y `tests/`, verificada idéntica con `diff`
  y `diff -r`).
- Worker: `~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.2.1`
  (verificado idéntico con `diff`).

## Restaurar solo la página (volver a la v4.2)

```bash
cp ~/workspace/secretaria-v4/backup-pre-v4.2.1/index.html ~/workspace/secretaria-v4/index.html
cp ~/workspace/secretaria-v4/backup-pre-v4.2.1/index.html ~/workspace/secretaria-v4/site/index.html
cd ~/workspace/secretaria-v4/site
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy . --project-name=secretaria-v4 --branch=main
```

## Restaurar el Worker (volver a la whitelist sin 'registro')

```bash
cp ~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.2.1 ~/workspace/secretaria-demo/worker/worker.js
cd ~/workspace/secretaria-demo/worker
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler deploy
```

Después comprobar:

- `https://secretaria-v4.pages.dev/` carga y saluda (navegador real).
- `curl https://secretaria-api.pepinillo-v3-0.workers.dev/salud` responde
  `{"ok":true,...}`.

## Qué cambió la v4.2.1 (para saber qué se pierde al volver atrás)

1. Worker: `/buzon` acepta el tipo `'registro'` (además de
   `'resumen'`, `'conversacion'` y `'nota'`). Sin esto, el botón
   «Enviar registro a Muse» de la v4.2 devolvía 400 y no llegaba nada.
2. Página — fallo 2: `marcarVozElegidaEnLista()` iteraba
   `lista.children` con `.forEach`, que una HTMLCollection NO tiene:
   en el navegador real lanzaba TypeError dentro de
   `aplicarAjusteVoz`, la marca «· elegida» no se movía y la
   confirmación se perdía. Ahora es un bucle clásico y la llamada va
   con try/catch, para que el pintado nunca rompa el ajuste.
3. Página — confirmación visible: el ajuste de voz en turnos ahora
   pinta también las líneas «Tú» / «Ella» en la conversación (antes
   solo quedaba en el panel de respuesta; `registrarTurno` no pinta).
4. Página — envío a Muse por voz: `detectarEnvioAMuse()` (solo si
   TODA la frase es el envío: «envíale esto a Muse», «mándale esto
   a Muse», «envía esto a Muse», «envíale esta conversación a Muse»,
   «mándaselo a Muse», «envíale el resumen a Muse», con/sin «por
   favor» y puntuación) y `ejecutarEnvioAMuse()`, enganchado en
   `procesarTexto()` antes del cerebro y en el turno «yo» de Live.
   Manda la conversación si la hay, si no el resumen generado; si no
   hay nada, lo dice. Confirma HABLANDO («De acuerdo, ya se lo he
   enviado a Muse.») y, si el buzón falla, habla el fallo («No he
   podido enviárselo, inténtalo con el botón.»). No crea nota ni va
   al cerebro. Queda en el registro de auditoría (`envio_voz`).
5. Página — `enviarABuzon()` ahora devuelve una promesa con true/false
   según el envío llegue o no (los avisos visibles son los mismos;
   quien llama sin usar el valor no nota nada).

Al volver atrás se pierden esas cinco cosas; las notas, eventos, copia
de seguridad, registro de conversación y registro de auditoría
guardados en el móvil NO se tocan (viven en el `localStorage` del
teléfono). Las entradas `'registro'` que ya estén en el buzón se
quedan ahí (son solo lectura para Muse). Si se restaura SOLO la página
y no el Worker, el botón de registro vuelve a funcionar (la whitelist
con 'registro' es compatible hacia atrás: la v4.2 no mandaba otros
tipos nuevos).
