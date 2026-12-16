import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTA_GUIONES, conNombre, mapaDe, nombrePila } from "./index";

test("nombrePila: el primer nombre, con mayúscula", () => {
  assert.equal(nombrePila("ana maría solís"), "Ana");
  assert.equal(nombrePila("  "), null);
  assert.equal(nombrePila(null), null);
});

test("conNombre: «tu familiar» pasa a ser el nombre, en todo el guion", () => {
  for (const g of LISTA_GUIONES) {
    const h = conNombre(g, "Ana");
    const todo = JSON.stringify(h) + JSON.stringify(mapaDe(h));
    assert.doesNotMatch(todo, /\b[Tt]u familiar\b(?!es)/, g.codigo);
  }
  const g = LISTA_GUIONES.find((x) => JSON.stringify(x).includes("tu familiar"))!;
  assert.ok(JSON.stringify(conNombre(g, "ana")).includes("Ana"));
});

test("conNombre: sin nombre, el guion queda igual", () => {
  const g = LISTA_GUIONES[0];
  assert.equal(conNombre(g, null), g);
});
