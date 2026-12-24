import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { diaDelMenu, diasSinComidas, lunesDe, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, tieneComidas } from "./menuNutricion";

describe("menú de la semana", () => {
  it("lee los menús viejos, de una línea por comida", () => {
    const c = normalizarMenu({ dias: [{ dia: "Lunes", desayuno: "Avena", almuerzo: "Pollo", cena: "Sopa", merienda: "Fruta" }], compras: ["avena", ""] });
    assert.equal(c.dias.length, 7);
    assert.deepEqual(c.dias[0].comidas.desayuno, [{ nombre: "Avena" }]);
    assert.deepEqual(c.dias[0].comidas.merienda_tarde, [{ nombre: "Fruta" }]);
    assert.deepEqual(c.compras, ["avena"]);
    assert.equal(diasSinComidas(c).length, 6);
  });
  it("conserva opciones y porciones, y descarta las vacías", () => {
    const c = normalizarMenu({ dias: [{ dia: "martes", comidas: { cena: [{ nombre: "Sopa", porcion: "1 taza" }, { nombre: " " }] } }] });
    assert.deepEqual(c.dias[1].comidas.cena, [{ nombre: "Sopa", porcion: "1 taza" }]);
    assert.ok(!tieneComidas(normalizarMenu(null)));
  });
  it("la semana va de lunes a domingo, también al cruzar el año", () => {
    assert.equal(lunesDe("2026-12-27"), "2026-12-21");
    assert.equal(lunesDe("2026-12-21"), "2026-12-21");
    assert.equal(semanaDe("2027-01-01")[0], "2026-12-28");
    assert.equal(sumarDias("2026-12-31", 1), "2027-01-01");
  });
  it("el último menú sigue hasta que haya otro; uno futuro no se adelanta", () => {
    const menus = [{ semana: "2026-12-28" }, { semana: "2026-12-14" }];
    assert.deepEqual(menuPara(menus, "2026-12-24"), { menu: menus[1], sigue: true });
    assert.deepEqual(menuPara(menus, "2026-12-30"), { menu: menus[0], sigue: false });
    assert.equal(menuPara(menus, "2026-12-01"), null);
  });
  it("el día y la comida que tocan", () => {
    assert.equal(diaDelMenu(normalizarMenu({}), "2026-12-24").dia, "Jueves");
    assert.equal(momentoDeLaHora(new Date(2026, 11, 24, 12, 30)), "almuerzo");
    assert.equal(momentoDeLaHora(new Date(2026, 11, 24, 21)), "cena");
  });
});
