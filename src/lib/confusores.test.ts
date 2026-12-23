import { test } from "node:test";
import assert from "node:assert/strict";
import { computeProfiles } from "./clinicalEngine.ts";
import { revisionCognitiva, textoRevision } from "./confusores.ts";

test("confusores: afasia por derrame no es rojo cognitivo automático", () => {
  const a = { comunicacion_expresiva: "palabras_gestos", antecedentes_medicos: ["derrame_microinfartos"] };
  assert.ok(revisionCognitiva(a));
  assert.equal(computeProfiles(a).cognitivo, "amarillo");
  assert.match(textoRevision(revisionCognitiva(a)!), /derrame/);
});

test("confusores: no oye bien y necesita guía en todo → a revisar", () => {
  const a = { comprension_consignas: "otra_guia_completa", vista_oido: ["oye_poco"] };
  assert.equal(computeProfiles(a).cognitivo, "amarillo");
});

test("confusores: si además hay olvidos constantes, el rojo se mantiene", () => {
  const a = { comunicacion_expresiva: "palabras_gestos", antecedentes_medicos: ["parkinson"], memoria_reciente_funcional: "recordatorio_constante" };
  assert.equal(revisionCognitiva(a), null);
  assert.equal(computeProfiles(a).cognitivo, "rojo");
});

test("confusores: la vista no explica la comunicación", () => {
  const a = { comunicacion_expresiva: "muchas_dificultades", vista_oido: ["ve_poco"] };
  assert.equal(computeProfiles(a).cognitivo, "rojo");
});

test("confusores: los dos criterios rojos necesitan explicación", () => {
  const a = { comunicacion_expresiva: "palabras_gestos", comprension_consignas: "otra_guia_completa", antecedentes_medicos: ["parkinson"] };
  assert.equal(computeProfiles(a).cognitivo, "rojo");
  assert.equal(computeProfiles({ ...a, vista_oido: ["oye_poco"] }).cognitivo, "amarillo");
});
