import { test } from "node:test";
import assert from "node:assert/strict";
import { problemaEdad, textoEdad } from "./edad";

test("textoEdad no muestra texto que no es una edad", () => {
  assert.equal(textoEdad("78"), "78 años");
  assert.equal(textoEdad("aprox 80"), "Aprox. 80 años");
  assert.equal(textoEdad("Ana"), "Edad sin registrar");
  assert.equal(textoEdad("No lo sé"), "Edad desconocida");
  assert.equal(textoEdad(null), "Edad sin registrar");
});

test("problemaEdad acepta números, aproximados y «No lo sé»", () => {
  assert.equal(problemaEdad("78"), null);
  assert.equal(problemaEdad("unos 80"), null);
  assert.equal(problemaEdad("no sé"), null);
  assert.match(problemaEdad("Ana") ?? "", /números/);
  assert.match(problemaEdad("7") ?? "", /entre 18 y 115/);
  assert.match(problemaEdad("") ?? "", /Escribí la edad/);
  assert.equal(problemaEdad("", { opcional: true }), null);
});
