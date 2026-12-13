import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFinalSummary, respetaVoz, validateFinalSummary } from "./finalSummary";
import type { Answers } from "./onboardingSchema";

// Combinaciones que pasan por cada rama de las frases del resumen.
const variantes: Answers[] = [
  {},
  { interes_iniciativa: "conserva_inicia", comprension_consignas: "otra_guia_completa", movilidad_dentro_casa: "baston", disponibilidad_acompanante: "diario" },
  { percepcion_compania: "satisfecho", avdi_preparacion_alimentos: "ayuda_directa", respuesta_demanda_cognitiva: "cansa_despues", disponibilidad_acompanante: "sin_acompanante" },
  { disposicion_movimiento: "le_gusta_participa", equilibrio_de_pie: "no_puede_pie", disponibilidad_acompanante: "ocasional" },
];

test("resumen en voz propia: de vos de punta a punta, sin tercera persona", () => {
  const tercera = /\b(muestra|necesita|se beneficia|utiliza|cuenta con|suele|le gusta|le guíe|se le|acompañarle|pueda|su plan|sus capacidades|Es una persona)\b/;
  for (const v of variantes) {
    const r = buildFinalSummary({ ...v, rol_respondente: "propia_persona", nombre_participante: "Ana", intereses_actuales: ["musica"] });
    assert.doesNotMatch(r, tercera, r);
    assert.doesNotMatch(r, /\bAna\b/, r);
    assert.ok(validateFinalSummary(r), r);
  }
});

test("resumen para la familia: habla de la persona por su nombre", () => {
  const r = buildFinalSummary({ rol_respondente: "familiar", nombre_participante: "Rosa", tratamiento_preferido: "nombre_simple" });
  assert.match(r, /Rosa/);
  assert.doesNotMatch(r, /\b(tenés|contás|conservás)\b/);
});

test("el resumen de la IA que no respeta la voz se descarta", () => {
  assert.equal(respetaVoz("Nos encantó conocerte. Tenés una rutina estable.", true, "Ana López"), true);
  assert.equal(respetaVoz("Nos encantó conocer a Ana. Muestra disposición.", true, "Ana López"), false);
  assert.equal(respetaVoz("Actualmente muestra disposición.", true), false);
  assert.equal(respetaVoz("Sé que tú puedes.", true), false);
  assert.equal(respetaVoz("Rosa disfruta la música. La decisión es de ustedes.", false), false);
  assert.equal(respetaVoz("Rosa disfruta la música.", false), true);
  for (const r of [true, false]) {
    const a = r ? { rol_respondente: "propia_persona", nombre_participante: "Ana" } : { rol_respondente: "familiar", nombre_participante: "Rosa" };
    assert.ok(respetaVoz(buildFinalSummary(a), r, "Ana"));
  }
});
