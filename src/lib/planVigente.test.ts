import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { planDeFecha, planVigente } from "../../supabase/functions/_shared/planVigente.ts";

const plan = (id: string, publish_at: string, origen = "clinica") => ({ id, publish_at, origen });

test("el mismo día, la semana de la clínica manda sobre la de bienvenida aunque esta tenga hora posterior", () => {
  const planes = [plan("bienvenida", "2026-12-28T12:54:59Z", "bienvenida"), plan("clinica", "2026-12-28T06:00:00Z")];
  assert.equal(planVigente(planes, new Date("2027-01-02T14:00:00Z"))?.id, "clinica");
});

test("una bienvenida posterior no tapa la semana de la clínica en curso, pero sí una ya terminada", () => {
  const b = plan("b", "2026-12-30T15:00:00Z", "bienvenida");
  assert.equal(planVigente([b, plan("c", "2026-12-28T06:00:00Z")], new Date("2026-12-31T14:00:00Z"))?.id, "c");
  assert.equal(planVigente([b, plan("c", "2026-12-20T06:00:00Z")], new Date("2026-12-31T14:00:00Z"))?.id, "b");
});

test("el domingo en que se juntan dos semanas, la nueva; el sábado, la vieja", () => {
  const planes = [plan("vieja", "2026-12-28T06:00:00Z"), plan("nueva", "2027-01-03T06:00:00Z")];
  const sabado = new Date("2027-01-02T14:00:00Z");
  assert.equal(planVigente(planes, sabado)?.id, "vieja");
  assert.equal(planDeFecha(planes, "2027-01-03", sabado)?.id, "nueva");
  assert.equal(planVigente(planes, new Date("2027-01-03T14:00:00Z"))?.id, "nueva");
});

test("nada publicado todavía: null", () => {
  assert.equal(planVigente([plan("x", "2027-01-10T06:00:00Z")], new Date("2027-01-02T14:00:00Z")), null);
});

// Los enlaces ya enviados no se pueden corregir: estas rutas no se renombran
// ni se quitan (si cambian, se deja una redirección desde la vieja).
test("las rutas que salen en mensajes siguen existiendo en la app", () => {
  const app = fs.readFileSync("src/AppLayout.tsx", "utf8");
  for (const ruta of ["hoy/actividad/:taskId/pasos", "participante/actividad/:taskId/pasos", "hoy/actividad/:taskId", "actividad/:taskId"]) {
    assert.ok(app.includes(`path="${ruta}"`), ruta);
  }
});
