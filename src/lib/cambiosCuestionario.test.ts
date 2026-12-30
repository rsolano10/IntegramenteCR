import test from "node:test";
import assert from "node:assert/strict";
import { cambiosEnPalabras } from "./cambiosCuestionario";
import { questions } from "./onboardingSchema";

test("muestra las etiquetas y no los códigos; ignora lo desconocido y lo igual", () => {
  const q = questions.find((x) => x.type === "single" && Array.isArray(x.options) && x.options.length > 1)!;
  const [a, b] = q.options as { value: string; label: string }[];
  const r = cambiosEnPalabras([
    { id: q.id, antes: a.value, despues: b.value },
    { id: q.id, antes: a.value, despues: a.value },
    { id: "NO-EXISTE", antes: "x", despues: "y" },
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].antes, a.label);
  assert.equal(r[0].despues, b.label);
});
test("sin respuesta previa", () => {
  const q = questions.find((x) => x.type === "text")!;
  assert.equal(cambiosEnPalabras([{ id: q.id, antes: null, despues: "algo" }])[0].antes, "Sin respuesta");
});
