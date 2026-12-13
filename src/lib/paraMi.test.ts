import { test } from "node:test";
import assert from "node:assert/strict";
import { esParaMi, paraSegunRespuesta } from "./paraMi";

test("la cuenta de participante siempre es para sí misma", () => {
  assert.equal(esParaMi({ rolCuenta: "paciente", rolRespondente: "familiar" }), true);
});

test("la respuesta del cuestionario manda sobre lo elegido al registrarse", () => {
  assert.equal(esParaMi({ rolCuenta: "familiar", paraCuenta: "ser-querido", rolRespondente: "propia_persona" }), true);
  assert.equal(esParaMi({ rolCuenta: "familiar", paraCuenta: "mi", rolRespondente: "cuidador" }), false);
});

test("sin cuestionario, vale lo elegido al registrarse", () => {
  assert.equal(esParaMi({ rolCuenta: "familiar", paraCuenta: "mi" }), true);
  assert.equal(esParaMi({ rolCuenta: "familiar" }), false);
});

test("la cuenta guarda «mi» solo si responde para sí misma", () => {
  assert.equal(paraSegunRespuesta("propia_persona"), "mi");
  assert.equal(paraSegunRespuesta("otra_persona"), "ser-querido");
});
