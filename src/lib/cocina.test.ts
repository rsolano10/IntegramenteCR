import { test } from "node:test";
import assert from "node:assert/strict";
import { sumarIngredientes } from "./cocina";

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
