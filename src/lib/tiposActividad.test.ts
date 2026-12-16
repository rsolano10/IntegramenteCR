import { test } from "node:test";
import assert from "node:assert/strict";
import { TIPOS, tieneVideo, tipoDe, tipoFamilia, tipoLabel } from "./tiposActividad.ts";

test("tipos: valores viejos pasan a los nuevos", () => {
  assert.equal(tipoDe("video"), "conocer");
  assert.equal(tipoDe("actividad"), "paso_a_paso");
  assert.equal(tipoDe("estrategia"), "paso_a_paso");
  assert.equal(tipoDe(null), "paso_a_paso");
  for (const t of TIPOS) assert.equal(tipoDe(t), t);
});

test("tipos: cada uno tiene nombre para el equipo y para la familia", () => {
  for (const t of TIPOS) {
    assert.ok(tipoLabel[t]);
    assert.ok(tipoFamilia[t]);
  }
});

test("tipos: con video solo si hay archivo o enlace", () => {
  assert.equal(tieneVideo({ media_kind: "video", storage_path: "x.mp4" }), true);
  assert.equal(tieneVideo({ media_kind: "video", external_url: "https://x" }), true);
  assert.equal(tieneVideo({ media_kind: "video" }), false);
  assert.equal(tieneVideo({ media_kind: "imagen", storage_path: "x.jpg" }), false);
});
