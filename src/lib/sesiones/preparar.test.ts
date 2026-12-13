import { test } from "node:test";
import assert from "node:assert/strict";
import { esOpcional } from "./preparar";

const it = (texto: string, opcional?: boolean) => ({ icono: "silla" as const, texto, opcional });

test("lo condicional o alternativo es opcional", () => {
  for (const t of ["Su bastón o andador, si lo usa", "Banda, solo si se la indicaron", "Una mesa firme, si cuesta alcanzar el suelo", "O el calendario del celular", "Silla firme, para la versión sentada", "Una foto del objeto, si ayuda"])
    assert.equal(esOpcional(it(t)), true, t);
});

test("lo demás es necesario", () => {
  for (const t of ["Calzado firme y antideslizante", "Silla firme, sin ruedas", "Buena luz", "Cuchara", "Espacio libre de obstáculos", "Alguien que acompañe toda la actividad", "Dos aros o marcas de colores que no se deslicen"])
    assert.equal(esOpcional(it(t)), false, t);
});

test("el guion puede decidirlo", () => {
  assert.equal(esOpcional(it("Buena luz", true)), true);
  assert.equal(esOpcional(it("Un apoyo firme, si lo necesita", false)), false);
});
