import { test } from "node:test";
import assert from "node:assert/strict";
import { etiquetaAtras } from "./volverEncabezado";

test("el botón dice «Atrás» y la etiqueta accesible, a dónde lleva", () => {
  assert.equal(etiquetaAtras("Volver a Hoy"), "Atrás, a Hoy");
  assert.equal(etiquetaAtras("Volver a las actividades extra"), "Atrás, a las actividades extra");
  assert.equal(etiquetaAtras("Volver"), "Atrás");
});
