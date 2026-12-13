import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoDeCarga, type PartesCarga } from "./estadoCarga";

const base: PartesCarga = { pacientePendiente: false, pacienteError: false, hayPaciente: true, datosPendientes: false, datosError: false, hayDatos: false };

test("sin paciente todavía es cargando, no vacío (la consulta del plan está apagada)", () => {
  assert.equal(estadoDeCarga({ ...base, pacientePendiente: true, hayPaciente: false }), "cargando");
});

test("con paciente y el plan en camino, cargando", () => {
  assert.equal(estadoDeCarga({ ...base, datosPendientes: true }), "cargando");
});

test("el vacío solo cuando el servidor respondió", () => {
  assert.equal(estadoDeCarga(base), "listo");
  assert.equal(estadoDeCarga({ ...base, hayPaciente: false }), "listo");
});

test("un error se muestra como error, con datos previos se siguen mostrando", () => {
  assert.equal(estadoDeCarga({ ...base, datosError: true }), "error");
  assert.equal(estadoDeCarga({ ...base, pacienteError: true, hayPaciente: false }), "error");
  assert.equal(estadoDeCarga({ ...base, datosError: true, hayDatos: true }), "listo");
});
