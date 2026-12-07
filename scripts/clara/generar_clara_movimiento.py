#!/usr/bin/env python3
"""Genera con ElevenLabs la voz de Clara para los juegos de movimiento.

Generalizado de integramente_vision_framework/scripts/generate_clara_simon.py.
Lee un archivo de frases ({"clave": "texto"}) y guarda un MP3 por frase en la
carpeta de salida (clara-<clave>.mp3). Solo genera lo nuevo o lo que cambió
(compara con manifest.json). Las claves de la API vienen solo del entorno.

Uso (desde la raíz del repo):
  ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... python3 -I scripts/clara/generar_clara_movimiento.py \\
      --frases src/lib/movimiento/simon/frases.json --salida public/movimiento/clara/simon
  ... --only next-1,next-2      # solo esas claves
  ... --force                   # regenera todo

Al terminar, quitá de src/lib/movimiento/simon/audiosPendientes.json las
claves que ya tienen audio.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

MODEL = "eleven_multilingual_v2"
SETTINGS = {"stability": 0.45, "similarity_boost": 0.8, "style": 0.3, "use_speaker_boost": True, "speed": 0.97}


def request(url, key, body=None):
    req = urllib.request.Request(url, headers={"xi-api-key": key, "Content-Type": "application/json"},
                                 data=json.dumps(body).encode() if body is not None else None,
                                 method="POST" if body is not None else "GET")
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frases", required=True)
    ap.add_argument("--salida", required=True)
    ap.add_argument("--only", default=None)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()

    key = os.environ.get("ELEVENLABS_API_KEY")
    vid = os.environ.get("ELEVENLABS_VOICE_ID")
    if not key or not vid:
        sys.exit("Faltan ELEVENLABS_API_KEY y ELEVENLABS_VOICE_ID en el entorno.")
    frases = json.loads(Path(a.frases).read_text(encoding="utf-8"))
    out = Path(a.salida)
    out.mkdir(parents=True, exist_ok=True)
    manifest_path = out / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    only = set(a.only.split(",")) if a.only else None

    todo = [(k, t) for k, t in sorted(frases.items())
            if (only is None or k in only)
            and (a.force or manifest.get(k) != {"text": t, "voice": vid, "model": MODEL}
                 or not (out / f"clara-{k}.mp3").exists())]
    chars = sum(len(t) for _, t in todo)
    print(f"{len(todo)} frases para generar ({chars} caracteres, unos {chars} créditos).")

    for i, (k, text) in enumerate(todo, 1):
        body = {"text": text, "model_id": MODEL, "voice_settings": SETTINGS, "language_code": "es"}
        audio = None
        for attempt in range(3):
            try:
                audio = request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128", key, body)
                break
            except urllib.error.HTTPError as e:
                if e.code == 422 and "language_code" in body:
                    body.pop("language_code")
                    continue
                if attempt == 2 or e.code not in (429, 500, 502, 503):
                    sys.exit(f"Error {e.code} en «{k}»: {e.read()[:300]!r}")
                time.sleep(2 * (attempt + 1))
        (out / f"clara-{k}.mp3").write_bytes(audio)
        manifest[k] = {"text": text, "voice": vid, "model": MODEL}
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True))
        print(f"[{i}/{len(todo)}] {k}")

    stale = [p.name for p in out.glob("clara-*.mp3") if p.stem.removeprefix("clara-") not in frases]
    if stale:
        print("Audios que ya no se usan (podés borrarlos):", ", ".join(stale))
    print("Listo.")


if __name__ == "__main__":
    main()
