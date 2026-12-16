import { test } from "node:test";
import assert from "node:assert/strict";
import { SimonDetector } from "./detector";
import { espejo, lado, MOVIMIENTOS, ruleta, type SimonMove } from "./movimientos";
import { CUMPLE, espejar, inclinar, manoAHombro, poseDe, REPOSO, brazoAfuera, brazoArriba, rodillaArriba } from "./poseDe";

// Un detector con la altura de reposo de las rodillas ya tomada (como en el juego).
function detector(knees: ConstructorParameters<typeof SimonDetector>[0] = null, aspect = 1) {
  const d = new SimonDetector(knees);
  const p = poseDe({}, { aspect });
  d.kneeNeutral = { right: p.joints.rightKnee!.y, left: p.joints.leftKnee!.y };
  return d;
}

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

test("histéresis: el brazo al costado sigue contando si baja un poco, pero no empieza ahí", () => {
  const justo = { rightWrist: [1.35, 0.1], rightElbow: [0.95, 0.05] } as const;
  const d = detector();
  assert.equal(d.detect("rightArmOut", poseDe(brazoAfuera("right"))), true);
  assert.equal(d.detect("rightArmOut", poseDe({ ...justo })), true, "ya contando: alcanza con el umbral de salida");
  const nuevo = detector();
  assert.equal(nuevo.detect("rightArmOut", poseDe({ ...justo })), false, "sin venir de cumplir, no alcanza");
  // 1,35 - 0,5 = 0,85 hombros: entre la salida (0,8) y la entrada (0,95).
  assert.equal(detector().detect("rightArmOut", poseDe(brazoAfuera("right"))), true);
});

test("histéresis: la rodilla que baja apenas no corta el sostener", () => {
  const d = detector();
  assert.equal(d.detect("rightKneeUp", poseDe(rodillaArriba("right"))), true);
  // 0,14 de 0,16: 88 % de la meta (salida en 80 %).
  assert.equal(d.detect("rightKneeUp", poseDe({ rightKnee: [0.3, 2.01] })), true);
  assert.equal(d.detect("rightKneeUp", poseDe({ rightKnee: [0.3, 2.1] })), false, "si baja de verdad, se corta");
  assert.equal(detector().detect("rightKneeUp", poseDe({ rightKnee: [0.3, 2.01] })), false);
});

test("con 3D: brazo al costado aunque la cámara mire de abajo (la muñeca parece más baja)", () => {
  // En la imagen la muñeca queda 0,9 hombros por debajo del hombro (más que
  // los 0,75 de la regla 2D), pero en 3D el brazo está horizontal y afuera.
  const cambios = { rightWrist: [1.5, 0.9], rightElbow: [1.0, 0.45] } as const;
  assert.equal(detector().detect("rightArmOut", poseDe({ ...cambios })), false, "solo 2D: no");
  const mundo = { rightWrist: [1.6, 0, 0], rightElbow: [1.05, 0, 0] } as Record<string, [number, number, number]>;
  assert.equal(detector().detect("rightArmOut", poseDe({ ...cambios }, { mundo })), true, "con 3D: sí");
});

test("con 3D: el brazo hacia adelante no es «al costado»", () => {
  const cambios = brazoAfuera("right");
  // Hacia la cámara (z negativo), apenas afuera.
  const mundo = { rightWrist: [0.6, 0, -1.4], rightElbow: [0.55, 0, -0.7] } as Record<string, [number, number, number]>;
  assert.equal(detector().detect("rightArmOut", poseDe(cambios, { mundo })), false);
});

test("con 3D: brazo bien elevado cuenta como arriba aunque la muñeca no pase la nariz", () => {
  const cambios = { rightWrist: [0.7, -0.5], rightElbow: [0.65, -0.2] } as const;
  assert.equal(detector().detect("rightArmUp", poseDe({ ...cambios })), false, "solo 2D: no");
  const mundo = { rightWrist: [0.6, -1.5, 0], rightElbow: [0.55, -0.75, 0] } as Record<string, [number, number, number]>;
  assert.equal(detector().detect("rightArmUp", poseDe({ ...cambios }, { mundo })), true);
});
