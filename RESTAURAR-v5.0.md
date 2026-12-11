# Restaurar la v5.0 (volver a la v4.2.1)

La v5.0 es un clon de la v4.2.1 con estos cambios: saludo pregrabado
(9 WAV en `site/saludos/`), interceptores de voz y envío con las
palabras de Juanfran, pregunta por la voz propia, instrucción Live con
su nombre real y voz por defecto Despina (calmada). La v4.2.1 sigue
viva en https://secretaria-v4.pages.dev — no se tocó.

## Vuelta atrás de la página (v5.0 → v4.2.1)

```bash
cp ~/workspace/secretaria-v5/backup-pre-v5.0/index.html ~/workspace/secretaria-v5/index.html
cp ~/workspace/secretaria-v5/backup-pre-v5.0/site/index.html ~/workspace/secretaria-v5/site/index.html
rm -rf ~/workspace/secretaria-v5/site/saludos
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy ~/workspace/secretaria-v5/site --project-name secretaria-v5
```

## Vuelta atrás del Worker (solo si se tocó el CORS)

La v5.0 añadió `https://secretaria-v5.pages.dev` a los orígenes CORS
del Worker. Para quitarlo:

```bash
cp ~/workspace/secretaria-v5/backup-pre-v5.0/worker.js.bak-pre-v5.0 ~/workspace/secretaria-demo/worker/worker.js
cd ~/workspace/secretaria-demo/worker && ~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler deploy
```

## Verificación tras restaurar

- `curl -s https://secretaria-v5.pages.dev/ | grep -o "<title>[^<]*</title>"` debe decir v4.2.1.
- Los tests de `~/workspace/secretaria-v5/tests/` deben pasar contra la
  copia restaurada (los de la v5.0 fallarán en F/G/H/I/J, como es lógico).
