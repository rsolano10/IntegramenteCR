// Articulaciones, lados y la pose de un cuadro. Port de PoseFrame.swift
// (IntegraMovimiento). Toda la lógica de movimiento trabaja en espacio de
// pantalla espejado: coordenadas 0..1, origen arriba a la izquierda, x ya
// invertida. Así lo que la persona ve coincide con lo que se evalúa: su mano
// derecha aparece a la derecha de la pantalla, como en un espejo.

export type Joint =
  | "nose"
  | "neck"
  | "leftShoulder"
  | "rightShoulder"
  | "leftElbow"
  | "rightElbow"
  | "leftWrist"
  | "rightWrist"
  | "root"
  | "leftHip"
  | "rightHip"
  | "leftKnee"
  | "rightKnee"
  | "leftAnkle"
  | "rightAnkle";

export const JOINTS: Joint[] = [
  "nose",
  "neck",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "root",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
];

export const nombreJoint: Record<Joint, string> = {
  nose: "Nariz",
  neck: "Cuello",
  leftShoulder: "Hombro izq.",
  rightShoulder: "Hombro der.",
  leftElbow: "Codo izq.",
  rightElbow: "Codo der.",
  leftWrist: "Muñeca izq.",
  rightWrist: "Muñeca der.",
  root: "Pelvis",
  leftHip: "Cadera izq.",
  rightHip: "Cadera der.",
  leftKnee: "Rodilla izq.",
  rightKnee: "Rodilla der.",
  leftAnkle: "Tobillo izq.",
  rightAnkle: "Tobillo der.",
};

// Lado anatómico de la persona.
export type Side = "left" | "right";
export const SIDES: Side[] = ["left", "right"];
export const opuesto = (s: Side): Side => (s === "left" ? "right" : "left");
export const ladoTexto = (s: Side) => (s === "left" ? "izquierda" : "derecha");
export const hombro = (s: Side): Joint => (s === "left" ? "leftShoulder" : "rightShoulder");
export const codo = (s: Side): Joint => (s === "left" ? "leftElbow" : "rightElbow");
export const muneca = (s: Side): Joint => (s === "left" ? "leftWrist" : "rightWrist");
export const cadera = (s: Side): Joint => (s === "left" ? "leftHip" : "rightHip");
export const rodilla = (s: Side): Joint => (s === "left" ? "leftKnee" : "rightKnee");
// En el espejo, «hacia afuera» es +x para la derecha.
export const haciaAfuera = (s: Side) => (s === "right" ? 1 : -1);

export interface Punto {
  x: number;
  y: number;
}
// Punto 3D en metros (worldLandmarks de MediaPipe), con el origen entre las
// caderas, y hacia abajo y x ya espejada como la pose 2D.
export interface Punto3 {
  x: number;
  y: number;
  z: number;
}

// Una pose ya suavizada, en espacio de pantalla espejado.
export interface PoseFrame {
  joints: Partial<Record<Joint, Punto>>;
  confidence: Partial<Record<Joint, number>>;
  // Ancho / alto del video: para medir distancias sin deformación.
  aspect: number;
  // Milisegundos (monótono).
  timestamp: number;
  // Articulaciones que no se vieron en este cuadro y se sostienen del
  // anterior (para que el dibujo no parpadee). Nunca se usan para decidir.
  held?: Joint[];
  // Puntos 3D estimados por el modelo (si los dio). Sirven para medir
  // ángulos que no cambian con la inclinación de la cámara.
  mundo?: Partial<Record<Joint, Punto3>>;
}

export const CONFIANZA_MINIMA = 0.45;

// Port de PoseFrame.reliable: solo lo que se vio en este cuadro con confianza
// suficiente. Es la pose para decidir; la completa es para dibujar.
export function confiable(p: PoseFrame, minConfianza = CONFIANZA_MINIMA): PoseFrame {
  const sostenidas = new Set(p.held ?? []);
  const joints: PoseFrame["joints"] = {};
  const mundo: PoseFrame["mundo"] = p.mundo ? {} : undefined;
  for (const j of JOINTS) {
    const pt = p.joints[j];
    if (pt && !sostenidas.has(j) && (p.confidence[j] ?? 0) >= minConfianza) {
      joints[j] = pt;
      if (mundo && p.mundo?.[j]) mundo[j] = p.mundo[j];
    }
  }
  return { ...p, joints, held: [], mundo };
}

export const punto = (p: PoseFrame, j: Joint): Punto | null => p.joints[j] ?? null;

// Port de PoseFrame.distance: x escalada por el aspecto (1 unidad en x = 1 en y).
export function distancia(p: PoseFrame, a: Punto, b: Punto): number {
  return Math.hypot((a.x - b.x) * p.aspect, a.y - b.y);
}

export const corregido = (p: PoseFrame, a: Punto): Punto => ({ x: a.x * p.aspect, y: a.y });

// Port de PoseFrame.shoulderWidth: la regla con la que se normaliza todo, para
// no depender de qué tan lejos está la persona de la cámara.
export function anchoHombros(p: PoseFrame): number | null {
  const l = p.joints.leftShoulder;
  const r = p.joints.rightShoulder;
  if (!l || !r) return null;
  const w = distancia(p, l, r);
  return w > 0.02 ? w : null;
}

export const tieneTorsoSuperior = (p: PoseFrame) => !!p.joints.leftShoulder && !!p.joints.rightShoulder;

// Huesos para dibujar el esqueleto (port de Skeleton.bones).
export const HUESOS: [Joint, Joint][] = [
  ["nose", "neck"],
  ["leftShoulder", "rightShoulder"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftShoulder", "leftHip"],
  ["rightShoulder", "rightHip"],
  ["leftHip", "rightHip"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
];
