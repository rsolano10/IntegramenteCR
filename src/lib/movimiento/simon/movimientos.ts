import type { Joint, Side } from "../pose/tipos";

// Movimientos de Simón dice. Port de SimonMove (SimonMoves.swift): mismos
// nombres (rawValue), mismas ruletas, espejos, familias y articulaciones.
// Todos se hacen sentado y se reconocen de frente a la cámara.
// Nivel 1: un solo movimiento simple. Nivel 2: cruzar la línea media, abrir e
// inclinarse. Nivel 3: dos movimientos a la vez.

export const MOVIMIENTOS = [
  // Nivel 1
  "rightArmUp",
  "leftArmUp",
  "bothArmsUp",
  "handsOnHead",
  "clapAbove",
  "rightKneeUp",
  "leftKneeUp",
  "palmsTogether",
  // Nivel 2
  "bigHeart",
  "rightHandLeftShoulder",
  "leftHandRightShoulder",
  "armsOut",
  "rightArmOut",
  "leftArmOut",
  "leanRight",
  "leanLeft",
  // Nivel 3
  "rightArmLeftKnee",
  "leftArmRightKnee",
  "rightUpLeftOut",
  "leftUpRightOut",
  "hug",
  "rightHandLeftKnee",
  "leftHandRightKnee",
] as const;
export type SimonMove = (typeof MOVIMIENTOS)[number];

export type Familia = "arms" | "knees" | "touch" | "lean" | "combo";

export function familia(m: SimonMove): Familia {
  switch (m) {
    case "rightArmUp":
    case "leftArmUp":
    case "bothArmsUp":
    case "handsOnHead":
    case "clapAbove":
    case "armsOut":
    case "rightArmOut":
    case "leftArmOut":
      return "arms";
    case "rightKneeUp":
    case "leftKneeUp":
      return "knees";
    case "leanRight":
    case "leanLeft":
      return "lean";
    case "rightArmLeftKnee":
    case "leftArmRightKnee":
    case "rightUpLeftOut":
    case "leftUpRightOut":
      return "combo";
    default:
      return "touch";
  }
}

export function nivelDe(m: SimonMove): 1 | 2 | 3 {
  const i = MOVIMIENTOS.indexOf(m);
  return i < 8 ? 1 : i < 16 ? 2 : 3;
}

// El mismo movimiento con el otro lado (para «era la derecha y usaste la izquierda»).
const ESPEJO: Partial<Record<SimonMove, SimonMove>> = {
  rightArmUp: "leftArmUp",
  leftArmUp: "rightArmUp",
  rightKneeUp: "leftKneeUp",
  leftKneeUp: "rightKneeUp",
  rightHandLeftShoulder: "leftHandRightShoulder",
  leftHandRightShoulder: "rightHandLeftShoulder",
  rightArmOut: "leftArmOut",
  leftArmOut: "rightArmOut",
  leanRight: "leanLeft",
  leanLeft: "leanRight",
  rightArmLeftKnee: "leftArmRightKnee",
  leftArmRightKnee: "rightArmLeftKnee",
  rightUpLeftOut: "leftUpRightOut",
  leftUpRightOut: "rightUpLeftOut",
  rightHandLeftKnee: "leftHandRightKnee",
  leftHandRightKnee: "rightHandLeftKnee",
};
export const espejo = (m: SimonMove): SimonMove | null => ESPEJO[m] ?? null;

// Lado que manda en la consigna.
export function lado(m: SimonMove): Side | null {
  if (m.startsWith("right") || m === "leanRight") return "right";
  if (m.startsWith("left") || m === "leanLeft") return "left";
  return null;
}
export const letraLado = (m: SimonMove) => {
  const s = lado(m);
  return s === null ? null : s === "right" ? "D" : "I";
};

// Consigna (voseo), en minúscula para «Simón dice: …».
export const CONSIGNA: Record<SimonMove, string> = {
  rightArmUp: "levantá el brazo derecho",
  leftArmUp: "levantá el brazo izquierdo",
  bothArmsUp: "levantá los dos brazos",
  handsOnHead: "poné las dos manos en la cabeza",
  clapAbove: "aplaudí arriba de la cabeza",
  palmsTogether: "juntá las palmas frente al pecho",
  bigHeart: "hacé un corazón grande con los brazos sobre la cabeza",
  rightKneeUp: "levantá la rodilla derecha",
  leftKneeUp: "levantá la rodilla izquierda",
  rightHandLeftShoulder: "con la mano derecha, tocá el hombro izquierdo",
  leftHandRightShoulder: "con la mano izquierda, tocá el hombro derecho",
  armsOut: "abrí los dos brazos a los costados, como un avión",
  rightArmOut: "abrí el brazo derecho al costado",
  leftArmOut: "abrí el brazo izquierdo al costado",
  leanRight: "inclinate un poco hacia tu derecha",
  leanLeft: "inclinate un poco hacia tu izquierda",
  rightArmLeftKnee: "levantá el brazo derecho y la rodilla izquierda",
  leftArmRightKnee: "levantá el brazo izquierdo y la rodilla derecha",
  rightUpLeftOut: "brazo derecho arriba y brazo izquierdo al costado",
  leftUpRightOut: "brazo izquierdo arriba y brazo derecho al costado",
  hug: "date un abrazo: cada mano en el hombro contrario",
  rightHandLeftKnee: "con la mano derecha, tocá la rodilla izquierda",
  leftHandRightKnee: "con la mano izquierda, tocá la rodilla derecha",
};

export const ETIQUETA: Record<SimonMove, string> = {
  rightArmUp: "Brazo derecho arriba",
  leftArmUp: "Brazo izquierdo arriba",
  bothArmsUp: "Dos brazos arriba",
  handsOnHead: "Manos en la cabeza",
  clapAbove: "Aplauso arriba",
  palmsTogether: "Palmas juntas al pecho",
  bigHeart: "Corazón con los brazos",
  rightKneeUp: "Rodilla derecha",
  leftKneeUp: "Rodilla izquierda",
  rightHandLeftShoulder: "Mano der. → hombro izq.",
  leftHandRightShoulder: "Mano izq. → hombro der.",
  armsOut: "Avión",
  rightArmOut: "Brazo derecho al costado",
  leftArmOut: "Brazo izquierdo al costado",
  leanRight: "Inclinarse a la derecha",
  leanLeft: "Inclinarse a la izquierda",
  rightArmLeftKnee: "Brazo der. + rodilla izq.",
  leftArmRightKnee: "Brazo izq. + rodilla der.",
  rightUpLeftOut: "Der. arriba + izq. al costado",
  leftUpRightOut: "Izq. arriba + der. al costado",
  hug: "Abrazo",
  rightHandLeftKnee: "Mano der. → rodilla izq.",
  leftHandRightKnee: "Mano izq. → rodilla der.",
};

// Ícono propio de la ruleta (SVG en EscenarioSimon), uno por tipo de gesto.
export type IconoMov = "brazo" | "brazos" | "cabeza" | "aplauso" | "rodilla" | "hombro" | "avion" | "inclinar" | "combo" | "cruzar" | "abrazo" | "palmas" | "corazon" | "manoRodilla";
export const ICONO: Record<SimonMove, IconoMov> = {
  rightArmUp: "brazo",
  leftArmUp: "brazo",
  bothArmsUp: "brazos",
  handsOnHead: "cabeza",
  clapAbove: "aplauso",
  rightKneeUp: "rodilla",
  leftKneeUp: "rodilla",
  rightHandLeftShoulder: "hombro",
  leftHandRightShoulder: "hombro",
  armsOut: "avion",
  rightArmOut: "avion",
  leftArmOut: "avion",
  leanRight: "inclinar",
  leanLeft: "inclinar",
  rightArmLeftKnee: "combo",
  leftArmRightKnee: "combo",
  rightUpLeftOut: "cruzar",
  leftUpRightOut: "cruzar",
  hug: "abrazo",
  palmsTogether: "palmas",
  bigHeart: "corazon",
  rightHandLeftKnee: "manoRodilla",
  leftHandRightKnee: "manoRodilla",
};

// Articulaciones que trabajan (para marcarlas sobre el cuerpo).
export function articulaciones(m: SimonMove): Joint[] {
  switch (m) {
    case "rightArmUp":
    case "rightArmOut":
      return ["rightWrist"];
    case "leftArmUp":
    case "leftArmOut":
      return ["leftWrist"];
    case "bothArmsUp":
    case "handsOnHead":
    case "clapAbove":
    case "armsOut":
    case "hug":
    case "palmsTogether":
      return ["rightWrist", "leftWrist"];
    case "bigHeart":
      return ["rightWrist", "leftWrist", "rightElbow", "leftElbow"];
    case "rightKneeUp":
      return ["rightKnee"];
    case "leftKneeUp":
      return ["leftKnee"];
    case "rightHandLeftShoulder":
      return ["rightWrist", "leftShoulder"];
    case "leftHandRightShoulder":
      return ["leftWrist", "rightShoulder"];
    case "leanRight":
    case "leanLeft":
      return ["neck"];
    case "rightArmLeftKnee":
      return ["rightWrist", "leftKnee"];
    case "leftArmRightKnee":
      return ["leftWrist", "rightKnee"];
    case "rightUpLeftOut":
      return ["rightWrist", "leftWrist"];
    case "leftUpRightOut":
      return ["leftWrist", "rightWrist"];
    case "rightHandLeftKnee":
      return ["rightWrist", "leftKnee"];
    case "leftHandRightKnee":
      return ["leftWrist", "rightKnee"];
  }
}

// Para el anillo que se llena al sostener: lo que se mueve y, en los de
// tocar, adónde va la mano (el hombro o la rodilla del otro lado).
export function destinos(m: SimonMove): Joint[] {
  switch (m) {
    case "rightHandLeftShoulder":
      return ["leftShoulder"];
    case "leftHandRightShoulder":
      return ["rightShoulder"];
    case "hug":
      return ["leftShoulder", "rightShoulder"];
    case "rightHandLeftKnee":
      return ["leftKnee"];
    case "leftHandRightKnee":
      return ["rightKnee"];
    default:
      return [];
  }
}
export const mueve = (m: SimonMove): Joint[] => {
  const d = new Set(destinos(m));
  return articulaciones(m).filter((j) => !d.has(j));
};

// Movimientos de la ruleta en cada nivel (mismo orden que el Swift).
export function ruleta(nivel: number): SimonMove[] {
  switch (nivel) {
    case 1:
      return ["rightArmUp", "leftKneeUp", "bothArmsUp", "handsOnHead", "leftArmUp", "rightKneeUp", "palmsTogether", "clapAbove"];
    case 2:
      return ["rightHandLeftShoulder", "armsOut", "leanLeft", "bigHeart", "rightKneeUp", "leftArmOut", "leftHandRightShoulder", "rightArmOut", "leanRight", "leftKneeUp"];
    default:
      return ["rightArmLeftKnee", "hug", "leftUpRightOut", "leanRight", "rightHandLeftKnee", "leftArmRightKnee", "armsOut", "rightUpLeftOut", "leanLeft", "leftHandRightKnee"];
  }
}

export const consignaMayuscula = (m: SimonMove) => CONSIGNA[m].charAt(0).toUpperCase() + CONSIGNA[m].slice(1);
