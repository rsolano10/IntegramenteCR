import { cuello, elevacionBrazo, inclinacionLateral, largoTronco, palma, rodillaDe } from "../pose/metricas";
import { anchoHombros, distancia, hombro, muneca, punto, rodilla as jointRodilla, type Joint, type PoseFrame, type Punto, type Side } from "../pose/tipos";
import { espejo, type SimonMove } from "./movimientos";
import { ANGULOS, SALIDA, UMBRALES } from "./reglas";

// Reconoce los movimientos sobre la pose 2D (espacio espejado). Port de
// SimonDetector (SimonMoves.swift): mismos umbrales, mismas partes y mismas
// pistas. Los umbrales viven en reglas.ts (UMBRALES) para ajustarlos con los
// datos de la validación.

// Elevación máxima cómoda de cada rodilla, en anchos de hombro (calibración).
export interface KneeLift {
  right?: number | null;
  left?: number | null;
}

// Pista durante una orden: una parte equivocada (se corrige) o una que falta (se anima).
export interface SimonHint {
  kind: "wrongPart" | "missingPart";
  // Clave de la frase de Clara sin «hint-» (frases.json).
  key: string;
  joints: Joint[];
}

export class SimonDetector {
  // Altura de reposo de cada rodilla y la inclinación neutra del tronco,
  // tomadas en vivo mientras la persona está quieta.
  kneeNeutral: Partial<Record<Side, number>> = {};
  leanNeutral = 0;
  knees: KneeLift | null;
  // Histéresis: lo que valía cada pieza en la última consulta («up:right»…).
  // Dentro de un mismo cuadro da siempre lo mismo: si entró, también sigue.
  private memoria = new Map<string, boolean>();

  // Una pieza con histéresis: `entra` con el umbral de arriba, `sigue` con
  // el de salida (más holgado).
  con(clave: string, entra: () => boolean, sigue: () => boolean): boolean {
    const antes = this.memoria.get(clave) ?? false;
    const v = antes ? sigue() : entra();
    this.memoria.set(clave, v);
    return v;
  }

  // Al empezar cada orden (y en las pruebas): sin memoria.
  olvidar() {
    this.memoria.clear();
  }

  // Ángulos 3D (si la pose los trae). Se apaga para comparar con el 2D solo.
  usarAngulos: boolean;

  constructor(knees: KneeLift | null = null, opciones: { usarAngulos?: boolean } = {}) {
    this.knees = knees;
    this.usarAngulos = opciones.usarAngulos ?? ANGULOS.usar;
  }

  // Port de SimonDetector.kneeGoal: 55 % de su máximo calibrado (con piso
  // prudente); sin calibración, 0,16 hombros.
  kneeGoal(s: Side): number {
    const v = this.knees?.[s];
    return typeof v === "number" && v > 0 ? Math.max(UMBRALES.rodillaPiso, v * UMBRALES.rodillaFraccion) : UMBRALES.rodillaSinCalibracion;
  }

  // Port de SimonDetector.kneeProgress: qué tan levantada está la rodilla
  // respecto de su meta (0..>1).
  kneeProgress(s: Side, pose: PoseFrame): number {
    const w = anchoHombros(pose);
    const neutral = this.kneeNeutral[s];
    const k = rodillaDe(s, pose);
    if (w === null || neutral === undefined || !k) return 0;
    return Math.max(0, (neutral - k.y) / w / this.kneeGoal(s));
  }

  detect(m: SimonMove, pose: PoseFrame): boolean {
    const p = partes(pose, this);
    if (!p) return false;
    switch (m) {
      case "rightArmUp":
        return p.up("right");
      case "leftArmUp":
        return p.up("left");
      case "bothArmsUp":
        return p.up("right") && p.up("left");
      case "handsOnHead":
        return p.onHead("right") && p.onHead("left");
      case "clapAbove":
        return p.up("right") && p.up("left") && p.wristsTogether();
      case "palmsTogether":
        return p.palmsTogetherState() === 1;
      case "bigHeart":
        // Manos juntas sobre la cabeza y codos bien abiertos (si no, es un aplauso).
        return p.up("right") && p.up("left") && p.near(punto(pose, "rightWrist"), punto(pose, "leftWrist"), UMBRALES.corazonManos) && p.elbowsWideHigh();
      case "rightKneeUp":
        return p.knee("right");
      case "leftKneeUp":
        return p.knee("left");
      case "rightHandLeftShoulder":
        return p.touchShoulder("right", "left");
      case "leftHandRightShoulder":
        return p.touchShoulder("left", "right");
      case "armsOut":
        return p.out("right") && p.out("left");
      case "rightArmOut":
        return p.out("right");
      case "leftArmOut":
        return p.out("left");
      case "leanRight":
        return p.lean("right");
      case "leanLeft":
        return p.lean("left");
      case "rightArmLeftKnee":
        return p.up("right") && p.knee("left");
      case "leftArmRightKnee":
        return p.up("left") && p.knee("right");
      case "rightUpLeftOut":
        return p.up("right") && p.out("left");
      case "leftUpRightOut":
        return p.up("left") && p.out("right");
      case "hug":
        return p.touchShoulder("right", "left") && p.touchShoulder("left", "right");
      case "rightHandLeftKnee":
        return p.touchKnee("right", "left");
      case "leftHandRightKnee":
        return p.touchKnee("left", "right");
    }
  }

  // Port de SimonDetector.diagnose: qué decir si la orden todavía no está
  // cumplida. El error de lado completo lo maneja el juego aparte.
  diagnose(m: SimonMove, pose: PoseFrame): SimonHint | null {
    const p = partes(pose, this);
    if (!p) return null;
    const s = (x: Side) => (x === "right" ? "right" : "left");
    const otro = (x: Side): Side => (x === "right" ? "left" : "right");
    const wrong = (key: string, joints: Joint[]): SimonHint => ({ kind: "wrongPart", key, joints });
    const missing = (key: string, joints: Joint[]): SimonHint => ({ kind: "missingPart", key, joints });
    const anyKneeUp = p.knee("right") || p.knee("left");
    const anyArmUp = p.up("right") || p.up("left");
    const kneeArriba = (): Side => (p.knee("right") ? "right" : "left");

    switch (m) {
      case "rightArmUp":
      case "leftArmUp": {
        const side: Side = m === "rightArmUp" ? "right" : "left";
        if (anyKneeUp && !anyArmUp) return wrong(`was-arm-${s(side)}`, [jointRodilla(kneeArriba())]);
        return null;
      }
      case "rightKneeUp":
      case "leftKneeUp": {
        const side: Side = m === "rightKneeUp" ? "right" : "left";
        if (anyArmUp && !anyKneeUp) return wrong(`was-knee-${s(side)}`, [p.up("right") ? "rightWrist" : "leftWrist"]);
        const prog = p.kneeProgress(side);
        if (prog > UMBRALES.rodillaPistaDesde && prog < 1) return missing("knee-higher", [jointRodilla(side)]);
        return null;
      }
      case "bothArmsUp":
        if (p.up("right") !== p.up("left")) return missing("both-arms", [p.up("right") ? "leftWrist" : "rightWrist"]);
        if (anyKneeUp && !anyArmUp) return wrong("was-arms", [jointRodilla(kneeArriba())]);
        return null;
      case "handsOnHead":
        if (p.onHead("right") !== p.onHead("left")) return missing("both-hands", [p.onHead("right") ? "leftWrist" : "rightWrist"]);
        return null;
      case "clapAbove":
        if (p.up("right") && p.up("left") && !p.wristsTogether()) return missing("clap-together", ["rightWrist", "leftWrist"]);
        if (p.up("right") !== p.up("left")) return missing("both-arms", [p.up("right") ? "leftWrist" : "rightWrist"]);
        return null;
      case "palmsTogether":
        if (p.palmsTogetherState() === 2) return missing("palms-higher", ["rightWrist", "leftWrist"]);
        return null;
      case "bigHeart":
        if (p.up("right") && p.up("left") && !p.elbowsWideHigh()) return missing("heart-elbows", ["rightElbow", "leftElbow"]);
        if (p.up("right") && p.up("left") && p.elbowsWideHigh()) return missing("heart-hands", ["rightWrist", "leftWrist"]);
        return null;
      case "armsOut":
        if (p.out("right") !== p.out("left")) return missing("both-arms-out", [p.out("right") ? "leftWrist" : "rightWrist"]);
        return null;
      case "rightArmOut":
      case "leftArmOut": {
        const side: Side = m === "rightArmOut" ? "right" : "left";
        if (p.up(side) && !p.out(side)) return missing("out-not-up", [muneca(side)]);
        return null;
      }
      case "leanRight":
      case "leanLeft": {
        const side: Side = m === "leanRight" ? "right" : "left";
        const d = p.leanDelta();
        if (d !== null && (side === "right" ? d : -d) > UMBRALES.inclinacionPista) return missing("lean-more", ["neck"]);
        return null;
      }
      case "rightHandLeftShoulder":
      case "leftHandRightShoulder": {
        const hand: Side = m === "rightHandLeftShoulder" ? "right" : "left";
        if (p.touchShoulder(hand, hand)) return wrong(`cross-shoulder-${s(otro(hand))}`, [muneca(hand)]);
        if (p.touchShoulder(otro(hand), otro(hand))) return wrong(`hand-${s(hand)}`, [muneca(otro(hand))]);
        return null;
      }
      case "hug": {
        const r = p.touchShoulder("right", "left");
        const l = p.touchShoulder("left", "right");
        if (r !== l) return missing("both-hands", [r ? "leftWrist" : "rightWrist"]);
        return null;
      }
      case "rightHandLeftKnee":
      case "leftHandRightKnee": {
        const hand: Side = m === "rightHandLeftKnee" ? "right" : "left";
        if (p.touchKnee(hand, hand)) return wrong(`cross-knee-${s(otro(hand))}`, [muneca(hand)]);
        if (p.touchKnee(otro(hand), otro(hand))) return wrong(`hand-${s(hand)}`, [muneca(otro(hand))]);
        return null;
      }
      case "rightArmLeftKnee":
      case "leftArmRightKnee": {
        const arm: Side = m === "rightArmLeftKnee" ? "right" : "left";
        const kn = otro(arm);
        const armOK = p.up(arm);
        const kneeOK = p.knee(kn);
        const wrongArm = p.up(otro(arm)) && !armOK;
        const wrongKnee = p.knee(arm) && !kneeOK;
        if (armOK && wrongKnee) return wrong(`part-knee-${s(kn)}`, [jointRodilla(arm)]);
        if (kneeOK && wrongArm) return wrong(`part-arm-${s(arm)}`, [muneca(otro(arm))]);
        if (armOK && !kneeOK) return missing(`add-knee-${s(kn)}`, [jointRodilla(kn)]);
        if (kneeOK && !armOK) return missing(`add-arm-${s(arm)}`, [muneca(arm)]);
        return null;
      }
      case "rightUpLeftOut":
      case "leftUpRightOut": {
        const upSide: Side = m === "rightUpLeftOut" ? "right" : "left";
        const outSide = otro(upSide);
        if (p.up(outSide) && !p.up(upSide)) return wrong(`part-up-${s(upSide)}`, [muneca(outSide)]);
        if (p.up(upSide) && !p.out(outSide)) return missing(`add-out-${s(outSide)}`, [muneca(outSide)]);
        if (p.out(outSide) && !p.up(upSide)) return missing(`add-up-${s(upSide)}`, [muneca(upSide)]);
        return null;
      }
    }
  }

  // Port de SimonDetector.isAtRest: sin ningún movimiento de la lista (para
  // no arrancar una orden con los brazos arriba).
  isAtRest(pose: PoseFrame): boolean {
    const lista: SimonMove[] = ["rightArmUp", "leftArmUp", "rightKneeUp", "leftKneeUp", "rightArmOut", "leftArmOut", "rightHandLeftShoulder", "leftHandRightShoulder"];
    return !lista.some((m) => this.detect(m, pose));
  }

  // ¿Lo hizo con el otro lado? (el juego lo usa para la corrección de lado).
  detectMirror(m: SimonMove, pose: PoseFrame): boolean {
    const e = espejo(m);
    return e !== null && this.detect(e, pose);
  }
}

// Port de SimonDetector.Parts: las piezas con las que se arman todos los
// movimientos, medidas una vez por cuadro.
function partes(pose: PoseFrame, det: SimonDetector) {
  const width = anchoHombros(pose);
  if (width === null) return null;
  const n = cuello(pose);
  const nose: Punto | null = punto(pose, "nose") ?? (n ? { x: n.x, y: n.y - width * 0.6 } : null);

  const angulo = (s: Side) => (det.usarAngulos ? elevacionBrazo(s, pose) : null);
  // Mano por encima de la nariz (o, con 3D, el brazo bien elevado).
  const arribaCon = (s: Side, holgura: number, grados: number) => {
    const w = punto(pose, muneca(s));
    if (!!w && !!nose && w.y < nose.y + width * holgura) return true;
    const a = angulo(s);
    return !!a && !!w && a.grados >= grados;
  };
  const up = (s: Side) =>
    det.con(
      `up:${s}`,
      () => arribaCon(s, 0, ANGULOS.arriba),
      () => arribaCon(s, SALIDA.arribaHolgura, ANGULOS.arribaSalida),
    );
  // Brazo abierto al costado: muñeca bien afuera del hombro y a su altura.
  // Con 3D, por el ángulo del brazo respecto del tronco (no depende de la
  // inclinación de la cámara); sin 3D, por la posición en la imagen.
  const costadoCon = (s: Side, afuera: number, altura: number, min: number, max: number) => {
    const w = punto(pose, muneca(s));
    const sh = punto(pose, hombro(s));
    if (!w || !sh) return false;
    const sign = s === "right" ? 1 : -1;
    const dx = (w.x - sh.x) * pose.aspect * sign;
    const a = angulo(s);
    if (a) return a.grados >= min && a.grados <= max && a.lateral >= ANGULOS.costadoLateral && dx > width * afuera * 0.7;
    return dx > width * afuera && Math.abs(w.y - sh.y) < width * altura;
  };
  const out = (s: Side) =>
    det.con(
      `out:${s}`,
      () => costadoCon(s, UMBRALES.costadoAfuera, UMBRALES.costadoAltura, ANGULOS.costadoMin, ANGULOS.costadoMax),
      () => costadoCon(s, SALIDA.costadoAfuera, SALIDA.costadoAltura, ANGULOS.costadoMinSalida, ANGULOS.costadoMaxSalida),
    );
  const palm = (s: Side) => palma(s, pose) ?? punto(pose, muneca(s));
  const near = (a: Punto | null, b: Punto | null, factor: number) => !!a && !!b && distancia(pose, a, b) < width * factor;
  const cerca = (clave: string, a: Punto | null, b: Punto | null, entra: number, sigue: number) =>
    det.con(
      clave,
      () => near(a, b, entra),
      () => near(a, b, sigue),
    );
  const kneeProgress = (s: Side) => det.kneeProgress(s, pose);
  const knee = (s: Side) =>
    det.con(
      `knee:${s}`,
      () => kneeProgress(s) >= 1,
      () => kneeProgress(s) >= SALIDA.rodilla,
    );
  // Inclinación respecto de su reposo (positivo: hacia su derecha).
  const leanDelta = () => {
    const l = inclinacionLateral(pose);
    return l === null ? null : l - det.leanNeutral;
  };
  const inclinadoMas = (s: Side, grados: number) => {
    const d = leanDelta();
    if (d === null) return false;
    return s === "right" ? d > grados : d < -grados;
  };
  const lean = (s: Side) =>
    det.con(
      `lean:${s}`,
      () => inclinadoMas(s, UMBRALES.inclinacion),
      () => inclinadoMas(s, SALIDA.inclinacion),
    );
  const touchShoulder = (hand: Side, shoulder: Side) => cerca(`hombro:${hand}:${shoulder}`, palm(hand), punto(pose, hombro(shoulder)), UMBRALES.tocarHombro, SALIDA.tocarHombro);
  const touchKnee = (hand: Side, kn: Side) => cerca(`rodilla:${hand}:${kn}`, palm(hand), rodillaDe(kn, pose), UMBRALES.tocarRodilla, SALIDA.tocarRodilla);
  const wristsTogether = () => cerca("munecas", punto(pose, "rightWrist"), punto(pose, "leftWrist"), UMBRALES.munecasJuntas, SALIDA.munecasJuntas);
  const onHead = (s: Side) => cerca(`cabeza:${s}`, palm(s), nose, UMBRALES.manoCabeza, SALIDA.manoCabeza) && (punto(pose, muneca(s))?.y ?? 1) < (punto(pose, hombro(s))?.y ?? 0);
  const elbowsWideHigh = () => {
    const re = punto(pose, "rightElbow");
    const le = punto(pose, "leftElbow");
    if (!re || !le) return false;
    return Math.abs(re.x - le.x) * pose.aspect > width * UMBRALES.corazonCodos && re.y < (punto(pose, "rightShoulder")?.y ?? 1) && le.y < (punto(pose, "leftShoulder")?.y ?? 1);
  };
  // Palmas juntas: 0 = no; 1 = a la altura del pecho; 2 = juntas pero muy abajo (regazo).
  const palmsTogetherState = (): 0 | 1 | 2 => {
    const r = punto(pose, "rightWrist");
    const l = punto(pose, "leftWrist");
    const neck = cuello(pose);
    const torso = largoTronco(pose);
    if (!r || !l || !neck || torso === null) return 0;
    const mid = { x: (r.x + l.x) / 2, y: (r.y + l.y) / 2 };
    const juntas = det.con(
      "palmas",
      () => distancia(pose, r, l) < width * UMBRALES.palmasJuntas,
      () => distancia(pose, r, l) < width * SALIDA.palmasJuntas,
    );
    if (!(juntas && Math.abs(mid.x - neck.x) * pose.aspect < width * UMBRALES.palmasCentro)) return 0;
    if (mid.y > neck.y && mid.y < neck.y + torso * UMBRALES.palmasPecho) return 1;
    return mid.y >= neck.y + torso * UMBRALES.palmasPecho ? 2 : 0;
  };
  return { width, nose, up, out, palm, near, kneeProgress, knee, leanDelta, lean, touchShoulder, touchKnee, wristsTogether, onHead, elbowsWideHigh, palmsTogetherState };
}
