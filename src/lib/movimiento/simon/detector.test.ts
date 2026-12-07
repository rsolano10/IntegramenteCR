import { test } from "node:test";
import assert from "node:assert/strict";
import type { Joint } from "../pose/tipos";
import { SimonDetector } from "./detector";
import { espejo, lado, MOVIMIENTOS, ruleta, type SimonMove } from "./movimientos";
import { espejar, poseDe, REPOSO } from "./poseDe";

type Cambios = Partial<Record<Joint, [number, number]>>;

// Un detector con la altura de reposo de las rodillas ya tomada (como en el juego).
function detector(knees: ConstructorParameters<typeof SimonDetector>[0] = null, aspect = 1) {
  const d = new SimonDetector(knees);
  const p = poseDe({}, { aspect });
  d.kneeNeutral = { right: p.joints.rightKnee!.y, left: p.joints.leftKnee!.y };
  return d;
}

const brazoArriba = (s: "right" | "left"): Cambios => (s === "right" ? { rightWrist: [0.6, -1.2], rightElbow: [0.6, -0.5] } : { leftWrist: [-0.6, -1.2], leftElbow: [-0.6, -0.5] });
const rodillaArriba = (s: "right" | "left"): Cambios => (s === "right" ? { rightKnee: [0.3, 1.85] } : { leftKnee: [-0.3, 1.85] });
const brazoAfuera = (s: "right" | "left"): Cambios => (s === "right" ? { rightWrist: [1.6, 0], rightElbow: [1.05, 0] } : { leftWrist: [-1.6, 0], leftElbow: [-1.05, 0] });
const manoAHombro = (mano: "right" | "left", hombroDe: "right" | "left"): Cambios => {
  const hx = hombroDe === "right" ? 0.5 : -0.5;
  // Codo afuera del lado de la mano; muñeca casi en el hombro, del lado del codo.
  const ex = mano === "right" ? 0.75 : -0.75;
  const wx = hx + (ex > hx ? 0.15 : -0.15);
  const c: Cambios = {};
  c[mano === "right" ? "rightWrist" : "leftWrist"] = [wx, 0.1];
  c[mano === "right" ? "rightElbow" : "leftElbow"] = [ex, 0.6];
  return c;
};
const inclinar = (grados: number): Cambios => {
  const dx = Math.tan((grados * Math.PI) / 180) * 1.35;
  return { rightShoulder: [0.5 + dx, 0], leftShoulder: [-0.5 + dx, 0], nose: [dx, -0.6] };
};

// Una pose que cumple cada movimiento.
const CUMPLE: Record<SimonMove, Cambios> = {
  rightArmUp: brazoArriba("right"),
  leftArmUp: brazoArriba("left"),
  bothArmsUp: { ...brazoArriba("right"), ...brazoArriba("left") },
  handsOnHead: { rightWrist: [0.4, -0.6], rightElbow: [0.9, -0.3], leftWrist: [-0.4, -0.6], leftElbow: [-0.9, -0.3] },
  clapAbove: { rightWrist: [0.1, -1.3], rightElbow: [0.4, -0.6], leftWrist: [-0.1, -1.3], leftElbow: [-0.4, -0.6] },
  palmsTogether: { rightWrist: [0.1, 0.6], leftWrist: [-0.1, 0.6], rightElbow: [0.6, 0.9], leftElbow: [-0.6, 0.9] },
  bigHeart: { rightWrist: [0.15, -1.4], leftWrist: [-0.15, -1.4], rightElbow: [1.0, -0.6], leftElbow: [-1.0, -0.6] },
  rightKneeUp: rodillaArriba("right"),
  leftKneeUp: rodillaArriba("left"),
  rightHandLeftShoulder: manoAHombro("right", "left"),
  leftHandRightShoulder: manoAHombro("left", "right"),
  armsOut: { ...brazoAfuera("right"), ...brazoAfuera("left") },
  rightArmOut: brazoAfuera("right"),
  leftArmOut: brazoAfuera("left"),
  leanRight: inclinar(16),
  leanLeft: inclinar(-16),
  rightArmLeftKnee: { ...brazoArriba("right"), ...rodillaArriba("left") },
  leftArmRightKnee: { ...brazoArriba("left"), ...rodillaArriba("right") },
  rightUpLeftOut: { ...brazoArriba("right"), ...brazoAfuera("left") },
  leftUpRightOut: { ...brazoArriba("left"), ...brazoAfuera("right") },
  hug: { ...manoAHombro("right", "left"), ...manoAHombro("left", "right") },
  rightHandLeftKnee: { rightWrist: [-0.2, 1.95], rightElbow: [0.3, 1.2] },
  leftHandRightKnee: { leftWrist: [0.2, 1.95], leftElbow: [-0.3, 1.2] },
};

test("los 23 movimientos y las ruletas son los del Swift", () => {
  assert.equal(MOVIMIENTOS.length, 23);
  assert.equal(ruleta(1).length, 8);
  assert.equal(ruleta(2).length, 10);
  assert.equal(ruleta(3).length, 10);
  for (const m of MOVIMIENTOS) {
    const e = espejo(m);
    if (e) assert.equal(espejo(e), m, `${m}: el espejo del espejo es el mismo`);
  }
});

for (const m of MOVIMIENTOS) {
  test(`detect ${m}: cumple con su pose y no en reposo`, () => {
    const d = detector();
    assert.equal(d.detect(m, poseDe(CUMPLE[m])), true, "cumple");
    assert.equal(d.detect(m, poseDe()), false, "en reposo no");
  });
}

for (const m of MOVIMIENTOS.filter((x) => lado(x) !== null)) {
  test(`detect ${m}: el espejo no cumple`, () => {
    const d = detector();
    // Para las inclinaciones, el espejo es inclinarse al otro lado.
    const otro = m.startsWith("lean") ? CUMPLE[espejo(m)!] : espejar(CUMPLE[m]);
    assert.equal(d.detect(m, poseDe(otro)), false);
    assert.equal(d.detectMirror(m, poseDe(otro)), true, "y se reconoce como el otro lado");
  });
}

test("detect funciona igual con video ancho (aspecto 16:9)", () => {
  const d = detector(null, 16 / 9);
  for (const m of ["armsOut", "rightHandLeftShoulder", "leanRight", "rightKneeUp"] as SimonMove[]) {
    assert.equal(d.detect(m, poseDe(CUMPLE[m], { aspect: 16 / 9 })), true, m);
  }
});

test("contención: «dos brazos arriba» cumple «brazo derecho arriba»", () => {
  assert.equal(detector().detect("rightArmUp", poseDe(CUMPLE.bothArmsUp)), true);
});

test("diagnose: rodilla en vez de brazo", () => {
  const h = detector().diagnose("rightArmUp", poseDe(rodillaArriba("left")));
  assert.deepEqual(h, { kind: "wrongPart", key: "was-arm-right", joints: ["leftKnee"] });
});

test("diagnose: brazo bien y rodilla equivocada", () => {
  const h = detector().diagnose("rightArmLeftKnee", poseDe({ ...brazoArriba("right"), ...rodillaArriba("right") }));
  assert.deepEqual(h, { kind: "wrongPart", key: "part-knee-left", joints: ["rightKnee"] });
});

test("diagnose: falta la rodilla", () => {
  const h = detector().diagnose("rightArmLeftKnee", poseDe(brazoArriba("right")));
  assert.deepEqual(h, { kind: "missingPart", key: "add-knee-left", joints: ["leftKnee"] });
});

test("diagnose: palmas juntas en el regazo", () => {
  const h = detector().diagnose("palmsTogether", poseDe({ rightWrist: [0.1, 1.25], leftWrist: [-0.1, 1.25] }));
  assert.equal(h?.key, "palms-higher");
});

test("diagnose: corazón sin los codos abiertos", () => {
  const h = detector().diagnose("bigHeart", poseDe(CUMPLE.clapAbove));
  assert.equal(h?.key, "heart-elbows");
});

test("diagnose: inclinación corta", () => {
  const h = detector().diagnose("leanRight", poseDe(inclinar(7)));
  assert.equal(h?.key, "lean-more");
});

test("diagnose: mano al hombro del mismo lado", () => {
  const h = detector().diagnose("rightHandLeftShoulder", poseDe(manoAHombro("right", "right")));
  assert.deepEqual(h, { kind: "wrongPart", key: "cross-shoulder-left", joints: ["rightWrist"] });
});

test("diagnose: rodilla a medias pide subirla un poco más", () => {
  // 0,1 hombros de 0,16 de meta: 62 %.
  const h = detector().diagnose("rightKneeUp", poseDe({ rightKnee: [0.3, 2.05] }));
  assert.equal(h?.key, "knee-higher");
});

test("kneeGoal con y sin calibración", () => {
  assert.equal(new SimonDetector(null).kneeGoal("right"), 0.16);
  assert.ok(Math.abs(new SimonDetector({ right: 0.3 }).kneeGoal("right") - 0.165) < 1e-9);
  assert.equal(new SimonDetector({ right: 0.1 }).kneeGoal("right"), 0.08);
  assert.equal(new SimonDetector({ right: 0.3 }).kneeGoal("left"), 0.16);
});

test("isAtRest: en reposo sí, con un brazo arriba no", () => {
  const d = detector();
  assert.equal(d.isAtRest(poseDe()), true);
  assert.equal(d.isAtRest(poseDe(brazoArriba("left"))), false);
  assert.ok(REPOSO.nose);
});
