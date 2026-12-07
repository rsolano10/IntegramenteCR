#!/usr/bin/env python3
"""Compila la app Android, la firma y la sube a Google Play (pruebas internas).

Uso (desde la raíz del repo):
    python3 -I scripts/play/publicar.py --notas "Qué cambió"      # publica
    python3 -I scripts/play/publicar.py --validar                 # prueba todo sin publicar

Qué hace:
  1. Pregunta a Play el versionCode más alto y usa el siguiente (lo escribe en
     android/app/build.gradle).
  2. npm run app:sync + ./gradlew bundleRelease (firma con la clave de
     ~/IntegraMente-firma-android/keystore.properties).
  3. Sube el .aab a una edición, lo pone en «internal» como completado y
     confirma la edición. Con --validar, valida y descarta la edición.

Credenciales (nunca en el repo): la cuenta de servicio de Play
(play-publicador@...) en ~/IntegraMente-firma-android/*.json, o la ruta en
PLAY_SERVICE_ACCOUNT. Sin dependencias: firma el JWT con openssl.
"""
import argparse
import base64
import glob
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

PAQUETE = "integramente.en.casa"
PISTA = "internal"
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GRADLE = os.path.join(RAIZ, "android", "app", "build.gradle")
AAB = os.path.join(RAIZ, "android", "app", "build", "outputs", "bundle", "release", "app-release.aab")
CARPETA_FIRMA = os.path.expanduser("~/IntegraMente-firma-android")
API = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PAQUETE}"
SUBIDA = f"https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PAQUETE}"


def cuenta_de_servicio():
    ruta = os.environ.get("PLAY_SERVICE_ACCOUNT")
    candidatas = [ruta] if ruta else glob.glob(os.path.join(CARPETA_FIRMA, "*.json"))
    for c in candidatas:
        try:
            d = json.load(open(c))
        except (OSError, ValueError):
            continue
        if d.get("type") == "service_account" and d.get("client_email", "").startswith("play-publicador@"):
            return d
    sys.exit(f"No encontré la cuenta de servicio de Play en {CARPETA_FIRMA} (ni en PLAY_SERVICE_ACCOUNT).")


def token(sa):
    b64 = lambda x: base64.urlsafe_b64encode(x).rstrip(b"=")
    ahora = int(time.time())
    cab = b64(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    datos = b64(json.dumps({"iss": sa["client_email"], "scope": "https://www.googleapis.com/auth/androidpublisher", "aud": sa["token_uri"], "iat": ahora, "exp": ahora + 1800}).encode())
    fd, clave = tempfile.mkstemp()
    try:
        os.write(fd, sa["private_key"].encode())
        os.close(fd)
        firma = subprocess.run(["openssl", "dgst", "-sha256", "-sign", clave], input=cab + b"." + datos, capture_output=True, check=True).stdout
    finally:
        os.remove(clave)
    cuerpo = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": (cab + b"." + datos + b"." + b64(firma)).decode()}).encode()
    return json.load(urllib.request.urlopen(sa["token_uri"], cuerpo))["access_token"]


class Play:
    def __init__(self, tok):
        self.tok = tok

    def pedir(self, metodo, url, cuerpo=None, binario=None):
        datos = binario if binario is not None else (json.dumps(cuerpo).encode() if cuerpo is not None else None)
        tipo = "application/octet-stream" if binario is not None else "application/json"
        r = urllib.request.Request(url, data=datos, method=metodo, headers={"Authorization": f"Bearer {self.tok}", "Content-Type": tipo})
        try:
            with urllib.request.urlopen(r, timeout=600) as x:
                t = x.read()
                return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            sys.exit(f"Play respondió {e.code}: {e.read().decode()[:600]}")


def version_mas_alta(play):
    ed = play.pedir("POST", f"{API}/edits", {})["id"]
    try:
        codigos = [int(c) for t in play.pedir("GET", f"{API}/edits/{ed}/tracks").get("tracks", []) for r in t.get("releases", []) for c in r.get("versionCodes", [])]
        codigos += [b["versionCode"] for b in play.pedir("GET", f"{API}/edits/{ed}/bundles").get("bundles", [])]
        idioma = play.pedir("GET", f"{API}/edits/{ed}/details").get("defaultLanguage") or "es-419"
    finally:
        play.pedir("DELETE", f"{API}/edits/{ed}")
    return max(codigos or [0]), idioma


def poner_version(codigo):
    s = open(GRADLE).read()
    s2, n = re.subn(r"versionCode \d+", f"versionCode {codigo}", s, count=1)
    if n != 1:
        sys.exit("No encontré versionCode en android/app/build.gradle.")
    open(GRADLE, "w").write(s2)
    return re.search(r'versionName "([^"]+)"', s2).group(1)


def compilar():
    env = dict(os.environ)
    env.setdefault("JAVA_HOME", "/opt/homebrew/opt/openjdk@21")
    env.setdefault("ANDROID_HOME", "/opt/homebrew/share/android-commandlinetools")
    env["PATH"] = "/opt/homebrew/bin:" + env.get("PATH", "")
    subprocess.run(["npm", "run", "app:sync"], cwd=RAIZ, env=env, check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["./gradlew", "-q", "bundleRelease"], cwd=os.path.join(RAIZ, "android"), env=env, check=True)
    if not os.path.exists(AAB):
        sys.exit("No se generó el .aab.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--notas", default="Mejoras y correcciones.", help="Notas de la versión para los testers.")
    ap.add_argument("--validar", action="store_true", help="Sube y valida, pero no publica.")
    ap.add_argument("--sin-compilar", action="store_true", help="Usa el .aab ya compilado.")
    a = ap.parse_args()

    play = Play(token(cuenta_de_servicio()))
    alto, idioma = version_mas_alta(play)
    codigo = alto + 1
    nombre = poner_version(codigo)
    print(f"Versión {nombre} ({codigo}); en Play la más alta es {alto}.")
    if not a.sin_compilar:
        print("Compilando y firmando…")
        compilar()

    ed = play.pedir("POST", f"{API}/edits", {})["id"]
    print("Subiendo el .aab…")
    subido = play.pedir("POST", f"{SUBIDA}/edits/{ed}/bundles?uploadType=media", binario=open(AAB, "rb").read())
    if subido.get("versionCode") != codigo:
        play.pedir("DELETE", f"{API}/edits/{ed}")
        sys.exit(f"El .aab dice versionCode {subido.get('versionCode')}, esperaba {codigo}: recompilá sin --sin-compilar.")
    play.pedir("PUT", f"{API}/edits/{ed}/tracks/{PISTA}", {
        "track": PISTA,
        "releases": [{"name": f"{nombre} ({codigo})", "versionCodes": [str(codigo)], "status": "completed", "releaseNotes": [{"language": idioma, "text": a.notas[:500]}]}],
    })
    play.pedir("POST", f"{API}/edits/{ed}:validate")
    if a.validar:
        play.pedir("DELETE", f"{API}/edits/{ed}")
        print(f"Validado sin publicar: la versión {codigo} se puede subir. (build.gradle quedó en versionCode {codigo}.)")
        return
    play.pedir("POST", f"{API}/edits/{ed}:commit")
    print(f"Publicada en pruebas internas: {nombre} ({codigo}). A los testers les llega como actualización.")


if __name__ == "__main__":
    main()
