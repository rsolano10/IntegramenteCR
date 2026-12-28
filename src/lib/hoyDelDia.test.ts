import { test } from "node:test";
import assert from "node:assert/strict";
import { cuentaDelDia, minutosDe, ordenarDelDia, estaRegistrada, partesDeLaSemana, partesDelDia, textoRegistradas } from "./hoyDelDia";
import type { PlanTask } from "./mockData";

test("minutosDe entiende 24 h y a.m./p.m.", () => {
  assert.equal(minutosDe("17:00"), 17 * 60);
  assert.equal(minutosDe("9:05 a.m."), 9 * 60 + 5);
  assert.equal(minutosDe("5:00 p.m."), 17 * 60);
  assert.equal(minutosDe("12:00 p.m."), 12 * 60);
  assert.equal(minutosDe("12:30 a.m."), 30);
  assert.equal(minutosDe("después del almuerzo"), null);
  assert.equal(minutosDe(""), null);
});

const t = (id: string, hora: string, estado: PlanTask["estado"] = "pendiente") => ({ id, hora, titulo: id, tipo: "actividad", estado }) as PlanTask;

test("ordenarDelDia: por hora y lo que no tiene hora al final", () => {
  const orden = ordenarDelDia([t("c", "sin hora"), t("b", "3:00 p.m."), t("a", "8:00 a.m.")]).map((x) => x.id);
  assert.deepEqual(orden, ["a", "b", "c"]);
});

test("estaRegistrada: cualquier resultado registrado", () => {
  assert.ok(estaRegistrada(t("a", "", "realizado")));
  assert.ok(estaRegistrada(t("a", "", "parcial")));
  assert.ok(estaRegistrada(t("a", "", "no")));
  assert.equal(estaRegistrada(t("a", "", "pendiente")), false);
});

test("partesDelDia: lo registrado, la próxima por hora y lo que sigue", () => {
  const p = partesDelDia([t("d", "", "pendiente"), t("c", "4:00 p.m."), t("b", "10:30 a.m."), t("a", "9:00 a.m.", "realizado"), t("n", "8:00 a.m.", "no")]);
  assert.deepEqual(p.registradas.map((x) => x.id), ["n", "a"]);
  assert.equal(p.proxima?.id, "b");
  assert.deepEqual(p.despues.map((x) => x.id), ["c", "d"]);
  assert.equal(partesDelDia([t("a", "9:00", "realizado")]).proxima, null);
});

test("textoRegistradas: «hicieron» solo si todas se hicieron", () => {
  assert.equal(textoRegistradas([t("a", "", "realizado"), t("b", "", "parcial")], false), "Ya hicieron 2 actividades");
  assert.equal(textoRegistradas([t("a", "", "realizado"), t("b", "", "no")], true), "Ya contaste cómo te fue en 2");
});

test("partesDeLaSemana: pasados, hoy y los que siguen, por fecha real", () => {
  const d = (dia: string, isToday = false) => ({ dia, isToday });
  const fechas = new Map([["Lunes", new Date(2026, 11, 28)], ["Martes", new Date(2026, 11, 29)], ["Miércoles", new Date(2026, 11, 30)]]);
  const dias = [d("Lunes"), d("Martes", true), d("Miércoles")];
  const p = partesDeLaSemana(dias, fechas, new Date(2026, 11, 29));
  assert.deepEqual([p.pasados.map((x) => x.dia), p.hoy?.dia, p.siguen.map((x) => x.dia)], [["Lunes"], "Martes", ["Miércoles"]]);
  // Sin actividades hoy, y sin la fecha de inicio.
  assert.equal(partesDeLaSemana([d("Lunes"), d("Miércoles")], fechas, new Date(2026, 11, 29)).hoy, null);
  assert.equal(partesDeLaSemana([d("Lunes")], new Map(), new Date(2026, 11, 29)).siguen.length, 1);
});

test("cuentaDelDia", () => {
  assert.equal(cuentaDelDia([t("a", ""), t("b", "")], false), "2 actividades");
  assert.equal(cuentaDelDia([t("a", "")], false), "1 actividad");
  assert.equal(cuentaDelDia([t("a", "", "realizado"), t("b", "", "no")], true), "1 de 2 hechas");
  assert.equal(cuentaDelDia([t("a", "", "realizado")], true), "Hecha");
});
