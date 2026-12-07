import type { Joint, PoseFrame } from "../pose/tipos";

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

export function poseDe(cambios: Partial<Record<Joint, [number, number]>> = {}, opciones: { aspect?: number; t?: number; sin?: Joint[] } = {}): PoseFrame {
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
  return { joints, confidence, aspect, timestamp: opciones.t ?? 0 };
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
