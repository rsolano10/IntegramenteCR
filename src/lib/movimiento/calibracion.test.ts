import { test } from "node:test";
import assert from "node:assert/strict";
import { MedidorRodilla, resultadoRodillas } from "./calibracion";
import { poseDe } from "./simon/poseDe";
import { SimonDetector } from "./simon/detector";

test("calibración de rodillas: elevación en anchos de hombro desde el reposo", () => {
  const m = new MedidorRodilla("right");
  for (let i = 0; i < 10; i++) m.muestraReposo(poseDe());
  m.fijarNeutral();
  m.muestra(poseDe({ rightKnee: [0.3, 1.95] }));
  m.muestra(poseDe({ rightKnee: [0.3, 1.85] }));
  m.muestra(poseDe({ rightKnee: [0.3, 2.0] }));
  assert.ok(Math.abs(m.mejor - 0.3) < 1e-9, String(m.mejor));
  assert.ok(Math.abs(m.anchoHombros! - 0.2) < 1e-9);
});

test("resultado: promedio de intentos y la meta del juego al 55 %", () => {
  const k = resultadoRodillas({ right: [0.3, 0.34], left: [0.005, 0.28] });
  assert.deepEqual(k, { right: 0.32, left: 0.28 });
  assert.ok(Math.abs(new SimonDetector(k).kneeGoal("right") - 0.176) < 1e-9);
  assert.deepEqual(resultadoRodillas({ right: [], left: [] }), { right: null, left: null });
});
