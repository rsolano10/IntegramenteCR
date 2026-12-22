import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { tituloDeRuta } from "./tituloPagina";

describe("título de cada pantalla", () => {
  it("cada pantalla con sesión tiene su nombre", () => {
    assert.equal(tituloDeRuta("/app/hoy"), "Hoy · IntegraMente en Casa");
    assert.equal(tituloDeRuta("/app/plan"), "Mi semana · IntegraMente en Casa");
    assert.equal(tituloDeRuta("/app/hoy/actividad/abc/pasos"), "Actividad · IntegraMente en Casa");
    assert.equal(tituloDeRuta("/app/hoy/extras"), "Actividades extra · IntegraMente en Casa");
    assert.equal(tituloDeRuta("/app/participante/hoy"), "Hoy · IntegraMente en Casa");
    assert.equal(tituloDeRuta("/app/participante/ayuda"), "Necesito ayuda · IntegraMente en Casa");
  });
  it("el inicio y lo desconocido conservan el título del sitio", () => {
    assert.equal(tituloDeRuta("/"), "IntegraMente en Casa · Estimulación cognitiva en el hogar");
    assert.equal(tituloDeRuta("/otra"), "IntegraMente en Casa · Estimulación cognitiva en el hogar");
  });
});

describe("clínica", () => {
  it("cada pantalla de la clínica tiene su título", () => {
  assert.equal(tituloDeRuta("/app/profesional/usuarios"), "Usuarios · Clínica · IntegraMente en Casa");
  assert.equal(tituloDeRuta("/app/profesional/paciente/abc"), "Ficha del paciente · Clínica · IntegraMente en Casa");
  assert.equal(tituloDeRuta("/app/profesional/otra"), "Clínica · IntegraMente en Casa");
});
});
