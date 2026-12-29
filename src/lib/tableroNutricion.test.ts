import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fraseResumen, porcionEnPalabras, semanaTablero } from "./tableroNutricion";

describe("tablero de nutrición", () => {
  it("promedia solo los días con datos", () => {
    const s = semanaTablero("2026-12-24", { ingesta: [{ fecha: "2026-12-24", porcion: 100 }, { fecha: "2026-12-24", porcion: 50 }, { fecha: "2026-12-10", porcion: 0 }], agua: [{ fecha: "2026-12-23", vasos: 6 }, { fecha: "2026-12-22", vasos: 0 }] }, null);
    assert.equal(s.dias.length, 7);
    assert.equal(s.porcion, 75);
    assert.equal(s.vasos, 6);
  });
  it("la frase del resumen: la corta aprobada, o la primera oración", () => {
    assert.equal(fraseResumen({ frase: "El músculo se mantiene.", estado: "Otra cosa." }), "El músculo se mantiene.");
    assert.equal(fraseResumen({ estado: "Pesa 62.5 kg y come bien. El agua va bien." }), "Pesa 62.5 kg y come bien.");
    assert.equal(fraseResumen({ frase: " ", estado: "Sin punto" }), "Sin punto");
    assert.equal(fraseResumen(null), null);
  });
  it("las porciones se dicen en palabras", () => {
    assert.deepEqual([100, 75, 50, 25, 0].map(porcionEnPalabras), ["todo", "casi todo", "la mitad", "un cuarto", "casi nada"]);
  });
});
