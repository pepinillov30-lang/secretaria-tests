#!/usr/bin/env python3
"""Vigilante del registro de la secretaria: lee el buzón KV con curl, compara
con la última revisión y muestra SOLO lo nuevo del móvil de Juanfran (v5).
Uso: revisar-buzon.py -> imprime las entradas nuevas y actualiza el estado.
El estado vive en buzon-visto.json (junto al script). No contiene secretos."""
import json, os, subprocess, sys

BUZON_URL = "https://secretaria-api.pepinillo-v3-0.workers.dev/buzon"
DEVICE = "ea664445-bd16-40c4-bfad-d9509a093132"  # nube v4, ya registrado
MOVIL_V5 = "94435267-6893-48cb-b61c-adc37c55707b"
ESTADO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "buzon-visto.json")

salida = subprocess.run(
    ["curl", "-s", "-m", "25", BUZON_URL, "-H", "X-Device-Id: " + DEVICE],
    capture_output=True, text=True, timeout=40)
if salida.returncode != 0 or not salida.stdout.strip().startswith("["):
    print("ERROR al leer el buzon:", salida.stderr.strip() or salida.stdout[:200])
    sys.exit(1)
buzon = json.loads(salida.stdout)

vistos = set()
if os.path.exists(ESTADO):
    try:
        vistos = set(json.load(open(ESTADO, encoding="utf-8")))
    except Exception:
        vistos = set()

def clave(e):
    return e["fecha"] + "|" + e["device"] + "|" + e["tipo"]

nuevos = [e for e in buzon if clave(e) not in vistos]
movil = [e for e in nuevos if e["device"] == MOVIL_V5]
print(f"BUZON total={len(buzon)} nuevos={len(nuevos)} nuevos_movil_v5={len(movil)}")
for e in movil:
    print("=" * 70)
    print(e["fecha"], e["tipo"])
    print(e["texto"][:4000])
json.dump([clave(e) for e in buzon], open(ESTADO, "w", encoding="utf-8"))
print("ESTADO actualizado.")
