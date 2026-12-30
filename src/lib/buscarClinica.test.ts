import test from "node:test";
import assert from "node:assert/strict";
import { buscar, type Hallazgo } from "./buscarClinica";

const h = (titulo: string, detalle = ""): Hallazgo => ({ tipo: "Familia", id: titulo, titulo, detalle, url: "/" });
const todo = [h("Rosa María"), h("María Pérez"), h("Ejercicio de brazos", "GER-031"), h("Camarera")];

test("sin tildes, lo que empieza igual primero", () => {
  assert.deepEqual(buscar(todo, "maria").map((x) => x.titulo), ["María Pérez", "Rosa María"]);
});
test("busca en el detalle y exige todas las palabras", () => {
  assert.deepEqual(buscar(todo, "ger-031").map((x) => x.titulo), ["Ejercicio de brazos"]);
  assert.equal(buscar(todo, "maria zzz").length, 0);
});
test("con menos de dos letras no busca", () => assert.equal(buscar(todo, "m").length, 0));
