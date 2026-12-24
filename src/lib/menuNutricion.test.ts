import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NO_COMIO, estadoDelDia, diaDelMenu, diasSinComidas, lunesDe, menuPara, momentoDeLaHora, normalizarMenu, semanaDe, sumarDias, tieneComidas } from "./menuNutricion";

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

describe("el día completo", () => {
  const menus = [{ semana: "2026-12-21", contenido: { dias: [{ dia: "Jueves", comidas: { desayuno: ["Avena"], merienda_manana: ["Papaya"], cena: ["Sopa"] } }] } }];
  const marcar = (...ms: [string, string][]) => ms.map(([momento, opcion]) => ({ fecha: "2026-12-24", momento: momento as "cena", opcion }));
  const nada = { ingesta: [], agua: [] };
  it("sin menú ese día no se pide nada", () => {
    assert.equal(estadoDelDia(menus, { elecciones: [], ...nada }, "2026-12-25").estado, "sin_menu");
    assert.equal(estadoDelDia([], { elecciones: [], ...nada }, "2026-12-24").estado, "sin_menu");
  });
  it("se completa con todas las comidas marcadas, y se evalúa con cuánto comió", () => {
    assert.equal(estadoDelDia(menus, { elecciones: marcar(["desayuno", "Avena"], ["cena", "Sopa"]), ...nada }, "2026-12-24").estado, "faltan");
    const elecciones = marcar(["desayuno", "Avena"], ["merienda_manana", NO_COMIO], ["cena", "Pizza"]);
    const d = estadoDelDia(menus, { elecciones, ...nada }, "2026-12-24");
    assert.equal(d.estado, "completo");
    assert.deepEqual(d.aEvaluar, ["desayuno", "cena"]);
    const ingesta = [{ fecha: "2026-12-24", comida: "desayuno" }, { fecha: "2026-12-24", comida: "cena" }];
    assert.equal(estadoDelDia(menus, { elecciones, agua: [], ingesta }, "2026-12-24").estado, "evaluado");
  });
  it("lo que no comió no se pregunta", () => {
    const elecciones = marcar(["desayuno", NO_COMIO], ["merienda_manana", "Papaya"], ["cena", "Sopa"]);
    assert.deepEqual(estadoDelDia(menus, { elecciones, ...nada }, "2026-12-24").aEvaluar, ["cena"]);
  });
});
