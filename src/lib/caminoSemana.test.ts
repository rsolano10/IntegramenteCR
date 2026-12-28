import { test } from "node:test";
import assert from "node:assert/strict";
import type { PlanDay, PlanTask } from "./mockData";
import { filasDelCamino, paradasDeLaSemana, resumirDia, tituloDelCamino } from "./caminoSemana";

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

test("las dos filas siempre tienen lugar para la casa", () => {
  assert.deepEqual(filasDelCamino(7), { arriba: 4, columnas: 4 });
  for (let n = 1; n <= 7; n++) {
    const { arriba, columnas } = filasDelCamino(n);
    assert.ok(arriba <= columnas && n - arriba + 1 <= columnas, `${n} días`);
  }
});

test("un día largo se resume sin perder lo que sigue", () => {
  assert.equal(resumirDia(["a", "b", "c", "d"].map((x) => t(x))).recortado, false);
  const r = resumirDia([t("a", "realizado"), t("b", "no"), t("c"), t("d"), t("e"), t("f")]);
  assert.deepEqual([r.juntas.map((x) => x.id), r.grupos.map((g) => g[0]!.id), r.recortado], [["a", "b"], ["c", "d"], true]);
  const una = resumirDia([t("a", "realizado"), t("b"), t("c"), t("d"), t("e")]);
  assert.deepEqual([una.juntas.length, una.grupos.map((g) => g[0]!.id)], [0, ["a", "b", "c"]]);
  assert.equal(resumirDia(["a", "b", "c", "d", "e"].map((x) => t(x, "realizado"))).grupos.length, 3);
});

test("en un teléfono bajo la tarjeta muestra solo la que sigue", () => {
  const r = resumirDia([t("a", "realizado"), t("b"), t("c")], "bajo");
  assert.deepEqual([r.juntas.length, r.grupos.map((g) => g[0]!.id), r.recortado], [0, ["b"], true]);
  assert.equal(resumirDia([t("a")], "bajo").recortado, false);
  assert.deepEqual(resumirDia([t("a", "realizado"), t("b", "realizado")], "bajo").grupos.map((g) => g[0]!.id), ["a"]);
  assert.equal(resumirDia(["a", "b", "c", "d"].map((x) => t(x)), "medio").grupos.length, 3);
});

test("el título sigue la semana y nunca felicita sin nada hecho", () => {
  const s = (hoy: number, hechas: number) => Array.from({ length: 7 }, (_, i) => ({ dia: "x", numero: i, tiempo: i < hoy ? ("paso" as const) : i === hoy ? ("hoy" as const) : ("falta" as const), tasks: [t(String(i), i < hechas ? "realizado" : "futuro")] }));
  assert.equal(tituloDelCamino(s(0, 0), false), "Empieza la semana");
  assert.equal(tituloDelCamino(s(3, 0), false), "Esta semana");
  assert.equal(tituloDelCamino(s(3, 2), true), "Vas avanzando");
  assert.equal(tituloDelCamino(s(6, 2), true), "Llegaste al último día");
  assert.equal(tituloDelCamino(s(6, 7), false), "¡Semana completa!");
});
