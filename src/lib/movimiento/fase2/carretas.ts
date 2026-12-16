import { rodillaDe } from "../pose/metricas";
import { SIDES, type PoseFrame, type Side } from "../pose/tipos";
import { SimonDetector, type KneeLift } from "../simon/detector";
import type { Ritmo } from "../simon/reglas";

// «El desfile de carretas» (Fase 2): marchar sentado, una rodilla y después
// la otra, al ritmo de un tambor, mientras se dice en voz alta un cantón por
// paso (doble tarea: marcha + evocación). Cada rodilla que sube mueve la
// carreta; al llegar a la meta, la carreta llega a Sarchí.
// Máquina de estados pura (sin React ni DOM), como el juego de Simón.
//   - Un paso es el flanco de subida de una rodilla (con histéresis), medido
//     contra su altura de reposo tomada en vivo mientras la persona está quieta.
//   - Si sube tres veces seguidas la misma rodilla, Clara pide la otra (sin
//     cortar la marcha y como mucho una vez cada 12 s).
//   - Sin cámara: la carreta avanza un paso por cada golpe del tambor.
//   - En casa no se guarda desempeño: solo la telemetría técnica.
// Tiempos en segundos.

export type FaseCarretas = "intro" | "marchando" | "terminado";

export const PASOS = { min: 20, max: 60, porDefecto: 30 } as const;
// Pulsos por minuto del tambor según el ritmo elegido.
export const BPM_CARRETAS: Record<Ritmo, number> = { tranquilo: 60, normal: 75, animado: 90 };
// Rodilla arriba: entra al 75 % de su meta y se rearma al bajar del 35 %.
export const UMBRAL_PASO = { entra: 0.75, sale: 0.35 } as const;
const MISMO_LADO_AVISO = 3;
const ENTRE_AVISOS = 12;
// Sin ver las rodillas más de 1 s: aviso en pantalla (la marcha no se cuenta).
const SIN_VER = 1;
// Sin pasos por 8 s: una ayuda en pantalla.
const AYUDA_QUIETO = 8;

export interface ConfigCarretas {
  pasos: number;
  ritmo: Ritmo;
  sinCamara?: boolean;
  kneeLift?: KneeLift | null;
}

export interface EstadoCarretas {
  fase: FaseCarretas;
  pasos: number;
  meta: number;
  // 0..1: dónde va la carreta.
  progreso: number;
  // Cuántos golpes de tambor van (cambia en cada golpe: el componente lo hace sonar).
  pulso: number;
  // Cada paso contado (para el «tac» de la rueda).
  paso: { n: number; lado: Side | null } | null;
  // Cuánto está subida cada rodilla (0..1), para la marca en pantalla.
  rodillas: Record<Side, number>;
  vozPendiente: { clave: string; ficha: number } | null;
  // No se ven las rodillas (la marcha espera).
  sinVer: boolean;
  // Hace rato que no sube ninguna rodilla.
  ayuda: boolean;
  fraseFinal: string | null;
  celebrar: number | null;
}

export interface JuegoCarretas {
  readonly config: ConfigCarretas;
  comenzar(now: number): EstadoCarretas;
  actualizar(pose: PoseFrame | null, now: number): EstadoCarretas;
  vozTermino(ficha: number, now: number): void;
  terminar(now: number): void;
  estado(): EstadoCarretas;
  // Para la telemetría técnica y la depuración (nunca se muestra a la familia).
  estadisticas(): { pasos: number; alternados: number; avisosOtraRodilla: number; duracion: number };
}

export function pasosValidos(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(PASOS.max, Math.max(PASOS.min, Math.round(v))) : PASOS.porDefecto;
}

export function crearCarretas(config: ConfigCarretas): JuegoCarretas {
  const cfg: ConfigCarretas = { ...config, pasos: pasosValidos(config.pasos) };
  const detector = new SimonDetector(cfg.kneeLift ?? null);
  const intervalo = 60 / BPM_CARRETAS[cfg.ritmo];

  let fase: FaseCarretas = "intro";
  let inicio = 0;
  let marchaDesde = 0;
  let pasos = 0;
  let pulso = 0;
  let proximoPulso = 0;
  let paso: EstadoCarretas["paso"] = null;
  const arriba: Record<Side, boolean> = { left: false, right: false };
  let rodillas: Record<Side, number> = { left: 0, right: 0 };
  let ultimoLado: Side | null = null;
  let mismoLado = 0;
  let alternados = 0;
  let avisos = 0;
  let ultimoAviso = -Infinity;
  let ultimoPaso = 0;
  let sinVerDesde: number | null = null;
  let dichoMitad = false;
  let dichoCasi = false;
  let fraseFinal: string | null = null;
  let celebrar: number | null = null;
  let fin = 0;
  let ahora = 0;
  const muestras: Record<Side, number[]> = { left: [], right: [] };

  let ficha = 0;
  let vozPendiente: EstadoCarretas["vozPendiente"] = null;
  let voiceDone = true;
  let voiceDoneAt = 0;
  let colaVoz: string[] = [];
  function voz(clave: string, ...siguientes: string[]) {
    ficha += 1;
    vozPendiente = { clave, ficha };
    voiceDone = false;
    colaVoz = siguientes;
  }

  // Altura de reposo de cada rodilla: el promedio de lo último visto en quietud.
  function tomarReposo(pose: PoseFrame) {
    for (const s of SIDES) {
      const k = rodillaDe(s, pose);
      if (!k) continue;
      const m = muestras[s];
      m.push(k.y);
      if (m.length > 30) m.shift();
      detector.kneeNeutral[s] = m.reduce((a, b) => a + b, 0) / m.length;
    }
  }

  function contarPaso(lado: Side | null, now: number) {
    pasos += 1;
    paso = { n: pasos, lado };
    ultimoPaso = now;
    if (lado) {
      if (lado === ultimoLado) mismoLado += 1;
      else {
        if (ultimoLado) alternados += 1;
        mismoLado = 1;
      }
      ultimoLado = lado;
      if (mismoLado >= MISMO_LADO_AVISO && now - ultimoAviso > ENTRE_AVISOS && voiceDone) {
        ultimoAviso = now;
        avisos += 1;
        mismoLado = 0;
        voz("carretas-otra");
      }
    }
    const p = pasos / cfg.pasos;
    if (pasos >= cfg.pasos) {
      terminar(now);
      return;
    }
    if (!dichoMitad && p >= 0.5) {
      dichoMitad = true;
      if (voiceDone) voz("carretas-mitad");
    } else if (!dichoCasi && cfg.pasos >= 16 && p >= 0.8) {
      dichoCasi = true;
      if (voiceDone) voz("carretas-casi");
    }
  }

  function terminar(now: number) {
    if (fase === "terminado") return;
    fase = "terminado";
    fin = now;
    celebrar = now;
    fraseFinal = "end-carretas";
    voz("end-carretas");
  }

  function estado(): EstadoCarretas {
    return {
      fase,
      pasos,
      meta: cfg.pasos,
      progreso: Math.min(1, pasos / cfg.pasos),
      pulso,
      paso,
      rodillas: { ...rodillas },
      vozPendiente,
      sinVer: fase === "marchando" && !cfg.sinCamara && sinVerDesde !== null && ahora - sinVerDesde > SIN_VER,
      ayuda: fase === "marchando" && !cfg.sinCamara && ahora - Math.max(ultimoPaso, marchaDesde) > AYUDA_QUIETO,
      fraseFinal,
      celebrar,
    };
  }

  return {
    config: cfg,
    comenzar(now) {
      ahora = now;
      inicio = now;
      fase = "intro";
      voz("intro-carretas", "carretas-cantones");
      return estado();
    },
    actualizar(pose, now) {
      ahora = now;
      if (fase === "terminado") return estado();
      if (fase === "intro") {
        // Mientras Clara explica, se toma el reposo de las rodillas.
        if (pose && detector.isAtRest(pose)) tomarReposo(pose);
        if ((voiceDone && now - voiceDoneAt > 0.6) || now - inicio > 25) {
          fase = "marchando";
          marchaDesde = now;
          ultimoPaso = now;
          proximoPulso = now;
        }
        return estado();
      }
      // El tambor: un golpe por pulso, con el reloj del juego.
      if (now >= proximoPulso) {
        pulso += 1;
        proximoPulso += intervalo;
        // Si la pantalla se trabó, no se acumulan golpes.
        if (proximoPulso < now) proximoPulso = now + intervalo;
        if (cfg.sinCamara) {
          contarPaso(null, now);
          return estado();
        }
      }
      if (cfg.sinCamara) return estado();
      const ven = !!pose && SIDES.every((s) => !!rodillaDe(s, pose));
      if (!ven || !pose) {
        sinVerDesde ??= now;
        rodillas = { left: 0, right: 0 };
        return estado();
      }
      sinVerDesde = null;
      // Sin altura de reposo todavía (no se vieron las rodillas en la intro): se toma ahora.
      if (SIDES.some((s) => detector.kneeNeutral[s] === undefined)) {
        tomarReposo(pose);
        return estado();
      }
      for (const s of SIDES) {
        const prog = detector.kneeProgress(s, pose);
        rodillas[s] = Math.min(1, prog / UMBRAL_PASO.entra);
        if (!arriba[s] && prog >= UMBRAL_PASO.entra) {
          arriba[s] = true;
          contarPaso(s, now);
          if (fase !== "marchando") return estado();
        } else if (arriba[s] && prog < UMBRAL_PASO.sale) arriba[s] = false;
      }
      // Con las dos rodillas abajo, el reposo se ajusta despacio (la persona se acomoda en la silla).
      if (!arriba.left && !arriba.right && SIDES.every((s) => detector.kneeProgress(s, pose) < 0.15)) {
        for (const s of SIDES) {
          const k = rodillaDe(s, pose);
          const n = detector.kneeNeutral[s];
          if (k && n !== undefined) detector.kneeNeutral[s] = n + (k.y - n) * 0.02;
        }
      }
      return estado();
    },
    vozTermino(f, now) {
      if (f !== ficha) return;
      const [siguiente, ...resto] = colaVoz;
      if (siguiente) {
        voz(siguiente, ...resto);
        return;
      }
      voiceDone = true;
      voiceDoneAt = now;
      vozPendiente = null;
    },
    terminar(now) {
      ahora = now;
      terminar(now);
    },
    estado,
    estadisticas() {
      return { pasos, alternados, avisosOtraRodilla: avisos, duracion: Math.max(0, (fase === "terminado" ? fin : ahora) - marchaDesde) };
    },
  };
}
