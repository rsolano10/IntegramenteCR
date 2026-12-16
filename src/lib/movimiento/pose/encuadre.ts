import { cuello, largoTronco } from "./metricas";
import { anchoHombros, punto, tieneTorsoSuperior, type Joint, type PoseFrame } from "./tipos";

// Colocación de la persona sentada frente a la cámara. Port de
// PositionCoach.assess con el perfil `seated` (IntegraMovimiento), mismo orden
// de chequeos y mismos umbrales, más rodillas y muñecas visibles (Simón dice
// las usa).

export type Problema = "sinPersona" | "muyCerca" | "muyLejos" | "correrseIzquierda" | "correrseDerecha" | "faltaRodillas" | "faltaMunecas" | "faltaCadera" | "faltaHombros" | "faltaEspacioArriba" | "ok";

export interface Evaluacion {
  problema: Problema;
  // Para la persona (voseo, corto). Se muestra grande, con «Escuchar».
  texto: string;
  // Para el profesional (cómo corregir el montaje).
  textoProfesional: string;
}

// Perfil «sentado» del Swift.
export const SENTADO = {
  // Largo del tronco aceptado, como fracción del alto (cuadro horizontal).
  rangoTronco: [0.17, 0.32] as const,
  troncoObjetivo: 0.24,
  cuelloY: 0.38,
};

// En vertical la misma persona ocupa una fracción menor del alto.
export const factorCuadro = (aspect: number) => (aspect < 1 ? aspect : 1);
export const troncoNormalizado = (p: PoseFrame) => {
  const t = largoTronco(p);
  return t === null ? null : t / factorCuadro(p.aspect);
};

const ok: Evaluacion = { problema: "ok", texto: "¡Listo! Ya te veo bien.", textoProfesional: "Posición correcta." };
export const SIN_PERSONA: Evaluacion = { problema: "sinPersona", texto: "Sentate frente a la cámara", textoProfesional: "No se detecta a nadie en cuadro." };

const visible = (p: PoseFrame, grupo: Joint[]) => grupo.some((j) => !!punto(p, j));

// Con `rodillas: false` no las pide (para jugar sin movimientos de rodillas
// cuando la cámara no llega a verlas, por ejemplo apoyada en una mesa).
export function evaluarEncuadre(pose: PoseFrame | null, opciones: { rodillas?: boolean } = {}): Evaluacion {
  if (!pose || !tieneTorsoSuperior(pose)) return SIN_PERSONA;
  const n = cuello(pose);
  if (!n) return SIN_PERSONA;

  // 1. Distancia, por el largo del tronco.
  const torso = troncoNormalizado(pose);
  if (torso !== null) {
    if (torso > SENTADO.rangoTronco[1]) return { problema: "muyCerca", texto: "Un paso más atrás", textoProfesional: "Demasiado cerca: un paso hacia atrás." };
    if (torso < SENTADO.rangoTronco[0]) return { problema: "muyLejos", texto: "Acercate un poco", textoProfesional: "Demasiado lejos: un paso hacia la cámara." };
  } else if (n.y > 0.55 || (anchoHombros(pose) ?? 0) > 0.4) {
    return { problema: "muyCerca", texto: "Un paso más atrás", textoProfesional: "No se ve la cadera: alejá a la persona." };
  }

  // 2. Centrado. En espejo: si aparece a la izquierda, se mueve hacia su derecha.
  if (n.x < 0.36) return { problema: "correrseDerecha", texto: "Corré la silla un poquito a tu derecha", textoProfesional: "Corrido hacia un lado: que se mueva hacia su derecha." };
  if (n.x > 0.64) return { problema: "correrseIzquierda", texto: "Corré la silla un poquito a tu izquierda", textoProfesional: "Corrido hacia un lado: que se mueva hacia su izquierda." };

  // 3. Lo necesario para medir: hombros, cadera y, para Simón dice, rodillas y muñecas.
  if (!visible(pose, ["leftShoulder"]) || !visible(pose, ["rightShoulder"])) return { problema: "faltaHombros", texto: "Quedate así, ajustamos la cámara", textoProfesional: "No se ven los hombros: revisá la luz o que nada los tape." };
  if (!visible(pose, ["root", "leftHip", "rightHip"])) return { problema: "faltaCadera", texto: "Quedate así, ajustamos la cámara", textoProfesional: "No se ve la cadera: bajá un poco la cámara o inclinala hacia abajo." };
  if (opciones.rodillas !== false && (!visible(pose, ["leftKnee"]) || !visible(pose, ["rightKnee"]))) return { problema: "faltaRodillas", texto: "Necesito ver las rodillas", textoProfesional: "No se ven las rodillas: inclinala un poco hacia abajo o alejá la silla." };
  if (!visible(pose, ["leftWrist"]) || !visible(pose, ["rightWrist"])) return { problema: "faltaMunecas", texto: "Necesito ver las dos manos", textoProfesional: "No se ven las muñecas: que apoye las manos en los muslos, a la vista." };

  // 4. Espacio arriba para levantar los brazos: el hombro, al menos un tronco
  //    (95 %) por debajo del borde superior.
  const tronco = largoTronco(pose);
  if (tronco !== null) {
    const yHombro = Math.min(pose.joints.leftShoulder?.y ?? 1, pose.joints.rightShoulder?.y ?? 1);
    if (yHombro < tronco * 0.95) return { problema: "faltaEspacioArriba", texto: "Quedate así, ajustamos la cámara", textoProfesional: "Los brazos arriba quedarían fuera: subí la cámara o inclinala un poco hacia arriba." };
  }
  return ok;
}

// Histéresis (port de PositionCoach.update): un mensaje nuevo tiene que
// sostenerse 0,4 s para no parpadear; «listo» exige estar bien un rato.
export class Colocador {
  evaluacion: Evaluacion = SIN_PERSONA;
  okDesde: number | null = null;
  private candidato: Problema = "sinPersona";
  private candidatoDesde = 0;

  // Sin rodillas: juegos que solo usan los brazos (El yigüirro canta).
  private opciones: { rodillas?: boolean };
  constructor(opciones: { rodillas?: boolean } = {}) {
    this.opciones = opciones;
  }

  actualizar(pose: PoseFrame | null, ahoraMs: number): Evaluacion {
    const fresca = evaluarEncuadre(pose, this.opciones);
    if (fresca.problema !== this.candidato) {
      this.candidato = fresca.problema;
      this.candidatoDesde = ahoraMs;
    }
    if (fresca.problema !== this.evaluacion.problema && ahoraMs - this.candidatoDesde >= 400) {
      this.evaluacion = fresca;
      this.okDesde = fresca.problema === "ok" ? ahoraMs : null;
    } else if (fresca.problema === this.evaluacion.problema) {
      this.evaluacion = fresca;
    }
    if (this.evaluacion.problema === "ok" && this.okDesde === null) this.okDesde = ahoraMs;
    return this.evaluacion;
  }

  // Bien ubicada durante `ms` seguidos.
  listo(ahoraMs: number, ms = 1500) {
    return this.okDesde !== null && ahoraMs - this.okDesde >= ms;
  }

  progresoListo(ahoraMs: number, ms = 1500) {
    return this.okDesde === null ? 0 : Math.min(1, (ahoraMs - this.okDesde) / ms);
  }
}
