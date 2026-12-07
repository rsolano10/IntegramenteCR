import { JOINTS, type Joint, type PoseFrame, type Punto } from "./tipos";

// Filtro One Euro por articulación y eje: suaviza el temblor de MediaPipe sin
// agregar retraso cuando el movimiento es rápido (Casiez y otros, 2012).
// Valores de partida; se ajustan con los datos de la validación (P3).
export const ONE_EURO = {
  // Corte mínimo (Hz): más bajo, más suave en reposo.
  minCutoff: 1.2,
  // Cuánto sube el corte con la velocidad: más alto, menos retraso al moverse.
  beta: 0.02,
  // Corte de la derivada (Hz).
  dCutoff: 1.0,
};

const alfa = (corte: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * corte);
  return 1 / (1 + tau / dt);
};

export class OneEuro {
  private x: number | null = null;
  private dx = 0;
  private t: number | null = null;
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  constructor(minCutoff = ONE_EURO.minCutoff, beta = ONE_EURO.beta, dCutoff = ONE_EURO.dCutoff) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  // t en segundos.
  filtrar(valor: number, t: number): number {
    if (this.x === null || this.t === null || t <= this.t) {
      this.x = valor;
      this.t = t;
      this.dx = 0;
      return valor;
    }
    const dt = t - this.t;
    this.t = t;
    const dxCrudo = (valor - this.x) / dt;
    const ad = alfa(this.dCutoff, dt);
    this.dx = ad * dxCrudo + (1 - ad) * this.dx;
    const corte = this.minCutoff + this.beta * Math.abs(this.dx);
    const a = alfa(corte, dt);
    this.x = a * valor + (1 - a) * this.x;
    return this.x;
  }

  reiniciar() {
    this.x = null;
    this.t = null;
    this.dx = 0;
  }
}

// Cuánto se sostiene un punto que dejó de verse (solo para dibujar).
export const SOSTENER_MS = 300;

// Suaviza cada articulación y sostiene unos instantes las que se pierden.
export class SuavizadorPose {
  private filtros = new Map<string, OneEuro>();
  private ultimos = new Map<Joint, { p: Punto; c: number; t: number }>();

  private filtro(clave: string) {
    let f = this.filtros.get(clave);
    if (!f) {
      f = new OneEuro();
      this.filtros.set(clave, f);
    }
    return f;
  }

  aplicar(pose: PoseFrame): PoseFrame {
    const t = pose.timestamp / 1000;
    const joints: PoseFrame["joints"] = {};
    const confidence: PoseFrame["confidence"] = {};
    const held: Joint[] = [];
    for (const j of JOINTS) {
      const crudo = pose.joints[j];
      if (crudo) {
        const p = { x: this.filtro(`${j}.x`).filtrar(crudo.x, t), y: this.filtro(`${j}.y`).filtrar(crudo.y, t) };
        joints[j] = p;
        confidence[j] = pose.confidence[j] ?? 0;
        this.ultimos.set(j, { p, c: confidence[j] ?? 0, t: pose.timestamp });
      } else {
        const u = this.ultimos.get(j);
        if (u && pose.timestamp - u.t <= SOSTENER_MS) {
          joints[j] = u.p;
          confidence[j] = u.c;
          held.push(j);
        } else {
          this.filtro(`${j}.x`).reiniciar();
          this.filtro(`${j}.y`).reiniciar();
          this.ultimos.delete(j);
        }
      }
    }
    return { joints, confidence, aspect: pose.aspect, timestamp: pose.timestamp, held };
  }

  reiniciar() {
    this.filtros.clear();
    this.ultimos.clear();
  }
}
