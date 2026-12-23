import { test } from "node:test";
import assert from "node:assert/strict";
import { INSTRUMENTOS, tendencia } from "./instrumentos.ts";

const todas = (id: keyof typeof INSTRUMENTOS, v: string) => Object.fromEntries(INSTRUMENTOS[id].items.map((i) => [i.id, v]));

test("IQCODE: promedio de 16, con hasta 3 «No sabe»", () => {
  assert.equal(INSTRUMENTOS.iqcode16.puntuar(todas("iqcode16", "3"))?.puntaje, 3);
  assert.equal(INSTRUMENTOS.iqcode16.puntuar(todas("iqcode16", "5"))?.alerta, true);
  const r = { ...todas("iqcode16", "4"), q1: "ns", q2: "ns", q3: "ns" };
  assert.equal(INSTRUMENTOS.iqcode16.puntuar(r)?.puntaje, 4);
  assert.equal(INSTRUMENTOS.iqcode16.puntuar({ ...r, q4: "ns" }), null);
  assert.equal(INSTRUMENTOS.iqcode16.puntuar({ q1: "3" }), null);
});

test("Lawton: 0 a 8", () => {
  assert.equal(INSTRUMENTOS.lawton.puntuar(todas("lawton", "a"))?.puntaje, 8);
  const r = { ...todas("lawton", "a"), compras: "b", dinero: "c" };
  assert.equal(INSTRUMENTOS.lawton.puntuar(r)?.puntaje, 6);
});

test("GDS-15: suma las respuestas depresivas (5 ítems invertidos)", () => {
  assert.equal(INSTRUMENTOS.gds15.puntuar(todas("gds15", "si"))?.puntaje, 10);
  assert.equal(INSTRUMENTOS.gds15.puntuar(todas("gds15", "no"))?.puntaje, 5);
  assert.equal(INSTRUMENTOS.gds15.puntuar(todas("gds15", "no"))?.alerta, true);
});

test("CDR y FAST dan la etapa", () => {
  assert.equal(INSTRUMENTOS.cdr.etapaDe!(0.5), "dcl");
  assert.equal(INSTRUMENTOS.cdr.etapaDe!(2), "moderada");
  assert.equal(INSTRUMENTOS.gds_fast.etapaDe!(4), "leve");
  assert.equal(INSTRUMENTOS.cdr.puntuar({ global: "1" })?.puntaje, 1);
});

test("tendencia: en Lawton bajar es peor; en IQCODE y GDS, subir", () => {
  assert.equal(tendencia("lawton", 8, 6), "peor");
  assert.equal(tendencia("iqcode16", 3.1, 3.5), "peor");
  assert.equal(tendencia("gds15", 9, 4), "mejor");
  assert.equal(tendencia("gds15", 4, 5), "igual");
});
