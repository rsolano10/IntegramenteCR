import { test } from "node:test";
import assert from "node:assert/strict";
import { tableroDe } from "./useVolver";

test("la X de una sesión abierta desde un aviso va al tablero de la actividad", () => {
  assert.equal(tableroDe("/app/hoy/actividad/abc/pasos", "/app/hoy"), "/app/hoy/actividad/abc");
  assert.equal(tableroDe("/app/plan/actividad/abc/pasos", "/app/plan"), "/app/plan/actividad/abc");
  assert.equal(tableroDe("/app/hoy/extras/r1/pasos", "/app/hoy/extras"), "/app/hoy/extras/r1");
  assert.equal(tableroDe("/app/participante/actividad/abc/pasos/", "/app/participante/hoy"), "/app/participante/actividad/abc");
});

test("fuera de una sesión, el respaldo", () => {
  assert.equal(tableroDe("/app/hoy", "/app/hoy"), "/app/hoy");
});
