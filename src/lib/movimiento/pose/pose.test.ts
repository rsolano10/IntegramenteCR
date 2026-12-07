import { test } from "node:test";
import assert from "node:assert/strict";
import { INDICE_BLAZEPOSE, poseDesdeLandmarks, type LandmarkCrudo } from "./mediapipe";
import { anchoHombros, confiable, distancia, type PoseFrame } from "./tipos";
import { OneEuro, SuavizadorPose } from "./suavizado";
import { inclinacionLateral, palma } from "./metricas";
import { evaluarEncuadre } from "./encuadre";

// 33 landmarks crudos (imagen de la cámara frontal, sin espejar).
function crudos(cambios: Partial<Record<number, LandmarkCrudo>> = {}): LandmarkCrudo[] {
  const base: LandmarkCrudo[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  // Persona sentada de frente: en la imagen cruda su derecha queda a la izquierda.
  base[0] = { x: 0.5, y: 0.2, visibility: 0.99 };
  base[12] = { x: 0.42, y: 0.32, visibility: 0.95 }; // hombro derecho
  base[11] = { x: 0.58, y: 0.32, visibility: 0.95 }; // hombro izquierdo
  base[14] = { x: 0.38, y: 0.45, visibility: 0.9 };
  base[13] = { x: 0.62, y: 0.45, visibility: 0.9 };
  base[16] = { x: 0.4, y: 0.58, visibility: 0.9 }; // muñeca derecha
  base[15] = { x: 0.6, y: 0.58, visibility: 0.9 };
  base[24] = { x: 0.45, y: 0.58, visibility: 0.9 };
  base[23] = { x: 0.55, y: 0.58, visibility: 0.9 };
  base[26] = { x: 0.44, y: 0.78, visibility: 0.85 };
  base[25] = { x: 0.56, y: 0.78, visibility: 0.85 };
  base[28] = { x: 0.44, y: 0.95, visibility: 0.6 };
  base[27] = { x: 0.56, y: 0.95, visibility: 0.6 };
  for (const [i, v] of Object.entries(cambios)) base[Number(i)] = v!;
  return base;
}

test("mapeo de BlazePose a los nombres del Swift", () => {
  assert.equal(INDICE_BLAZEPOSE.nose, 0);
  assert.equal(INDICE_BLAZEPOSE.leftShoulder, 11);
  assert.equal(INDICE_BLAZEPOSE.rightWrist, 16);
  assert.equal(INDICE_BLAZEPOSE.rightKnee, 26);
  const p = poseDesdeLandmarks(crudos(), 16 / 9, 0);
  assert.ok(p.joints.neck && p.joints.root);
  // neck = punto medio de los hombros, con la menor de las confianzas.
  assert.equal(p.joints.neck!.y, 0.32);
  assert.equal(p.confidence.neck, 0.95);
});

test("espejado: x' = 1 - x y los lados anatómicos no se intercambian", () => {
  // Brazo derecho arriba en la imagen cruda (la muñeca derecha, índice 16, sube).
  const p = poseDesdeLandmarks(crudos({ 16: { x: 0.38, y: 0.1, visibility: 0.9 } }), 16 / 9, 0);
  assert.ok(p.joints.rightWrist!.x > p.joints.nose!.x, "la mano derecha aparece a la derecha, como en un espejo");
  assert.ok(Math.abs(p.joints.rightWrist!.x - 0.62) < 1e-9);
  assert.ok(p.joints.rightShoulder!.x > p.joints.leftShoulder!.x);
});

test("distancia corregida por aspecto y ancho de hombros", () => {
  const p: PoseFrame = { joints: { leftShoulder: { x: 0.4, y: 0.3 }, rightShoulder: { x: 0.6, y: 0.3 } }, confidence: {}, aspect: 2, timestamp: 0 };
  assert.ok(Math.abs(distancia(p, { x: 0, y: 0 }, { x: 0.1, y: 0 }) - 0.2) < 1e-9);
  assert.ok(Math.abs(anchoHombros(p)! - 0.4) < 1e-9);
  const angosto: PoseFrame = { ...p, joints: { leftShoulder: { x: 0.5, y: 0.3 }, rightShoulder: { x: 0.505, y: 0.3 } } };
  assert.equal(anchoHombros(angosto), null);
});

test("confiable: descarta baja visibilidad y puntos sostenidos", () => {
  const p = poseDesdeLandmarks(crudos({ 28: { x: 0.44, y: 0.95, visibility: 0.2 } }), 1, 0);
  const c = confiable({ ...p, held: ["leftKnee"] });
  assert.equal(c.joints.rightAnkle, undefined);
  assert.equal(c.joints.leftKnee, undefined);
  assert.ok(c.joints.rightKnee);
});

test("palma: la muñeca prolongada hacia afuera del antebrazo", () => {
  const p: PoseFrame = { joints: { rightElbow: { x: 0.6, y: 0.5 }, rightWrist: { x: 0.6, y: 0.3 } }, confidence: {}, aspect: 1, timestamp: 0 };
  assert.deepEqual(palma("right", p), { x: 0.6, y: 0.25 });
});

test("inclinación lateral: positiva hacia la derecha de la persona", () => {
  const p: PoseFrame = { joints: { neck: { x: 0.55, y: 0.3 }, root: { x: 0.5, y: 0.6 } }, confidence: {}, aspect: 1, timestamp: 0 };
  assert.ok(inclinacionLateral(p)! > 0);
});

test("One Euro: suaviza el temblor en reposo y sigue un cambio grande", () => {
  const f = new OneEuro();
  let ultimo = 0;
  for (let i = 0; i < 60; i++) ultimo = f.filtrar(0.5 + (i % 2 ? 0.01 : -0.01), i / 30);
  assert.ok(Math.abs(ultimo - 0.5) < 0.01, "el temblor de ±0,01 queda amortiguado");
  for (let i = 60; i < 120; i++) ultimo = f.filtrar(0.8, i / 30);
  assert.ok(Math.abs(ultimo - 0.8) < 0.01, "llega al valor nuevo");
});

test("Suavizador: sostiene un punto perdido hasta 300 ms, solo para dibujar", () => {
  const s = new SuavizadorPose();
  s.aplicar(poseDesdeLandmarks(crudos(), 1, 0));
  const sin = poseDesdeLandmarks(crudos(), 1, 100);
  delete sin.joints.rightWrist;
  const a = s.aplicar(sin);
  assert.ok(a.joints.rightWrist && a.held?.includes("rightWrist"));
  const tarde = poseDesdeLandmarks(crudos(), 1, 500);
  delete tarde.joints.rightWrist;
  assert.equal(s.aplicar(tarde).joints.rightWrist, undefined);
});

test("encuadre: sentado y bien ubicado da ok; sin rodillas lo pide", () => {
  const p = poseDesdeLandmarks(crudos(), 16 / 9, 0);
  // Tronco de 0,26 del alto, centrado, con espacio arriba.
  assert.equal(evaluarEncuadre(confiable(p)).problema, "ok");
  const sinRodillas = poseDesdeLandmarks(crudos({ 25: { x: 0.56, y: 0.78, visibility: 0.1 }, 26: { x: 0.44, y: 0.78, visibility: 0.1 } }), 16 / 9, 0);
  assert.equal(evaluarEncuadre(confiable(sinRodillas)).problema, "faltaRodillas");
  assert.equal(evaluarEncuadre(null).problema, "sinPersona");
});
