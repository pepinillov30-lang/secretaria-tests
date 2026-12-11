# Restaurar la v5.2 (volver a la v5.1)

La v5.2 es un upgrade en el mismo proyecto v5.1 (misma URL, mismos
device ids, sin reactivación) con diez cambios: niveles absolutos con
número («pon la calma al 5»), reconexión Live en caliente (hot-swap)
al cambiar la voz, franja de noche 21:00-05:59 + los 5 WAV de
mañana/tarde que faltaban, sin confirmaciones habladas durante Live,
instrucción Live con capacidades reales y honestidad, rasgos
despacio/aguda/traviesa, deduplicado de rasgos por turno, ventana
flotante del saludo y chequeo blob.type audio/* en el saludo
pregrabado. La v5.1 sigue viva en https://secretaria-v5.pages.dev —
no se tocó nada más. El Worker NO se tocó en la v5.2 (no hay cambio
de CORS ni de secretos).

## Vuelta atrás de la página (v5.2 → v5.1)

```bash
cp ~/workspace/secretaria-v5/backup-pre-v5.2/index.html ~/workspace/secretaria-v5/index.html
cp ~/workspace/secretaria-v5/backup-pre-v5.2/site/index.html ~/workspace/secretaria-v5/site/index.html
cp -r ~/workspace/secretaria-v5/backup-pre-v5.2/tests/* ~/workspace/secretaria-v5/tests/
~/workspace/custom-connectors/custom.legacy-cloudflare/bin/cf-wrangler pages deploy ~/workspace/secretaria-v5/site --project-name secretaria-v5
```

Los niveles de voz guardados en el móvil (clave
`secretaria_niveles_voz_v1`) quedan con los rasgos nuevos
(traviesa, despacio, aguda) tras la vuelta atrás: la v5.1 no los lee
y los ignora, así que el estilo no se pierde. Si se quiere limpiar,
borrar la clave de niveles desde la consola del navegador del móvil.

Los 5 WAV de mañana/tarde generados en la v5.2 quedan en
`site/saludos/` si se restaura solo el código: la v5.1 no los usa
de noche (su franja pedía «mañana» de 00:00 a 11:59, así que sin
ellos el saludo de madrugada vuelve a caer a la voz del móvil).
Para una vuelta atrás completa, borrar también los 5 WAV de
`site/saludos/` (tarde-0, tarde-1, mañana-0, mañana-1, mañana-2).

## Verificación tras restaurar

- `curl -s https://secretaria-v5.pages.dev/ | grep -o "<title>[^<]*</title>"` debe decir v5.1.
- Los tests de `~/workspace/secretaria-v5/tests/` deben pasar contra la
  copia restaurada (los de la v5.2 fallarán en P/Q/R/S/T/U/V/W, como es lógico).
