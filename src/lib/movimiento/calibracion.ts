import { rodillaDe } from "./pose/metricas";
import { anchoHombros, type PoseFrame, type Side } from "./pose/tipos";
import type { KneeLift } from "./simon/detector";

// Calibración de rodillas (port de la parte KneeLift de CalibrationWizard.swift).
// Sentada en reposo se toma la altura neutra de cada rodilla; después se pide
// levantar cada una lo más alto que sea cómodo y sostener. El valor es la
// elevación máxima en anchos de hombro: (reposo - rodilla.y) / ancho.
// La meta del juego es el 55 % de ese máximo, con piso de 0,08 (detector.ts).

export const PASOS_CALIBRACION = { reposoSeg: 3, cuentaSeg: 3, registroSeg: 4, intentos: 2 } as const;

export class MedidorRodilla {
  private reposo: number[] = [];
  private anchos: number[] = [];
  neutral: number | null = null;
  mejor = 0;
  actual = 0;
  private s: Side;

  constructor(lado: Side) {
    this.s = lado;
  }

  // Durante el reposo (sentada, quieta).
  muestraReposo(p: PoseFrame) {
    const k = rodillaDe(this.s, p);
    const w = anchoHombros(p);
    if (k) this.reposo.push(k.y);
    if (w) this.anchos.push(w);
  }

  // Al arrancar cada intento: la altura neutra es el promedio del reposo.
  fijarNeutral() {
    if (this.reposo.length) this.neutral = this.reposo.reduce((a, b) => a + b, 0) / this.reposo.length;
    this.mejor = 0;
    this.actual = 0;
  }

  // Durante el intento: la elevación en anchos de hombro (máximo del intento).
  muestra(p: PoseFrame) {
    const k = rodillaDe(this.s, p);
    const w = anchoHombros(p);
    if (this.neutral === null || !k || !w) return;
    this.actual = Math.max(0, (this.neutral - k.y) / w);
    this.mejor = Math.max(this.mejor, this.actual);
  }

  get anchoHombros() {
    return this.anchos.length ? this.anchos.reduce((a, b) => a + b, 0) / this.anchos.length : null;
  }
}

// Promedio de los intentos de cada lado (como el Swift); un intento casi en
// cero no cuenta.
export function resultadoRodillas(intentos: Record<Side, number[]>): KneeLift {
  const prom = (xs: number[]) => {
    const v = xs.filter((x) => x > 0.01);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 1000) / 1000 : null;
  };
  return { right: prom(intentos.right), left: prom(intentos.left) };
}
