import { test } from "node:test";
import assert from "node:assert/strict";
import { questions, resolveOptions, resolveText, type Answers } from "./onboardingSchema";

// Cuando la persona responde por sí misma, ningún texto del cuestionario
// puede hablar de ella en tercera persona (ni por su nombre) ni asumir su
// género. Recorre todas las preguntas con la voz propia.
const propia: Answers = { rol_respondente: "propia_persona", nombre_participante: "Ana", tratamiento_preferido: "nombre_simple" };
const familiar: Answers = { rol_respondente: "familiar", nombre_participante: "Rosa", tratamiento_preferido: "nombre_simple" };

function textos(a: Answers): { id: string; texto: string }[] {
  const out: { id: string; texto: string }[] = [];
  for (const q of questions) {
    for (const campo of [q.title, q.subtitle, q.body, q.example]) {
      const t = resolveText(campo, a);
      if (t) out.push({ id: q.id, texto: t });
    }
    for (const o of resolveOptions(q, a)) out.push({ id: `${q.id}.${o.value}`, texto: o.label });
  }
  return out;
}

test("voz propia: nunca usa el nombre de la persona ni «él o ella»", () => {
  const malos = textos(propia).filter(({ texto }) => /\bAna\b|él o ella|\bsu familiar\b/.test(texto));
  assert.deepEqual(malos, []);
});

test("voz propia y de familia: sin formas con género asumido", () => {
  const generoAsumido =
    /\b(solo|sola|solos|pensionado|pensionada|jubilado|jubilada|por sí mismo|por sí misma|atento|atenta|sentado|sentada|acompañado|acompañada|activo|activa|seguro|segura|tranquilo|tranquila|preocupado|preocupada|triste|cansado|cansada|Bienvenido|Bienvenida|vos mismo|vos misma)\b/;
  // «Solo» como adverbio («Solo el nombre», «solo camina distancias cortas») está permitido.
  const adverbio = /\b[Ss]olo (el|la|los|las|camin|por|un|una|dos|mantiene|mantengo|parcial|cuando|si|en|de|ocasional)/;
  // Concordancia con un sustantivo («vida activa», «forma poco segura») no es género de la persona.
  const sustantivo = /\b(vida|forma|manera)( poco)? (activa|segura)\b/g;
  for (const voz of [propia, familiar]) {
    const malos = textos(voz).filter(({ texto }) => generoAsumido.test(texto.replace(new RegExp(adverbio, "g"), "").replace(sustantivo, "")));
    assert.deepEqual(malos, [], `rol ${voz.rol_respondente}`);
  }
});

test("voz propia: las opciones conservan los mismos valores", () => {
  for (const q of questions) {
    const a = resolveOptions(q, propia).map((o) => o.value);
    const b = resolveOptions(q, familiar).map((o) => o.value);
    assert.deepEqual(a, b, q.id);
  }
});
