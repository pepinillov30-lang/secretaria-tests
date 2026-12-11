# Restaurar la v5.1 (volver a la v5.0)

La v5.1 es un upgrade en el mismo proyecto v5.0 (misma URL, mismos
device ids, sin reactivación) con tres cambios: niveles de voz 0-5
persistidos (en vez del estilo append-only), en Live la instrucción y
la línea de sistema llevan el resultado ya aplicado (con niveles) y
wake lock en conversación Live y dictado por turnos. La v5.0 sigue
viva en https://secretaria-v5.pages.dev — no se tocó nada más. El
Worker NO se tocó en la v5.1 (no hay cambio de CORS ni de secretos).

## Vuelta atrás de la página (v5.1 → v5.0)

```bash
cp ~/workspace/secretaria-v5/backup-pre-v5.1/index.html ~/workspace/secretaria-v5/index.html
cp ~/workspace/secretaria-v5/backup-pre-v5.1/site/index.html ~/workspace/secretaria-v5/site/index.html
cp -r ~/workspace/secretaria-v5/backup-pre-v5.1/tests/* ~/workspace/secretaria-v5/tests/
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy ~/workspace/secretaria-v5/site --project-name secretaria-v5
```

Los niveles de voz guardados en el móvil (clave
`secretaria_niveles_voz_v1`) quedan huérfanos tras la vuelta atrás:
la v5.0 no los lee y vuelve a usar la clave vieja
`secretaria_estilo_voz_v1`, que la v5.1 mantuvo sincronizada, así que
el estilo no se pierde. Si se quiere limpiar, borrar la clave de
niveles desde la consola del navegador del móvil.

## Verificación tras restaurar

- `curl -s https://secretaria-v5.pages.dev/ | grep -o "<title>[^<]*</title>"` debe decir v5.0.
- Los tests de `~/workspace/secretaria-v5/tests/` deben pasar contra la
  copia restaurada (los de la v5.1 fallarán en K/L/M/N, como es lógico).
