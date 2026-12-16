import { anchoHombros, codo, corregido, distancia, hombro, muneca, punto, type Joint, type PoseFrame, type Punto, type Punto3, type Side } from "./tipos";

// Medidas del cuerpo sobre una pose en espacio espejado. Port de
// BodyMetrics.swift y de ReachGeometry.palm (IntegraMovimiento). Las
// distancias van en anchos de hombro.

// Port de BodyMetrics.hips.
export function caderas(p: PoseFrame): Punto | null {
  const root = punto(p, "root");
  if (root) return root;
  const l = punto(p, "leftHip");
  const r = punto(p, "rightHip");
  if (!l || !r) return null;
  return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
}

// Port de BodyMetrics.neck.
export function cuello(p: PoseFrame): Punto | null {
  const n = punto(p, "neck");
  if (n) return n;
  const l = punto(p, "leftShoulder");
  const r = punto(p, "rightShoulder");
  if (!l || !r) return null;
  return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 };
}

// Port de BodyMetrics.torsoLength: cuello a pelvis, en unidades de alto.
export function largoTronco(p: PoseFrame): number | null {
  const n = cuello(p);
  const h = caderas(p);
  if (!n || !h) return null;
  return distancia(p, n, h);
}

// Port de BodyMetrics.lateralLean: grados respecto de la vertical. Positivo:
// el cuello está a la derecha de la pantalla (se inclina hacia su derecha).
export function inclinacionLateral(p: PoseFrame): number | null {
  const n = cuello(p);
  const h = caderas(p);
  if (!n || !h) return null;
  const nc = corregido(p, n);
  const hc = corregido(p, h);
  return (Math.atan2(nc.x - hc.x, hc.y - nc.y) * 180) / Math.PI;
}

// Port de BodyMetrics.torsoRatio.
export function proporcionTronco(p: PoseFrame): number | null {
  const t = largoTronco(p);
  const w = anchoHombros(p);
  if (t === null || w === null) return null;
  return t / w;
}

export const rodillaDe = (s: Side, p: PoseFrame): Punto | null => punto(p, s === "right" ? "rightKnee" : "leftKnee");

// Port de ReachGeometry.palm: la muñeca prolongada un poco en la dirección del
// antebrazo. «Tocar» con la palma se siente más natural que con la muñeca.
export function palma(s: Side, p: PoseFrame): Punto | null {
  const w = punto(p, muneca(s));
  if (!w) return null;
  const e = punto(p, codo(s));
  if (!e) return w;
  return { x: w.x + (w.x - e.x) * 0.25, y: w.y + (w.y - e.y) * 0.25 };
}

// Dónde se dibuja la marca de una articulación: la mano en la palma (lo que
// usa el detector para tocar), el resto en su punto.
export function puntoMarca(j: Joint, p: PoseFrame): Punto | null {
  if (j === "rightWrist") return palma("right", p);
  if (j === "leftWrist") return palma("left", p);
  if (j === "neck") return cuello(p);
  return punto(p, j);
}

// ─── Ángulos con los puntos 3D (worldLandmarks) ───
// No cambian con la distancia ni con la inclinación de la cámara hacia
// arriba o hacia abajo. Solo si el modelo los dio.

const resta = (a: Punto3, b: Punto3): Punto3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const largo = (v: Punto3) => Math.hypot(v.x, v.y, v.z);
function anguloEntre(a: Punto3, b: Punto3): number | null {
  const la = largo(a);
  const lb = largo(b);
  if (la < 1e-6 || lb < 1e-6) return null;
  const c = (a.x * b.x + a.y * b.y + a.z * b.z) / (la * lb);
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

// Elevación del brazo: ángulo entre el tronco (hacia abajo, del cuello a la
// pelvis) y el brazo (del hombro a la muñeca). 0° colgando, 90° horizontal,
// 180° arriba. `lateral` es cuánto del brazo va hacia afuera (0..1): separa
// el brazo al costado del brazo hacia adelante.
export function elevacionBrazo(s: Side, p: PoseFrame): { grados: number; lateral: number } | null {
  const m = p.mundo;
  if (!m) return null;
  const sh = m[hombro(s)];
  const w = m[muneca(s)];
  const ls = m.leftShoulder;
  const rs = m.rightShoulder;
  const lh = m.leftHip;
  const rh = m.rightHip;
  if (!sh || !w || !ls || !rs || !lh || !rh) return null;
  const cuello3 = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2, z: (ls.z + rs.z) / 2 };
  const pelvis = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2, z: (lh.z + rh.z) / 2 };
  const tronco = resta(pelvis, cuello3);
  const brazo = resta(w, sh);
  const grados = anguloEntre(tronco, brazo);
  if (grados === null) return null;
  // Hacia afuera: en espejo, +x para la derecha.
  const afuera = (s === "right" ? 1 : -1) * brazo.x;
  return { grados, lateral: afuera / largo(brazo) };
}
