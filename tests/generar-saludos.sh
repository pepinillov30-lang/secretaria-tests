#!/usr/bin/env bash
# Genera los 5 saludos pregrabados que faltan para la secretaria v5.
# Endpoint: POST https://secretaria-api.pepinillo-v3-0.workers.dev/voz
# Voz: Despina. Un intento cada vez, secuencial. Rondas hasta completar.
# Uso: ./generar-saludos.sh   (corre hasta que los 5 existan y sean WAV válidos)
set -u

DIR="/home/hatch/workspace/secretaria-v5/site/saludos"
LOG="/home/hatch/workspace/secretaria-v5/tests/generar-saludos.log"
ENDPOINT="https://secretaria-api.pepinillo-v3-0.workers.dev/voz"
DEVICE="e9fcc9e3-7057-4544-a157-03e929731b02"
ESTILO="Di esto con voz calmada, joven, cálida y cariñosa: "

mkdir -p "$DIR"

# nombre|texto
read -r -d '' LISTA <<'EOF'
saludo-tarde-0.wav|Buenas tardes, Juanfran. ¿Seguimos con lo que teníamos? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?
saludo-tarde-1.wav|Buenas tardes, Juanfran. Aquí estoy, ¿qué necesitas? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?
saludo-manana-0.wav|Buenos días, Juanfran. Ya estoy lista, ¿empezamos el día con buen pie? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?
saludo-manana-1.wav|Buenos días, Juanfran. Todo en orden por aquí, ¿qué hacemos primero? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?
saludo-manana-2.wav|Buenos días, Juanfran. Hoy pinta bien, ¿te ayudo a organizarte? ¿Quieres que te recuerde lo urgente, lo pendiente, o tomo nota?
EOF

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG"; }

es_wav_valido() {
  local f="$1"
  [ -f "$f" ] || return 1
  local size; size=$(stat -c%s "$f" 2>/dev/null || echo 0)
  [ "$size" -gt 50000 ] || return 1
  head -c 4 "$f" | grep -q '^RIFF' || return 1
  file "$f" | grep -q 'WAVE audio' || return 1
  return 0
}

# Si ya existe un WAV válido, no se regenera.
falta_alguno() {
  while IFS='|' read -r nombre _texto; do
    [ -n "$nombre" ] || continue
    es_wav_valido "$DIR/$nombre" || return 0
  done <<< "$LISTA"
  return 1
}

intentar() {
  local nombre="$1" texto="$2" intento="$3" modo="$4"
  local tmp="$DIR/.${nombre}.tmp"
  local cuerpo
  if [ "$modo" = "estilo" ]; then
    cuerpo=$(python3 -c 'import json,sys; print(json.dumps({"texto": sys.argv[1], "voz": "Despina"}))' "${ESTILO}${texto}")
  else
    cuerpo=$(python3 -c 'import json,sys; print(json.dumps({"texto": sys.argv[1], "voz": "Despina"}))' "$texto")
  fi
  rm -f "$tmp"
  local http
  http=$(curl -sS -o "$tmp" -w '%{http_code}' --max-time 90 \
    -H "X-Device-Id: $DEVICE" -H 'Content-Type: application/json' \
    -d "$cuerpo" "$ENDPOINT" 2>>"$LOG" || echo "000")
  if [ "$http" = "200" ] && es_wav_valido "$tmp"; then
    mv "$tmp" "$DIR/$nombre"
    log "OK $nombre (intento $intento, modo $modo, HTTP $http, $(stat -c%s "$DIR/$nombre") bytes)"
    return 0
  fi
  local sz=0; [ -f "$tmp" ] && sz=$(stat -c%s "$tmp")
  local head; head=$(head -c 120 "$tmp" 2>/dev/null | tr -d '\n' | head -c 120)
  log "FALLO $nombre (intento $intento, modo $modo, HTTP $http, ${sz} bytes, inicio: $head)"
  rm -f "$tmp"
  return 1
}

log "=== INICIO generar-saludos.sh ==="
ronda=0
while falta_alguno; do
  ronda=$((ronda + 1))
  log "--- RONDA $ronda ---"
  while IFS='|' read -r nombre texto; do
    [ -n "$nombre" ] || continue
    if es_wav_valido "$DIR/$nombre"; then
      log "YA EXISTE $nombre ($(stat -c%s "$DIR/$nombre") bytes)"
      continue
    fi
    for intento in 1 2 3 4 5 6; do
      es_wav_valido "$DIR/$nombre" && break
      if [ "$intento" -le 3 ]; then modo="estilo"; else modo="llano"; fi
      if intentar "$nombre" "$texto" "$intento" "$modo"; then break; fi
      [ "$intento" -lt 6 ] && sleep 12
    done
  done <<< "$LISTA"
  if falta_alguno; then
    log "Ronda $ronda incompleta; quedan pendientes. Esperando 60 s antes de la siguiente ronda."
    sleep 60
  fi
done

log "=== COMPLETO: los 5 saludos existen y son WAV válidos ==="
ls -l "$DIR"/saludo-*.wav | tee -a "$LOG"
file "$DIR"/saludo-*.wav | tee -a "$LOG"
