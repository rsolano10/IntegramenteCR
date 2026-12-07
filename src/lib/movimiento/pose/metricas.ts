import { anchoHombros, codo, corregido, distancia, muneca, punto, type PoseFrame, type Punto, type Side } from "./tipos";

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
