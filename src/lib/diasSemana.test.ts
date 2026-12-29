import { test } from "node:test";
import assert from "node:assert/strict";
import type { PlanDay, PlanTask } from "./mockData";
import { paradasDeLaSemana, resumirDia, tituloDeLaSemana } from "./diasSemana";

const t = (id: string, estado = "futuro") => ({ id, titulo: `Actividad ${id}`, hora: "", estado }) as unknown as PlanTask;
const dia = (d: string, tasks: PlanTask[], isToday = false) => ({ dia: d, tasks, isToday }) as unknown as PlanDay;

test("la semana normal va de domingo a sábado, con los días sin actividades", () => {
  const p = paradasDeLaSemana([dia("Lunes", [t("a")])], new Date(2026, 11, 27).toISOString(), new Date(2026, 11, 29));
  assert.deepEqual(p.map((x) => x.dia), ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]);
  assert.deepEqual(p.map((x) => x.numero), [27, 28, 29, 30, 31, 1, 2]);
  assert.deepEqual(p.map((x) => x.tiempo), ["paso", "paso", "hoy", "falta", "falta", "falta", "falta"]);
  assert.equal(p[0]!.tasks.length, 0);
  assert.equal(p[1]!.tasks.length, 1);
});

test("una semana que empieza a mitad tiene menos paradas; sin fecha, los días del plan", () => {
  assert.deepEqual(paradasDeLaSemana([], new Date(2026, 11, 31).toISOString(), new Date(2026, 11, 31)).map((x) => x.dia), ["Jueves", "Viernes", "Sábado", "Domingo"]);
  assert.deepEqual(paradasDeLaSemana([dia("Lunes", [t("a")], true), dia("Martes", [])], null, new Date()).map((x) => [x.dia, x.numero, x.tiempo]), [["Lunes", null, "hoy"]]);
});

test("un día largo se resume sin perder lo que sigue", () => {
  assert.equal(resumirDia(["a", "b", "c", "d"].map((x) => t(x))).recortado, false);
  const r = resumirDia([t("a", "realizado"), t("b", "no"), t("c"), t("d"), t("e"), t("f")]);
  assert.deepEqual([r.juntas.map((x) => x.id), r.grupos.map((g) => g[0]!.id), r.recortado], [["a", "b"], ["c", "d"], true]);
  const una = resumirDia([t("a", "realizado"), t("b"), t("c"), t("d"), t("e")]);
  assert.deepEqual([una.juntas.length, una.grupos.map((g) => g[0]!.id)], [0, ["a", "b", "c"]]);
  assert.equal(resumirDia(["a", "b", "c", "d", "e"].map((x) => t(x, "realizado"))).grupos.length, 3);
});

test("el título dice qué semana es y felicita solo con todo hecho", () => {
  const s = (hechas: number) => ["Domingo", "Lunes", "Martes"].map((d, i) => ({ dia: d, numero: 27 + i, tiempo: "falta" as const, tasks: [t(d, i < hechas ? "realizado" : "futuro")] }));
  assert.equal(tituloDeLaSemana(s(0)), "Del domingo 27 al martes 29");
  assert.equal(tituloDeLaSemana(s(3)), "¡Semana completa!");
  assert.equal(tituloDeLaSemana(s(0).map((p) => ({ ...p, numero: null }))), "Esta semana");
  assert.equal(tituloDeLaSemana(s(0).slice(0, 1)), "Esta semana");
});
