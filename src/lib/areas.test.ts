import { test } from "node:test";
import assert from "node:assert/strict";
import { areaDePantalla, areaDeRuta, rutaNutricion } from "./areas";

test("el área sale de la ruta; todo lo demás es Estimulación cognitiva", () => {
  assert.equal(areaDeRuta("/app/nutricion/menu"), "nutricion");
  assert.equal(areaDeRuta("/app/participante/nutricion"), "nutricion");
  assert.equal(areaDeRuta(rutaNutricion("ayuda", true)), "nutricion");
  for (const r of ["/app/hoy", "/app/herramientas", "/app/cuenta", "/app/nutricionista", "/app/profesional/paciente/x"]) assert.equal(areaDeRuta(r), "cognitiva");
});

test("las pantallas de la cuenta siguen en el área desde donde se abrieron", () => {
  for (const r of ["/app/cuenta", "/app/cuenta/persona", "/app/contacto", "/app/mis-datos", "/app/perfil/resumen", "/app/herramientas", "/app/participante/herramientas"]) {
    assert.equal(areaDePantalla(r, "nutricion"), "nutricion", r);
    assert.equal(areaDePantalla(r, "cognitiva"), "cognitiva", r);
  }
  assert.equal(areaDePantalla("/app/hoy", "nutricion"), "cognitiva");
  assert.equal(areaDePantalla("/app/perfil/bienvenida", "nutricion"), "cognitiva");
  assert.equal(areaDePantalla("/app/login", "nutricion"), "cognitiva");
  assert.equal(areaDePantalla("/app/nutricion/menu", "cognitiva"), "nutricion");
});
