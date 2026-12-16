import { JOINTS, type Joint, type PoseFrame } from "./pose/tipos";
import { confiable } from "./pose/tipos";
import { SimonDetector, type KneeLift } from "./simon/detector";
import { espejo, type SimonMove } from "./simon/movimientos";
import { RITMO, tiempos, type Modo, type NivelNum } from "./simon/reglas";
import type { ResultadoRonda } from "./simon/juego";

// Grabación de los puntos del cuerpo de una sesión de consultorio (nunca
// video ni imágenes): la pose suavizada a 15 cuadros por segundo, con su
// confianza y los puntos 3D, más los momentos del juego (cada orden, cuándo
// empezó a escuchar y el resultado). Sirve para repetir la sesión con otros
// umbrales (scripts/movimiento/repetir.ts) y ver si la detección coincide con
// lo que observó el equipo. Solo si el profesional lo activa.

export const CUADROS_POR_SEGUNDO = 15;

export interface CuadroGrabado {
  // Segundos desde el inicio.
  t: number;
  // Por articulación (orden de JOINTS): x, y, confianza; null si no se vio.
  p: (number | null)[];
  // Puntos 3D (x, y, z por articulación), si el modelo los dio.
  m?: (number | null)[];
  // Articulaciones sostenidas (no vistas en este cuadro).
  h?: number[];
}

export type EventoGrabado =
  | { t: number; tipo: "orden"; ronda: number; nivel: NivelNum; move: SimonMove; simon: boolean; secuencia?: SimonMove[]; kneeNeutral: Partial<Record<"left" | "right", number>>; leanNeutral: number }
  | { t: number; tipo: "escuchando"; ronda: number }
  | { t: number; tipo: "resultado"; ronda: number; outcome: ResultadoRonda; did: string | null };

export interface Grabacion {
  version: 1;
  inicio: string;
  modo: Modo;
  aspect: number;
  modelo: string | null;
  kneeLift: KneeLift | null;
  cuadros: CuadroGrabado[];
  eventos: EventoGrabado[];
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

export class GrabadorPose {
  private g: Grabacion;
  private t0: number | null = null;
  private ultimo = -1;

  constructor(datos: { modo: Modo; modelo: string | null; kneeLift: KneeLift | null }) {
    this.g = { version: 1, inicio: new Date().toISOString(), modo: datos.modo, aspect: 16 / 9, modelo: datos.modelo, kneeLift: datos.kneeLift, cuadros: [], eventos: [] };
  }

  private rel(tSeg: number) {
    this.t0 ??= tSeg;
    return r3(tSeg - this.t0);
  }

  // tSeg: segundos (el reloj del juego).
  cuadro(pose: PoseFrame | null, tSeg: number) {
    if (!pose) return;
    const t = this.rel(tSeg);
    if (this.ultimo >= 0 && t - this.ultimo < 1 / CUADROS_POR_SEGUNDO - 0.005) return;
    this.ultimo = t;
    this.g.aspect = pose.aspect;
    const p: (number | null)[] = [];
    const m: (number | null)[] = [];
    for (const j of JOINTS) {
      const pt = pose.joints[j];
      p.push(pt ? r3(pt.x) : null, pt ? r3(pt.y) : null, pt ? r3(pose.confidence[j] ?? 0) : null);
      const w = pose.mundo?.[j];
      m.push(w ? r3(w.x) : null, w ? r3(w.y) : null, w ? r3(w.z) : null);
    }
    const c: CuadroGrabado = { t, p };
    if (pose.mundo) c.m = m;
    if (pose.held?.length) c.h = pose.held.map((j) => JOINTS.indexOf(j));
    this.g.cuadros.push(c);
  }

  evento(e: EventoGrabado extends infer T ? (T extends unknown ? Omit<T, "t"> : never) : never, tSeg: number) {
    this.g.eventos.push({ ...e, t: this.rel(tSeg) } as EventoGrabado);
  }

  get datos(): Grabacion {
    return this.g;
  }

  // JSON comprimido con gzip si el navegador sabe (si no, JSON sin comprimir).
  async archivo(): Promise<{ blob: Blob; gzip: boolean }> {
    const json = JSON.stringify(this.g);
    if (typeof CompressionStream !== "undefined") {
      const flujo = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
      return { blob: await new Response(flujo).blob(), gzip: true };
    }
    return { blob: new Blob([json], { type: "application/json" }), gzip: false };
  }
}

// Un cuadro grabado, de vuelta a pose.
export function poseDeCuadro(c: CuadroGrabado, aspect: number): PoseFrame {
  const joints: PoseFrame["joints"] = {};
  const confidence: PoseFrame["confidence"] = {};
  const mundo: PoseFrame["mundo"] = c.m ? {} : undefined;
  JOINTS.forEach((j: Joint, i) => {
    const x = c.p[i * 3];
    const y = c.p[i * 3 + 1];
    if (x !== null && y !== null && x !== undefined && y !== undefined) {
      joints[j] = { x, y };
      confidence[j] = c.p[i * 3 + 2] ?? 0;
    }
    if (mundo && c.m) {
      const [mx, my, mz] = [c.m[i * 3], c.m[i * 3 + 1], c.m[i * 3 + 2]];
      if (mx !== null && my !== null && mz !== null) mundo[j] = { x: mx, y: my, z: mz };
    }
  });
  const held = (c.h ?? []).map((i) => JOINTS[i]);
  return { joints, confidence, aspect, timestamp: c.t * 1000, held, ...(mundo ? { mundo } : {}) };
}

export interface RondaRepetida {
  ronda: number;
  move: SimonMove;
  simon: boolean;
  grabado: ResultadoRonda;
  // Con los umbrales de ahora: ¿se habría contado? (en las trampas: ¿se habría
  // tomado como que se movió?)
  ahora: "cuenta" | "no cuenta" | "se movió" | "quieto";
  // El sostener más alto alcanzado (0..1).
  sostenerMax: number;
  // Segundos desde que empezó a escuchar hasta contar (si contó).
  reaccion: number | null;
  coincide: boolean;
}

// Repite las órdenes de una grabación con el detector de ahora (o con otras
// opciones) y compara con lo que pasó en la sesión.
export function repetirGrabacion(g: Grabacion, opciones: { usarAngulos?: boolean } = {}): RondaRepetida[] {
  const salida: RondaRepetida[] = [];
  const ordenes = g.eventos.filter((e): e is Extract<EventoGrabado, { tipo: "orden" }> => e.tipo === "orden");
  for (const o of ordenes) {
    const escucha = g.eventos.find((e) => e.tipo === "escuchando" && e.ronda === o.ronda && e.t >= o.t);
    const res = g.eventos.find((e): e is Extract<EventoGrabado, { tipo: "resultado" }> => e.tipo === "resultado" && e.ronda === o.ronda && e.t >= o.t);
    if (!escucha || !res || res.outcome === "skipped") continue;
    const det = new SimonDetector(g.kneeLift, opciones);
    det.kneeNeutral = { ...o.kneeNeutral };
    det.leanNeutral = o.leanNeutral;
    const r = tiempos(g.modo, o.nivel);
    // Lo que duró la ronda más un segundo de gracia, sin pasar la ventana.
    const hasta = Math.min(res.t + 1, escucha.t + (o.simon ? r.window * (o.secuencia ? RITMO.ventanaSecuencia : 1) + 6 : r.trapWindow + 1));
    const cuadros = g.cuadros.filter((c) => c.t >= escucha.t && c.t <= hasta);
    let hold = 0;
    let max = 0;
    let paso = 0;
    let atrapado = 0;
    let reaccion: number | null = null;
    let antes = escucha.t;
    for (const c of cuadros) {
      const dt = Math.min(0.2, Math.max(0, c.t - antes));
      antes = c.t;
      const pose = confiable(poseDeCuadro(c, g.aspect));
      const meta = o.secuencia ? o.secuencia[paso] : o.move;
      if (o.simon) {
        const hace = det.detect(meta, pose);
        hold = hace ? Math.min(1, hold + dt / r.hold) : Math.max(0, hold - dt / r.hold);
        max = Math.max(max, hold);
        if (hold >= 1) {
          if (o.secuencia && paso === 0) {
            paso = 1;
            hold = 0;
            det.olvidar();
            continue;
          }
          reaccion = Math.round((c.t - escucha.t) * 100) / 100;
          break;
        }
      } else {
        const e = espejo(o.move);
        const movio = det.detect(o.move, pose) || (e !== null && det.detect(e, pose));
        atrapado = movio ? atrapado + dt / (r.hold * RITMO.fraccionTrampa) : Math.max(0, atrapado - dt / r.hold);
        max = Math.max(max, Math.min(1, atrapado));
        if (atrapado >= 1) break;
      }
    }
    const ahora: RondaRepetida["ahora"] = o.simon ? (reaccion !== null ? "cuenta" : "no cuenta") : atrapado >= 1 ? "se movió" : "quieto";
    const grabadoBien = o.simon ? ["ok", "fixed"].includes(res.outcome) : res.outcome === "avoided";
    const ahoraBien = ahora === "cuenta" || ahora === "quieto";
    salida.push({ ronda: o.ronda, move: o.move, simon: o.simon, grabado: res.outcome, ahora, sostenerMax: Math.round(max * 100) / 100, reaccion, coincide: grabadoBien === ahoraBien });
  }
  return salida;
}
