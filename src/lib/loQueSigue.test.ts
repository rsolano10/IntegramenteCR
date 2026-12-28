import { test } from "node:test";
import assert from "node:assert/strict";
import { loQueSigue } from "./loQueSigue.ts";

const ultima = (revisada: boolean) => ({ rango: "20 al 26 de diciembre", revisada });

test("sin actividades hoy: armar va antes que revisar", () => {
  const s = loQueSigue({ ultima: ultima(false), enCursoHasta: null, proximaPublicada: false });
  assert.equal(s.paso, "armar");
  assert.equal(s.urgente, true);
  assert.match(s.detalle, /revisar la semana del 20 al 26/);
});

test("con semana en curso: primero revisar, después armar", () => {
  const s = loQueSigue({ ultima: ultima(false), enCursoHasta: "2 de enero", proximaPublicada: false });
  assert.equal(s.paso, "revisar");
  assert.match(s.detalle, /Después, armar/);
  assert.equal(loQueSigue({ ultima: ultima(true), enCursoHasta: "2 de enero", proximaPublicada: false }).paso, "armar");
  assert.equal(loQueSigue({ ultima: null, enCursoHasta: "2 de enero", proximaPublicada: false }).paso, "armar");
});

test("con la próxima publicada: solo queda revisar, o nada", () => {
  assert.equal(loQueSigue({ ultima: ultima(false), enCursoHasta: "2 de enero", proximaPublicada: true }).paso, "revisar");
  assert.equal(loQueSigue({ ultima: ultima(false), enCursoHasta: null, proximaPublicada: true }).paso, "revisar");
  assert.equal(loQueSigue({ ultima: ultima(true), enCursoHasta: null, proximaPublicada: true }).paso, "nada");
  assert.equal(loQueSigue({ ultima: ultima(true), enCursoHasta: "2 de enero", proximaPublicada: true }).paso, "nada");
});
