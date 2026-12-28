import assert from "node:assert/strict";
import { test } from "node:test";
import { applicableQuestions, questions, resolveOptions, type Answers } from "./onboardingSchema";
import { GRUPOS_PANTALLA, pantallaEn } from "./pantallasCuestionario";

const en = (a: Answers, id: string) => {
  const lista = applicableQuestions(a);
  return pantallaEn(lista, lista.findIndex((q) => q.id === id))!;
};
const ids = (a: Answers, id: string) => en(a, id).preguntas.map((q) => q.id);

test("cada grupo está seguido en el cuestionario: no queda una pregunta en el medio", () => {
  for (const g of GRUPOS_PANTALLA) {
    const i = questions.findIndex((q) => q.id === g.preguntas[0]);
    assert.deepEqual(questions.slice(i, i + g.preguntas.length).map((q) => q.id), g.preguntas);
  }
});

test("las que se responden juntas comparten opciones", () => {
  for (const g of GRUPOS_PANTALLA.filter((x) => x.titulo)) {
    const op = g.preguntas.map((id) => resolveOptions(questions.find((q) => q.id === id)!, {}).map((o) => o.value).join());
    assert.equal(new Set(op).size, 1, g.id);
  }
});

test("las cinco actividades cotidianas son una pantalla, entrando por cualquiera", () => {
  assert.equal(ids({}, "avdi_finanzas").length, 5);
  assert.deepEqual(ids({}, "avdi_telefono"), ids({}, "avdi_finanzas"));
});

test("el riesgo en la cocina sigue saliendo, después de las cinco", () => {
  const a = { avdi_preparacion_alimentos: "ayuda_directa" };
  const lista = applicableQuestions(a);
  assert.equal(lista[en(a, "avdi_finanzas").hasta + 1].id, "riesgo_cocina");
});

test("el detalle del diagnóstico aparece en la misma pantalla al elegir una opción", () => {
  const a = { estado_diagnostico_cognitivo: "si" };
  assert.deepEqual(ids(a, "diagnostico_cognitivo_informado"), ["diagnostico_cognitivo_informado"]);
  assert.deepEqual(ids({ ...a, diagnostico_cognitivo_informado: "dcl" }, "diagnostico_cognitivo_informado"), ["diagnostico_cognitivo_informado", "diagnostico_texto_usuario"]);
});

test("las demás siguen de a una", () => {
  assert.equal(ids({}, "edad").length, 1);
  assert.equal(pantallaEn([], -1), null);
});
