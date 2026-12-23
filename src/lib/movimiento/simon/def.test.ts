import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { configCasa, SIMON_DEF } from "./def";

describe("rango de dificultad en casa", () => {
  it("por defecto puede bajar hasta suave y no sube", () => {
    const c = configCasa({ nivel: "medio" });
    assert.deepEqual([c.nivelMin, c.nivel, c.nivelMax, c.subirEnCasa], [1, 2, 2, false]);
  });
  it("los recursos viejos con «sumar movimientos nuevos» suben hasta retador", () => {
    const c = configCasa({ nivel: "suave", subirEnCasa: true });
    assert.equal(c.nivelMax, 3);
    assert.equal(c.subirEnCasa, true);
  });
  it("el rango nunca deja afuera el nivel de inicio", () => {
    const c = configCasa({ nivel: "medio", nivelMin: "retador", nivelMax: "suave" });
    assert.deepEqual([c.nivelMin, c.nivelMax], [2, 2]);
  });
  it("el resumen dice si la dificultad se ajusta", () => {
    assert.match(SIMON_DEF.resumen({ nivel: "suave", nivelMax: "retador" }), /se ajusta de suave a retador/);
    assert.doesNotMatch(SIMON_DEF.resumen({ nivel: "suave" }), /se ajusta/);
  });
});
