import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularResumen, cuantoSemana, titularSemana, type TareaResumen } from "./resumenSemana.ts";

const t = (dia: string, estado: string, modulo: string | null = "cognicion"): TareaResumen => ({ titulo: `${dia}-${estado}`, estado, dia, modulo });

test("cuenta hechas, con ayuda y días activos (sin rachas)", () => {
  const r = calcularResumen([
    t("Domingo", "realizado"),
    t("Lunes", "parcial", "nutricion"),
    t("Martes", "no"),
    t("Miércoles", "realizado"),
    t("Jueves", "realizado", "gerontogimnasia"),
    t("Viernes", "realizado"),
    t("Sábado", "futuro"),
  ]);
  assert.equal(r.total, 6);
  assert.equal(r.hechas, 4);
  assert.equal(r.conAyuda, 1);
  assert.equal(r.logradas, 5);
  assert.equal(r.diasActivos, 5);
  assert.equal("racha" in r, false);
  assert.deepEqual(r.porArea[0], { modulo: "cognicion", hechas: 3, total: 4 });
});

test("semana vacía o sin nada hecho no rompe", () => {
  const r = calcularResumen([]);
  assert.equal(r.pct, 0);
  assert.equal(calcularResumen([t("Lunes", "no")]).diasActivos, 0);
});

test("las palabras salen de los números reales", () => {
  assert.equal(cuantoSemana(5, 5), "todas");
  assert.equal(cuantoSemana(4, 5), "casi-todas");
  assert.equal(cuantoSemana(3, 4), "casi-todas");
  assert.equal(cuantoSemana(3, 5), "mitad");
  assert.equal(cuantoSemana(2, 4), "mitad");
  assert.equal(cuantoSemana(1, 5), "algunas");
  assert.equal(cuantoSemana(0, 5), "ninguna");
  assert.equal(cuantoSemana(0, 0), "ninguna");
});

test("5 de 5 nunca dice «casi»", () => {
  const { titulo, frase } = titularSemana(5, 5);
  assert.equal(titulo, "¡Semana redonda!");
  assert.doesNotMatch(frase, /casi/i);
  assert.doesNotMatch(titularSemana(5, 5, true).frase, /casi/i);
});

test("el titular celebra y nunca castiga", () => {
  assert.equal(titularSemana(4, 5).titulo, "¡Qué buena semana!");
  assert.equal(titularSemana(2, 5).titulo, "Un buen comienzo");
  assert.equal(titularSemana(3, 5).titulo, "Cada paso cuenta");
  assert.equal(titularSemana(0, 5).titulo, "Una semana para retomar");
});
