import { test } from "node:test";
import assert from "node:assert/strict";
import { esRutaDeLaCuenta } from "./rutasCuenta";

test("el menú de la cuenta abre sin terminar el cuestionario", () => {
  for (const r of ["/app/cuenta", "/app/cuenta/", "/app/contacto", "/app/mis-datos", "/app/mis-datos/informe"]) assert.equal(esRutaDeLaCuenta(r), true, r);
});

test("lo que necesita a la persona registrada sigue pasando por el cuestionario", () => {
  for (const r of ["/app/hoy", "/app/plan", "/app/cuenta/persona", "/app/cuenta/programa", "/app/contactos", "/app/mis-datosx"]) assert.equal(esRutaDeLaCuenta(r), false, r);
});
