import { test } from "node:test";
import assert from "node:assert/strict";
import { sumarDias } from "./menuNutricion";
import { ETAPAS_BROTE, calcularRacha, etapaBrote, fraseBrote } from "./racha";

const HOY = "2026-12-28";
const hace = (...n: number[]) => n.map((x) => sumarDias(HOY, -x));
const seguidos = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => sumarDias(HOY, -(desde + i)));

test("sin nada anotado no hay racha", () => {
  const r = calcularRacha([], HOY);
  assert.deepEqual([r.dias, r.hoy, r.mejor], [0, false, 0]);
  assert.equal(r.semana.length, 7);
  assert.equal(r.semana[6].estado, "pendiente");
});
test("cuenta los días seguidos hasta hoy", () => assert.equal(calcularRacha(hace(0, 1, 2), HOY).dias, 3));
test("hoy sin anotar no corta la racha", () => {
  const r = calcularRacha(hace(1, 2, 3), HOY);
  assert.deepEqual([r.dias, r.hoy], [3, false]);
});
test("un día suelto queda guardado y no suma", () => {
  const r = calcularRacha(hace(0, 1, 3, 4), HOY);
  assert.equal(r.dias, 4);
  assert.equal(r.semana.find((d) => d.fecha === sumarDias(HOY, -2))!.estado, "guardado");
});
test("ayer sin anotar todavía se salva hoy", () => assert.equal(calcularRacha(hace(2, 3), HOY).dias, 2));
test("dos días vacíos seguidos cortan", () => {
  const r = calcularRacha(hace(0, 3, 4, 5), HOY);
  assert.deepEqual([r.dias, r.mejor], [1, 3]);
});
test("solo se guarda un día cada siete", () => {
  assert.equal(calcularRacha(hace(0, 2, 4), HOY).dias, 2);
  assert.equal(calcularRacha([...hace(0), ...seguidos(2, 7), ...hace(9)], HOY).dias, 8);
});
test("una racha larga y las fechas futuras no cuentan", () => {
  const r = calcularRacha([sumarDias(HOY, 1), ...seguidos(0, 64)], HOY);
  assert.deepEqual([r.dias, r.mejor], [65, 65]);
});
test("las etapas van en orden y avanzan", () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 14, 30, 59, 60, 200].map((d) => etapaBrote(d).nivel), [0, 1, 1, 2, 2, 3, 4, 5, 5, 6, 6]);
  for (let i = 1; i < ETAPAS_BROTE.length; i++) assert.ok(ETAPAS_BROTE[i].desde > ETAPAS_BROTE[i - 1].desde);
  assert.equal(etapaBrote(5).faltan, 2);
});
test("la frase nunca reta", () => {
  assert.match(fraseBrote(calcularRacha(hace(1), HOY)), /dormido/);
  assert.match(fraseBrote(calcularRacha(hace(9), HOY)), /descansa/);
  assert.equal(fraseBrote(calcularRacha(hace(0, 1), HOY)), "En 1 día Brote crece y se pone verde.");
});
