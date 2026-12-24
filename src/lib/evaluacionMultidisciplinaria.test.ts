import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeProfiles } from "./clinicalEngine";
import { NIVELES_ESFUERZO, textoEsfuerzo } from "./esfuerzo";
import { INSTRUMENTOS, formatoPuntaje, tendencia } from "./instrumentos";
import { questions, type Answers } from "./onboardingSchema";
import { notasSaludDiaria } from "./saludDiaria";

const sql = readFileSync(new URL("../../supabase/migrations/20261227000000_evaluacion_multidisciplinaria.sql", import.meta.url), "utf8");
const q = (id: string) => questions.find((x) => x.id === id)!;

test("orina, alcohol y manejo: se preguntan a todos y no mueven semáforos", () => {
  for (const id of ["control_orina", "consumo_alcohol", "conduce_vehiculo", "posibles_signos_baja_hidratacion"]) assert.equal(q(id).applicable?.({}) ?? true, true, id);
  const peor: Answers = { control_orina: "con_frecuencia", consumo_alcohol: "todos_dias", conduce_vehiculo: "si_con_cambios" };
  assert.deepEqual(computeProfiles(peor), computeProfiles({}));
  assert.equal(notasSaludDiaria(peor).length, 3);
  assert.deepEqual(notasSaludDiaria({ control_orina: "no", consumo_alcohol: "ocasional", conduce_vehiculo: "si_sin_cambios" }), []);
});

test("prueba de la silla: los cortes de la hoja STEADI de los CDC", () => {
  const p = (edad: string, sexo: string, veces: string) => INSTRUMENTOS.silla30.puntuar({ edad, sexo, veces });
  // «< 14» es riesgo; 14 ya no.
  const cortes: [string, number, number][] = [["60", 14, 12], ["65", 12, 11], ["70", 12, 10], ["75", 11, 10], ["80", 10, 9], ["85", 8, 8], ["90", 7, 4]];
  for (const [edad, h, m] of cortes) {
    assert.equal(p(edad, "hombre", String(h - 1))!.alerta, true);
    assert.equal(p(edad, "hombre", String(h))!.alerta, false);
    assert.equal(p(edad, "mujer", String(m - 1))!.alerta, true);
    assert.equal(p(edad, "mujer", String(m))!.alerta, false);
  }
  assert.match(p("otra", "mujer", "9")!.resultado, /60 a 94/);
  for (const v of ["", "-1", "3.5", "61", "abc"]) assert.equal(p("70", "mujer", v), null, v);
  assert.equal(tendencia("silla30", 12, 9), "peor");
  assert.equal(tendencia("silla30", 9, 12), "mejor");
  assert.equal(tendencia("silla30", 9, 10), "igual");
  assert.equal(formatoPuntaje("silla30", 1), "1 vez");
});

test("esfuerzo: los mismos valores que acepta el servidor", () => {
  assert.ok(sql.includes(`check (esfuerzo_percibido in (${NIVELES_ESFUERZO.map((n) => `'${n.valor}'`).join(", ")}))`));
  assert.equal(textoEsfuerzo("no_podia"), "no podía conversar");
  assert.equal(textoEsfuerzo(null), null);
});

test("fuentes: cada una con DOI, alcance y su límite escrito", () => {
  const f = readFileSync(new URL("../../supabase/migrations/20261227010000_fuentes_actividades.sql", import.meta.url), "utf8");
  const filas = [...f.matchAll(/^ {2}\('([A-Z]{3}-\d{3})', '(.*)'::jsonb\),?$/gm)];
  assert.equal(filas.length, 119);
  for (const [, codigo, json] of filas)
    for (const x of JSON.parse(json.replaceAll("''", "'"))) {
      assert.match(x.url, /^https:\/\/doi\.org\/10\./, codigo);
      assert.ok(["directa", "general"].includes(x.alcance) && x.nota && x.cita && !x.revisada_en, codigo);
    }
});
