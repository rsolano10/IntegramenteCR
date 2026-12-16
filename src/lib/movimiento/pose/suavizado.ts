import { JOINTS, type Joint, type PoseFrame, type Punto } from "./tipos";

// Filtro One Euro por articulación y eje: suaviza el temblor de MediaPipe sin
// agregar retraso cuando el movimiento es rápido (Casiez y otros, 2012).
// Las coordenadas van de 0 a 1: un brazo que sube se mueve a 1 o 2 unidades
// por segundo. Con beta 4 el corte pasa de 1 Hz en reposo a 5 o 9 Hz al
// moverse (antes, con 0,02, quedaba casi fijo en 1,2 Hz: unos 130 ms de
// retraso en cada movimiento). Se ajustan con las grabaciones (P3).
export const ONE_EURO = {
  // Corte mínimo (Hz): más bajo, más suave en reposo.
  minCutoff: 1.0,
  // Cuánto sube el corte con la velocidad: más alto, menos retraso al moverse.
  beta: 4,
  // Corte de la derivada (Hz).
  dCutoff: 1.0,
};
// Para dibujar las marcas: casi sin retraso (el temblor chico no se nota en
// un anillo). Nunca decide nada.
export const ONE_EURO_VISTA = { minCutoff: 2.5, beta: 10, dCutoff: 1.0 };
export type ParametrosOneEuro = typeof ONE_EURO;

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
  private parametros: ParametrosOneEuro;

  constructor(parametros: ParametrosOneEuro = ONE_EURO) {
    this.parametros = parametros;
  }

  private filtro(clave: string) {
    let f = this.filtros.get(clave);
    if (!f) {
      f = new OneEuro(this.parametros.minCutoff, this.parametros.beta, this.parametros.dCutoff);
      this.filtros.set(clave, f);
    }
    return f;
  }

  aplicar(pose: PoseFrame): PoseFrame {
    const t = pose.timestamp / 1000;
    const joints: PoseFrame["joints"] = {};
    const confidence: PoseFrame["confidence"] = {};
    const held: Joint[] = [];
    const mundo: PoseFrame["mundo"] = pose.mundo ? {} : undefined;
    for (const j of JOINTS) {
      const crudo = pose.joints[j];
      const m = pose.mundo?.[j];
      if (m && mundo) mundo[j] = { x: this.filtro(`${j}.wx`).filtrar(m.x, t), y: this.filtro(`${j}.wy`).filtrar(m.y, t), z: this.filtro(`${j}.wz`).filtrar(m.z, t) };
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
    return mundo ? { joints, confidence, aspect: pose.aspect, timestamp: pose.timestamp, held, mundo } : { joints, confidence, aspect: pose.aspect, timestamp: pose.timestamp, held };
  }

  reiniciar() {
    this.filtros.clear();
    this.ultimos.clear();
  }
}
