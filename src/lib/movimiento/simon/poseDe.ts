import type { Joint, PoseFrame } from "../pose/tipos";
import type { SimonMove } from "./movimientos";

// Poses sintéticas para las pruebas: una persona sentada de frente, en
// espacio espejado. Cada articulación se da en anchos de hombro respecto del
// cuello: x positiva hacia su derecha (la derecha de la pantalla), y positiva
// hacia abajo.

export const ANCHO = 0.2;
const CUELLO = { x: 0.5, y: 0.35 };

// En reposo: manos sobre los muslos, rodillas abajo.
export const REPOSO: Record<Joint, [number, number]> = {
  nose: [0, -0.6],
  neck: [0, 0],
  rightShoulder: [0.5, 0],
  leftShoulder: [-0.5, 0],
  rightElbow: [0.65, 0.65],
  leftElbow: [-0.65, 0.65],
  rightWrist: [0.35, 1.25],
  leftWrist: [-0.35, 1.25],
  root: [0, 1.35],
  rightHip: [0.25, 1.35],
  leftHip: [-0.25, 1.35],
  rightKnee: [0.3, 2.15],
  leftKnee: [-0.3, 2.15],
  rightAnkle: [0.3, 3.0],
  leftAnkle: [-0.3, 3.0],
};

export function poseDe(cambios: Partial<Record<Joint, [number, number]>> = {}, opciones: { aspect?: number; t?: number; sin?: Joint[]; mundo?: Partial<Record<Joint, [number, number, number]>> } = {}): PoseFrame {
  const aspect = opciones.aspect ?? 1;
  const joints: PoseFrame["joints"] = {};
  const confidence: PoseFrame["confidence"] = {};
  const todo = { ...REPOSO, ...cambios };
  // Si cambian los hombros o las caderas, el cuello y la pelvis los siguen.
  if (cambios.rightShoulder || cambios.leftShoulder) {
    const r = todo.rightShoulder;
    const l = todo.leftShoulder;
    todo.neck = cambios.neck ?? [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2];
  }
  if (cambios.rightHip || cambios.leftHip) {
    const r = todo.rightHip;
    const l = todo.leftHip;
    todo.root = cambios.root ?? [(r[0] + l[0]) / 2, (r[1] + l[1]) / 2];
  }
  for (const [j, [dx, dy]] of Object.entries(todo) as [Joint, [number, number]][]) {
    if (opciones.sin?.includes(j)) continue;
    // En x, el ancho de hombros se divide por el aspecto (la distancia se corrige por aspecto).
    joints[j] = { x: CUELLO.x + (dx * ANCHO) / aspect, y: CUELLO.y + dy * ANCHO };
    confidence[j] = 0.95;
  }
  if (!opciones.mundo) return { joints, confidence, aspect, timestamp: opciones.t ?? 0 };
  // Puntos 3D: los mismos desplazamientos en metros (un ancho de hombros =
  // 0,4 m), en el plano de la cámara, salvo los que se den aparte.
  const mundo: PoseFrame["mundo"] = {};
  for (const [j, [dx, dy]] of Object.entries(todo) as [Joint, [number, number]][]) {
    const m = opciones.mundo[j];
    mundo[j] = m ? { x: m[0] * 0.4, y: m[1] * 0.4, z: m[2] * 0.4 } : { x: dx * 0.4, y: dy * 0.4, z: 0 };
  }
  return { joints, confidence, aspect, timestamp: opciones.t ?? 0, mundo };
}

// Ayudantes para armar las poses de cada movimiento.
export const ARRIBA = { rightWrist: [0.6, -1.2], rightElbow: [0.6, -0.5] } as const;
export const espejar = (c: Partial<Record<Joint, [number, number]>>): Partial<Record<Joint, [number, number]>> => {
  const out: Partial<Record<Joint, [number, number]>> = {};
  for (const [j, [x, y]] of Object.entries(c) as [Joint, [number, number]][]) {
    const otro = (j.startsWith("right") ? j.replace("right", "left") : j.startsWith("left") ? j.replace("left", "right") : j) as Joint;
    out[otro] = [-x, y];
  }
  return out;
};

export type Cambios = Partial<Record<Joint, [number, number]>>;

export const brazoArriba = (s: "right" | "left"): Cambios => (s === "right" ? { rightWrist: [0.6, -1.2], rightElbow: [0.6, -0.5] } : { leftWrist: [-0.6, -1.2], leftElbow: [-0.6, -0.5] });
export const rodillaArriba = (s: "right" | "left"): Cambios => (s === "right" ? { rightKnee: [0.3, 1.85] } : { leftKnee: [-0.3, 1.85] });
export const brazoAfuera = (s: "right" | "left"): Cambios => (s === "right" ? { rightWrist: [1.6, 0], rightElbow: [1.05, 0] } : { leftWrist: [-1.6, 0], leftElbow: [-1.05, 0] });
export const manoAHombro = (mano: "right" | "left", hombroDe: "right" | "left"): Cambios => {
  const hx = hombroDe === "right" ? 0.5 : -0.5;
  // Codo afuera del lado de la mano; muñeca casi en el hombro, del lado del codo.
  const ex = mano === "right" ? 0.75 : -0.75;
  const wx = hx + (ex > hx ? 0.15 : -0.15);
  const c: Cambios = {};
  c[mano === "right" ? "rightWrist" : "leftWrist"] = [wx, 0.1];
  c[mano === "right" ? "rightElbow" : "leftElbow"] = [ex, 0.6];
  return c;
};
export const inclinar = (grados: number): Cambios => {
  const dx = Math.tan((grados * Math.PI) / 180) * 1.35;
  return { rightShoulder: [0.5 + dx, 0], leftShoulder: [-0.5 + dx, 0], nose: [dx, -0.6] };
};

// Una pose que cumple cada movimiento.
export const CUMPLE: Record<SimonMove, Cambios> = {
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

