import { test } from "node:test";
import assert from "node:assert/strict";
import { esHoyDelMenu, sumarIngredientes } from "./cocina";

test("suma lo escrito, separado por comas o «y», sin repetir", () => {
  assert.deepEqual(sumarIngredientes(["Huevos"], "huevos, ayote y  sopa de pollo."), ["Huevos", "Ayote", "Sopa de pollo"]);
  assert.deepEqual(sumarIngredientes([], "  , ,"), []);
  assert.deepEqual(sumarIngredientes([], "PLÁTANO MADURO"), ["Plátano maduro"]);
  // «y» solo separa como palabra.
  assert.deepEqual(sumarIngredientes([], "yuca"), ["Yuca"]);
});

test("hasta 30 ingredientes, como acepta el servidor", () => {
  assert.equal(sumarIngredientes([], Array.from({ length: 50 }, (_, i) => `cosa ${i}`).join(",")).length, 30);
});

test("el día de hoy, solo en la semana del menú", () => {
  const jueves = new Date(2026, 11, 24, 9);
  assert.equal(esHoyDelMenu("2026-12-21", "Jueves", jueves), true);
  assert.equal(esHoyDelMenu("2026-12-21", "Viernes", jueves), false);
  assert.equal(esHoyDelMenu("2026-12-14", "Jueves", jueves), false);
});
