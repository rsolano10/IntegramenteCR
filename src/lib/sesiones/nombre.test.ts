import { test } from "node:test";
import assert from "node:assert/strict";
import { LISTA_GUIONES, conNombre, mapaDe, nombrePila } from "./index";
import { guionEnSingular } from "./singular";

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

test("conNombre: sin nombre, «la persona que acompañás» (no siempre es un familiar)", () => {
  assert.equal(conNombre("Antes de llamar a tu familiar", null), "Antes de llamar a la persona que acompañás");
  assert.equal(conNombre("Tu familiar elige.", " "), "La persona que acompañás elige.");
  for (const g of LISTA_GUIONES) {
    const h = conNombre(g, null);
    assert.doesNotMatch(JSON.stringify(h) + JSON.stringify(mapaDe(h)), /\b[Tt]u familiar\b(?!es)/, g.codigo);
  }
});

test("voz de la propia persona: ninguna actividad le habla de «tu familiar»", () => {
  for (const g of LISTA_GUIONES) {
    const h = guionEnSingular(g);
    assert.doesNotMatch(JSON.stringify(h) + JSON.stringify(mapaDe(h)), /\b[Tt]u familiar\b(?!es)/, g.codigo);
  }
});

test("Vida diaria en la voz de la persona: nadie «le» recuerda ni «dale»", () => {
  for (const g of LISTA_GUIONES.filter((x) => x.codigo.startsWith("VID"))) {
    const h = guionEnSingular({ ...g, ayuda: [], ayudaPorEtapa: {} });
    const t = JSON.stringify([h.frase, h.mapa, h.escenas.map((e) => ({ ...e, si: undefined, ...(e.tipo === "elegir" ? { opciones: e.opciones.map((o) => o.texto) } : {}) }))]);
    assert.doesNotMatch(t, /\b([Dd]ecile|[Qq]uedate|[Rr]ecordarle|[Qq]ue haga|[Dd]ale|juntos|necesita|[Mm]arcan|[Ss]iguen)\b/, g.codigo);
  }
});
