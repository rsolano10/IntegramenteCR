import { test } from "node:test";
import assert from "node:assert/strict";
import { avisosDe } from "./avisosCuenta";
import type { MyPatient } from "./useMyPatient";

const base = { id: "p1", tiene_plan_visible: true, demo_fin: null } as unknown as MyPatient;
const con = (o: Partial<MyPatient>) => ({ ...base, ...o }) as MyPatient;
const enDias = (n: number) => new Date(Date.now() + n * 86_400_000 - 60_000).toISOString();

test("sin persona o con la cuenta activa, no hay avisos", () => {
  assert.deepEqual(avisosDe(null), []);
  assert.deepEqual(avisosDe(con({ estado_cuenta: "activa" })), []);
});

test("la revisión solo avisa con el plan de bienvenida a la vista", () => {
  assert.equal(avisosDe(con({ estado_cuenta: "pendiente_aprobacion" }))[0].tipo, "revision");
  assert.deepEqual(avisosDe(con({ estado_cuenta: "pendiente_aprobacion", tiene_plan_visible: false })), []);
});

test("la semana gratis cuenta los días y cambia de clave con el número", () => {
  const siete = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(7) }))[0];
  const seis = avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(6) }))[0];
  assert.equal(siete.titulo, "Semana gratis: te quedan 7 días");
  assert.notEqual(siete.clave, seis.clave);
  assert.equal(avisosDe(con({ estado_cuenta: "en_demo", demo_fin: enDias(1) }))[0].titulo, "Semana gratis: último día");
});

test("fin de la prueba", () => {
  assert.equal(avisosDe(con({ estado_cuenta: "demo_finalizada" }))[0].titulo, "Terminó tu semana gratis");
});
