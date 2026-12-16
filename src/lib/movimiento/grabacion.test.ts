import { test } from "node:test";
import assert from "node:assert/strict";
import { GrabadorPose, poseDeCuadro, repetirGrabacion } from "./grabacion";
import { CUMPLE, poseDe } from "./simon/poseDe";

test("grabación: guarda a 15 cuadros por segundo y vuelve a la misma pose", () => {
  const g = new GrabadorPose({ modo: "consultorio", modelo: "full", kneeLift: null });
  for (let i = 0; i < 60; i++) g.cuadro(poseDe({}, { t: i * 33 }), i / 30);
  const d = g.datos;
  assert.ok(d.cuadros.length >= 29 && d.cuadros.length <= 31, String(d.cuadros.length));
  const original = poseDe();
  const vuelta = poseDeCuadro(d.cuadros[0], d.aspect);
  assert.ok(Math.abs(vuelta.joints.rightWrist!.x - original.joints.rightWrist!.x) < 0.001);
});

test("repetición: una orden cumplida cuenta y una trampa quieta coincide", () => {
  const g = new GrabadorPose({ modo: "consultorio", modelo: "full", kneeLift: null });
  const neutral = { right: poseDe().joints.rightKnee!.y, left: poseDe().joints.leftKnee!.y };
  let t = 0;
  const durante = (pose: ReturnType<typeof poseDe>, seg: number) => {
    for (let i = 0; i < seg * 30; i++) {
      g.cuadro(pose, t);
      t += 1 / 30;
    }
  };
  // Ronda 1: «Simón dice: brazo derecho arriba», lo hace.
  g.evento({ tipo: "orden", ronda: 1, nivel: 1, move: "rightArmUp", simon: true, kneeNeutral: neutral, leanNeutral: 0 }, t);
  durante(poseDe(), 0.5);
  g.evento({ tipo: "escuchando", ronda: 1 }, t);
  durante(poseDe(CUMPLE.rightArmUp), 1.2);
  g.evento({ tipo: "resultado", ronda: 1, outcome: "ok", did: null }, t);
  // Ronda 2: trampa, se queda quieto.
  g.evento({ tipo: "orden", ronda: 2, nivel: 1, move: "leftKneeUp", simon: false, kneeNeutral: neutral, leanNeutral: 0 }, t);
  g.evento({ tipo: "escuchando", ronda: 2 }, t);
  durante(poseDe(), 7.5);
  g.evento({ tipo: "resultado", ronda: 2, outcome: "avoided", did: null }, t);
  const r = repetirGrabacion(g.datos);
  assert.equal(r.length, 2);
  assert.equal(r[0].ahora, "cuenta");
  assert.ok(r[0].reaccion !== null && r[0].reaccion < 1);
  assert.equal(r[1].ahora, "quieto");
  assert.ok(r.every((x) => x.coincide));
});
