import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeProfiles } from "./clinicalEngine";
import { questions, resolveOptions, type Answers } from "./onboardingSchema";
import { CRITERIOS, PREGUNTAS_EJE, colorDeMotivos, explicarEje } from "./expedienteEje";

const EJES_COLOR = ["cognitivo", "fisico", "funcional", "nutricional"] as const;

test("cada pregunta de un eje existe en el cuestionario", () => {
  const ids = new Set(questions.map((q) => q.id));
  for (const [eje, lista] of Object.entries(PREGUNTAS_EJE)) {
    for (const k of lista) assert.ok(ids.has(k), `${eje}: «${k}» no está en el cuestionario`);
    assert.equal(new Set(lista).size, lista.length, `${eje}: preguntas repetidas`);
  }
});

// Respuestas al azar (con semilla) sobre las opciones reales.
function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}
function respuestasAlAzar(r: () => number): Answers {
  const a: Answers = {};
  for (const q of questions) {
    if (q.type !== "single" && q.type !== "multi") continue;
    const opts = resolveOptions(q, a);
    if (!opts.length || r() < 0.15) continue;
    if (q.type === "single") a[q.id] = opts[Math.floor(r() * opts.length)].value;
    else a[q.id] = opts.filter(() => r() < 0.3).map((o) => o.value);
  }
  return a;
}

test("la explicación da el mismo color que el motor (2000 casos)", () => {
  const r = azar(42);
  for (let i = 0; i < 2000; i++) {
    const a = respuestasAlAzar(r);
    const motor = computeProfiles(a);
    for (const e of EJES_COLOR) assert.equal(colorDeMotivos(explicarEje(a, e)), motor[e], `caso ${i}, eje ${e}`);
  }
});

test("toda respuesta que dispara una regla está entre las preguntas del eje", () => {
  const r = azar(7);
  for (let i = 0; i < 500; i++) {
    const a = respuestasAlAzar(r);
    for (const e of EJES_COLOR) for (const m of explicarEje(a, e)) for (const k of m.claves) assert.ok(PREGUNTAS_EJE[e].includes(k), `${e}: falta «${k}» en PREGUNTAS_EJE`);
  }
});

test("criterios: verde, amarillo y rojo en los cuatro ejes de color", () => {
  for (const e of EJES_COLOR) assert.deepEqual(CRITERIOS[e].niveles.map((n) => n.valor), ["verde", "amarillo", "rojo"]);
});

test("el servidor filtra con la misma lista (migración de ejes_preguntas)", () => {
  const sql = ["20261223200000_revisiones_por_area.sql", "20261224100000_geriatria.sql", "20261224210000_confusores_cognitivos.sql", "20261226010000_terapia_ocupacional.sql", "20261227000000_evaluacion_multidisciplinaria.sql", "20270102000000_indicaciones_y_etiquetas.sql"].map((f) => readFileSync(new URL(`../../supabase/migrations/${f}`, import.meta.url), "utf8")).join("\n");
  const filas = [...sql.matchAll(/\('(etapa|cognitivo|fisico|funcional|nutricional)', '([a-z0-9_]+)'\)/g)].map((m) => `${m[1]}|${m[2]}`);
  const esperado = Object.entries(PREGUNTAS_EJE).flatMap(([e, l]) => l.map((k) => `${e}|${k}`));
  assert.deepEqual([...filas].sort(), [...esperado].sort());
});
