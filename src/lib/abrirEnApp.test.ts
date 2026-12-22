import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoVigente, enlaceApp, muestraAvisoEn, sistemaMovil } from "./abrirEnApp";

test("detecta el celular", () => {
  assert.equal(sistemaMovil("Mozilla/5.0 (Linux; Android 15; Pixel 8)"), "android");
  assert.equal(sistemaMovil("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)"), "ios");
  assert.equal(sistemaMovil("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "ios");
  assert.equal(sistemaMovil("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), null);
  assert.equal(sistemaMovil("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), null);
});

test("el enlace lleva a la misma pantalla dentro de la app", () => {
  const a = enlaceApp("android", "encasa.integramentecr.com", "/app/hoy?x=1");
  assert.match(a, /^intent:\/\/encasa\.integramentecr\.com\/app\/hoy\?x=1#Intent;scheme=https;package=integramente\.en\.casa;/);
  assert.match(a, /S\.browser_fallback_url=https%3A%2F%2Fplay\.google\.com/);
  assert.equal(enlaceApp("ios", "encasa.integramentecr.com", "/app/hoy"), "integramente:///app/hoy");
  assert.equal(new URL(enlaceApp("ios", "x", "/app/plan?a=b")).pathname, "/app/plan");
});

test("dónde aparece y por cuánto se calla", () => {
  assert.equal(muestraAvisoEn("/"), true);
  assert.equal(muestraAvisoEn("/app/hoy"), true);
  assert.equal(muestraAvisoEn("/resumen/abc"), false);
  assert.equal(muestraAvisoEn("/confirmar-correo/app"), false);
  const dia = 86_400_000;
  assert.equal(avisoVigente(null, 10 * dia), true);
  assert.equal(avisoVigente(5 * dia, 10 * dia), false);
  assert.equal(avisoVigente(1 * dia, 10 * dia), true);
});
