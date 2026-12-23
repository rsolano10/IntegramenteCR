import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { acompana, alturaBrazos, momento, RESPIRACION } from "./respiracion";
import { CUMPLE, poseDe } from "./simon/poseDe";

describe("Respirá con Clara", () => {
  it("cada ciclo sube y baja, y termina después de los ciclos", () => {
    const s = RESPIRACION.segundosCiclo;
    assert.equal(momento(0).apertura, 0);
    assert.equal(momento(s * 0.25).parte, "sube");
    assert.ok(Math.abs(momento(s * 0.5).apertura - 1) < 1e-9);
    assert.equal(momento(s * 0.75).parte, "baja");
    assert.equal(momento(s * 1.25).ciclo, 1);
    assert.equal(momento(s * RESPIRACION.ciclos).terminado, true);
    assert.equal(momento(s * RESPIRACION.ciclos - 0.1).terminado, false);
  });

  it("la altura de los brazos va de los muslos (0) a arriba (1)", () => {
    const reposo = alturaBrazos(poseDe())!;
    const arriba = alturaBrazos(poseDe(CUMPLE.bothArmsUp))!;
    assert.ok(reposo < 0.15, String(reposo));
    assert.ok(arriba > 0.9, String(arriba));
    assert.equal(alturaBrazos(null), null);
  });

  it("acompaña con holgura y nunca sin ver a la persona", () => {
    assert.equal(acompana(0.9, 1), true);
    assert.equal(acompana(0.1, 1), false);
    assert.equal(acompana(null, 0), false);
  });
});
