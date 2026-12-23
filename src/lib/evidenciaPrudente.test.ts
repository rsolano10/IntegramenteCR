import { test } from "node:test";
import assert from "node:assert/strict";
import { avisosEvidencia } from "./evidenciaPrudente.ts";

test("evidencia prudente: avisa lo que promete de más", () => {
  assert.equal(avisosEvidencia("La reminiscencia ha demostrado beneficios en el bienestar.").length, 1);
  assert.equal(avisosEvidencia("El entrenamiento olfativo mejora de forma consistente la capacidad de reconocer olores.").length, 1);
  assert.equal(avisosEvidencia("Este ejercicio previene el deterioro cognitivo.").length, 1);
  assert.equal(avisosEvidencia("Encontró beneficios de la estimulación multisensorial en la función mental general.").length, 1);
});

test("evidencia prudente: no molesta con frases prudentes", () => {
  assert.deepEqual(avisosEvidencia("La investigación sobre reminiscencia sugiere beneficios en el bienestar y la calidad de vida."), []);
  assert.deepEqual(avisosEvidencia("Una revisión Cochrane encontró que el entrenamiento de fuerza puede mejorar la capacidad funcional."), []);
  assert.deepEqual(avisosEvidencia(""), []);
});
