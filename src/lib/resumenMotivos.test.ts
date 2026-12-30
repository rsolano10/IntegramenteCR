import assert from "node:assert/strict";
import { test } from "node:test";
import { resumenMotivos } from "./resumenMotivos";

test("pendientes clínicos: avisos primero, lo que falta en una línea", () => {
  assert.equal(
    resumenMotivos([
      { tipo: "etapa_sin_confirmar", texto: "La etapa es la que informó la familia: falta confirmarla (CDR o GDS/FAST)." },
      { tipo: "nutricion_peso", texto: "Tiene riesgo nutricional y todavía no hay peso anotado." },
      { tipo: "nutricion_indicacion", texto: "La familia contó una alergia." },
    ]),
    "Alergia o indicación de alimentación sin confirmar. Falta: confirmar la etapa · peso",
  );
});

test("pendientes clínicos: no se pierden la advertencia de seguridad, la baja de peso ni la fecha", () => {
  assert.match(resumenMotivos([{ tipo: "silla30", texto: "Falta la prueba de la silla (30 segundos). La ruta física está en rojo: valorá antes si es seguro hacerla." }]), /valorá si es seguro/);
  assert.equal(resumenMotivos([{ tipo: "nutricion_peso", texto: "Bajó 3 kg en un mes." }]), "Bajó 3 kg en un mes.");
  assert.equal(resumenMotivos([{ tipo: "silla30", texto: "Toca repetir la prueba de la silla (la última fue el 01/09/2026)." }]), "Toca repetir la prueba de la silla (la última fue el 01/09/2026).");
});
