# Volver atrás de la v4.2

La v4.2 tocó SOLO la página (`secretaria-v4/index.html`). El Worker
compartido (`secretaria-demo/worker/worker.js`) NO se tocó, y su
configuración (`wrangler.toml`) tampoco: el registro usa el buzón
existente (`POST /buzon`, tipo `'registro'`), sin endpoint nuevo.

Antes de tocar nada se hicieron copias de seguridad:

- Página: `~/workspace/secretaria-v4/backup-pre-v4.2/` (copia completa de
  la v4.1 tal como estaba, verificada idéntica con `diff -r`).
- Worker: `~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.2`
  (verificado idéntico con `diff`; por precaución, aunque no se tocó).

## Restaurar solo la página

```bash
cp ~/workspace/secretaria-v4/backup-pre-v4.2/index.html ~/workspace/secretaria-v4/index.html
cp ~/workspace/secretaria-v4/backup-pre-v4.2/index.html ~/workspace/secretaria-v4/site/index.html
cd ~/workspace/secretaria-v4/site
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy . --project-name=secretaria-v4 --branch=main
```

El Worker no necesita restauración (no cambió). Si aun así se quiere
volver al Worker previo a la v4.2 (idéntico al actual), basta:

```bash
cp ~/workspace/secretaria-demo/worker/worker.js.bak-pre-v4.2 ~/workspace/secretaria-demo/worker/worker.js
cd ~/workspace/secretaria-demo/worker
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler deploy
```

Después comprobar:

- `https://secretaria-v4.pages.dev/` carga y saluda (navegador real).
- `curl https://secretaria-api.pepinillo-v3-0.workers.dev/salud` responde
  `{"ok":true,...}`.

## Qué cambió la v4.2 (para saber qué se pierde al volver atrás)

1. Registro de auditoría: `registrarEvento()` en localStorage
   (`secretaria_registro_v1`, tope 200 entradas) con arranque, EMPEZAR,
   saludo (y por qué camino sonó), modos, intentos Live (con vozLive y
   vozElegida), llamadas a /voz, pruebas de voz, dictados, notas,
   eventos y envíos a Muse. Se manda a Muse por el buzón existente
   (tipo `'registro'`): al arrancar si ha pasado más de 1 hora, adjunto
   a cada «Enviar a Muse» manual, y con el botón «Enviar registro a
   Muse» de Ajustes.
2. Ajuste de voz en directo: `estiloVoz` en localStorage
   (`secretaria_estilo_voz_v1`, inicial «voz calmada, joven, cálida y
   cariñosa»), `detectarAjusteVoz()` en turnos y en turnos Live,
   `hablar()` antepone «Di esto con <estilo>: » al texto de /voz e
   `instruccionLive()` añade «Habla con <estilo>.»; nombrar una voz
   cambia vozElegida Y vozLive a la vez, y la confirmación se habla con
   el nuevo estilo/voz.

Al volver atrás se pierden esas dos cosas; las notas, eventos, copia de
seguridad, registro de conversación y registro de auditoría guardados
en el móvil NO se tocan (viven en el `localStorage` del teléfono y la
v4.1 simplemente los ignora). Las entradas `'registro'` que ya estén en
el buzón se quedan ahí (son solo lectura para Muse).
