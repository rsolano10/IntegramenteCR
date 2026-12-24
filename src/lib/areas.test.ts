import { test } from "node:test";
import assert from "node:assert/strict";
import { areaDeRuta, rutaNutricion } from "./areas";

test("el área sale de la ruta; todo lo demás es Estimulación cognitiva", () => {
  assert.equal(areaDeRuta("/app/nutricion/menu"), "nutricion");
  assert.equal(areaDeRuta("/app/participante/nutricion"), "nutricion");
  assert.equal(areaDeRuta(rutaNutricion("ayuda", true)), "nutricion");
  for (const r of ["/app/hoy", "/app/herramientas", "/app/cuenta", "/app/nutricionista", "/app/profesional/paciente/x"]) assert.equal(areaDeRuta(r), "cognitiva");
});
