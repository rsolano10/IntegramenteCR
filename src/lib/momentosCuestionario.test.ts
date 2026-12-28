import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applicableQuestions, questions, resolveOptions, type Answers, type Question } from "./onboardingSchema";
import { BASE, DETALLE_SITUACION, momentoDe, pendientesDeSemana, pendientesDeUso, preguntasDeInicio, respondida, respuestasPorTema, SEMANA } from "./momentosCuestionario";
import { pantallaEn } from "./pantallasCuestionario";
import { alDia, estadoInicial, lasDeHoy, todasLasPendientes, trasResponder, trasSaltar } from "./preguntasCortas";
import { alternarOpcion } from "./opcionesMultiples";
import { clavesSinRespuesta, sinEvaluar } from "./sinEvaluar";
import { computeProfiles } from "./clinicalEngine";

const preguntas = questions.filter((q) => q.type !== "info");

test("cada pregunta tiene su momento, y cada momento una pregunta", () => {
  assert.deepEqual(preguntas.filter((q) => !BASE[q.id]).map((q) => q.id), []);
  const ids = new Set(preguntas.map((q) => q.id));
  assert.deepEqual(Object.keys(BASE).filter((id) => !ids.has(id)), []);
});

test("seguridad: lo que dispara una alerta se pregunta al inicio, siempre o al marcar la situación", () => {
  const fuente = readFileSync(new URL("./alertsEngine.ts", import.meta.url), "utf8");
  const usadas = [...new Set([...fuente.matchAll(/\ba\.([a-z_0-9]+)/g)].map((m) => m[1]))].filter((id) => BASE[id]);
  assert.ok(usadas.length >= 10, `solo ${usadas.length}`);
  const conFiltro = new Set(Object.values(DETALLE_SITUACION).flat());
  assert.deepEqual(usadas.filter((id) => BASE[id] !== "inicio" && !conFiltro.has(id)), []);
});

test("situaciones: marcar una adelanta su detalle; no marcarla lo deja para la semana", () => {
  const base: Answers = { rol_respondente: "familiar", nombre_participante: "Rosa" };
  for (const [s, ids] of Object.entries(DETALLE_SITUACION)) {
    for (const id of ids) assert.equal(momentoDe(id, { ...base, situaciones_actuales: [s] }), "inicio", `${s} → ${id}`);
  }
  assert.equal(momentoDe("patron_sueno", { ...base, situaciones_actuales: ["ninguna"] }), "semana");
});

// Responde como lo haría una persona: `elige` decide, o la primera opción.
function completar(inicial: Answers, lista: (a: Answers) => Question[], elige: Answers): { a: Answers; pantallas: number; hechas: number } {
  const a = { ...inicial };
  let pantallas = 0;
  let hechas = 0;
  for (let i = 0; i < lista(a).length; ) {
    const p = pantallaEn(lista(a), i)!;
    pantallas++;
    for (const { id } of p.preguntas) {
      const q = questions.find((x) => x.id === id)!;
      if (q.type === "info") continue;
      hechas++;
      a[id] = elige[id] ?? (q.type === "text" ? "x" : q.type === "multi" ? [resolveOptions(q, a).at(-1)!.value] : resolveOptions(q, a)[0].value);
    }
    i = pantallaEn(lista(a), i)!.hasta + 1;
  }
  return { a, pantallas, hechas };
}

const PERSONAS: Record<string, Answers> = {
  "persona sana, para sí": { rol_respondente: "propia_persona", edad: "68", estado_diagnostico_cognitivo: "no", motivo_sin_diagnostico: "prevenir", situaciones_actuales: ["ninguna"], cambios_conductuales: ["ninguno"] },
  "familiar, olvidos": { rol_respondente: "familiar", edad: "76", estado_diagnostico_cognitivo: "no", motivo_sin_diagnostico: "cambios", situaciones_actuales: ["animo_bajo", "medicamentos"] },
  "familiar, demencia moderada": { rol_respondente: "familiar", edad: "82", estado_diagnostico_cognitivo: "si", diagnostico_cognitivo_informado: "alzheimer", etapa_demencia_informada: "moderada", situaciones_actuales: ["come_menos", "duerme_mal", "conducta"] },
};

test("largo: el inicio es corto y la semana alcanza para el resto", (t) => {
  for (const [nombre, elige] of Object.entries(PERSONAS)) {
    const inicio = completar({}, preguntasDeInicio, elige);
    const antes = completar({}, applicableQuestions, elige);
    let a = inicio.a;
    let despues = 0;
    for (let q = pendientesDeSemana(a)[0]; q; q = pendientesDeSemana(a)[0]) {
      a = { ...a, [q.id]: elige[q.id] ?? (q.type === "text" ? "x" : q.type === "multi" ? [resolveOptions(q, a).at(-1)!.value] : resolveOptions(q, a)[0].value) };
      despues++;
      assert.ok(despues < 80, "la fila no termina");
    }
    t.diagnostic(`${nombre}: inicio ${inicio.pantallas} pantallas (${inicio.hechas} preguntas); todo junto ${antes.pantallas}; semana ${despues}`);
    assert.ok(inicio.pantallas <= 50, `${nombre}: ${inicio.pantallas}`);
    assert.ok(inicio.a.nombre_participante && preguntasDeInicio(inicio.a).every((q) => q.type === "info" || q.type === "text" || respondida(q, inicio.a)), nombre);
  }
});

test("la muestra de actividad y la bienvenida son las únicas pantallas sin pregunta", () => {
  assert.deepEqual(preguntasDeInicio({}).filter((q) => q.type === "info").map((q) => q.id), ["bienvenida", "muestra_actividad"]);
});

test("cola diaria: tres por día, lo saltado al final y a la segunda no vuelve", () => {
  const a: Answers = { rol_respondente: "familiar", nombre_participante: "Rosa", situaciones_actuales: ["ninguna"] };
  let e = estadoInicial("2027-01-01");
  const [primera, ...resto] = lasDeHoy(a, e);
  assert.equal(resto.length, 2);
  e = trasSaltar(e, primera.id);
  assert.equal(lasDeHoy(a, e).length, 2);
  assert.ok(!lasDeHoy(a, e).some((q) => q.id === primera.id));
  e = trasResponder(trasResponder(e));
  assert.equal(lasDeHoy(a, e).length, 0);
  e = alDia(e, "2027-01-02");
  assert.equal(lasDeHoy(a, e).length, 3);
  e = trasSaltar(e, primera.id);
  assert.ok(!lasDeHoy(a, { ...alDia(e, "2027-01-03"), vistas: -100 }).some((q) => q.id === primera.id));
  assert.ok(todasLasPendientes(a).some((q) => q.id === primera.id), "sigue en el perfil");
});

test("al cerrar el día, primero el ánimo", () => {
  const a: Answers = { rol_respondente: "familiar", situaciones_actuales: ["ninguna"] };
  assert.equal(lasDeHoy(a, estadoInicial("2027-01-01"), true)[0].id, "estado_emocional_actual");
  assert.equal(lasDeHoy(a, estadoInicial("2027-01-01"))[0].id, SEMANA[0]);
});

test("un cuestionario viejo completo no deja casi nada pendiente, y las retiradas respondidas se siguen viendo", () => {
  const { a } = completar({}, applicableQuestions, PERSONAS["familiar, olvidos"]);
  assert.deepEqual(pendientesDeSemana(a).map((q) => q.id), []);
  assert.deepEqual(pendientesDeUso(a).map((q) => q.id), []);
  assert.ok(respuestasPorTema(a).flatMap((g) => g.questions).some((q) => q.id === "salud_general_percibida"));
  assert.ok(!respuestasPorTema({ rol_respondente: "familiar" }).flatMap((g) => g.questions).some((q) => q.id === "salud_general_percibida"));
});

test("sin evaluar: vacío o «No lo sé» no es verde", () => {
  const { a } = completar({}, preguntasDeInicio, PERSONAS["persona sana, para sí"]);
  const p = computeProfiles({ ...a, atencion_funcional: "no_se" });
  assert.notEqual(p.cognitivo, "verde");
  assert.deepEqual(clavesSinRespuesta({ ...a, atencion_funcional: "no_se" }, "cognitivo"), ["atencion_funcional"]);
  assert.equal(sinEvaluar({}).length, 4);
  assert.ok(!clavesSinRespuesta({ movilidad_dentro_casa: "silla_ruedas" }, "fisico").includes("equilibrio_de_pie"));
});

test("opciones múltiples: excluyentes y máximo", () => {
  assert.deepEqual(alternarOpcion(["a"], "ninguna", ["ninguna"]), ["ninguna"]);
  assert.deepEqual(alternarOpcion(["ninguna"], "a", ["ninguna"]), ["a"]);
  assert.deepEqual(alternarOpcion(["a", "b"], "c", [], 2), ["a", "b"]);
  assert.deepEqual(alternarOpcion(["a", "b"], "a", [], 2), ["b"]);
});
