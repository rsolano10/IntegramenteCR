import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fraseSemana, porcionEnPalabras, semanaTablero } from "./tableroNutricion";

describe("tablero de nutrición", () => {
  it("promedia solo los días con datos", () => {
    const s = semanaTablero("2026-12-24", { ingesta: [{ fecha: "2026-12-24", porcion: 100 }, { fecha: "2026-12-24", porcion: 50 }, { fecha: "2026-12-10", porcion: 0 }], agua: [{ fecha: "2026-12-23", vasos: 6 }, { fecha: "2026-12-22", vasos: 0 }] }, null);
    assert.equal(s.dias.length, 7);
    assert.equal(s.porcion, 75);
    assert.equal(s.vasos, 6);
    assert.equal(fraseSemana(s, false), "Comió casi todo de lo servido y tomó unos 6 vasos de agua por día.");
  });
  it("sin datos no inventa", () => {
    assert.equal(fraseSemana(semanaTablero("2026-12-24", { ingesta: [], agua: [] }, null), true), null);
  });
  it("las porciones se dicen en palabras", () => {
    assert.deepEqual([100, 75, 50, 25, 0].map(porcionEnPalabras), ["todo", "casi todo", "la mitad", "un cuarto", "casi nada"]);
  });
});
