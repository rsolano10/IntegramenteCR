import type { Azar } from "../../actividades/azar";
import { palma, rodillaDe } from "../pose/metricas";
import { anchoHombros, distancia, SIDES, type PoseFrame, type Side } from "../pose/tipos";
import { FACTOR_RITMO, type Ritmo } from "../simon/reglas";

// «La lluvia en el zinc» (Fase 2): llueve en el techo y cada gota cae en un
// lado; la persona mira y escucha el patrón y lo repite con palmadas en las
// rodillas. Memoria de trabajo secuencial + coordinación; desde el nivel 2,
// también palmadas cruzadas (la mano derecha a la rodilla izquierda).
// Máquina de estados pura (sin React ni DOM).
//   - Una palmada es el paso de la palma de «lejos» a «cerca» de una rodilla
//     (con histéresis): se rearma al alejarse. Una mano quieta sobre la
//     rodilla no cuenta dos veces.
//   - El patrón crece de a una gota tras cada acierto; tras dos fallos
//     seguidos, una gota menos. Tras un fallo, se repite el mismo.
//   - Sin cámara: se muestra el patrón y la persona toca «Listo».
//   - En casa no se guarda desempeño: solo la telemetría técnica.
// Tiempos en segundos.

export type FaseLluvia = "intro" | "mostrando" | "turno" | "resultado" | "terminado";
export type NivelLluvia = 1 | 2 | 3;

export interface Golpe {
  mano: Side;
  rodilla: Side;
}

export const PATRONES = { min: 4, max: 10, porDefecto: 6 } as const;
// Distancias palma-rodilla en anchos de hombro.
export const UMBRAL_PALMADA = { cerca: 0.32, lejos: 0.55 } as const;
const LARGO: Record<NivelLluvia, { desde: number; hasta: number }> = { 1: { desde: 2, hasta: 5 }, 2: { desde: 2, hasta: 6 }, 3: { desde: 3, hasta: 7 } };
// Cada cuánto cae una gota al mostrar (por el factor de pausa del ritmo).
const ENTRE_GOTAS = 1.0;
// Para cada palmada (por el factor de ventana del ritmo).
const VENTANA_GOLPE = 6;
const CHANCE_CRUZADO = 0.4;
const SIN_VER = 1;

export interface ConfigLluvia {
  patrones: number;
  nivel: NivelLluvia;
  ritmo: Ritmo;
  sinCamara?: boolean;
}

export interface EstadoLluvia {
  fase: FaseLluvia;
  // Qué patrón va (0..) y cuántos hay.
  ronda: number;
  rondas: number;
  patron: Golpe[];
  // Mostrando: la gota que está cayendo. Turno: cuántas palmadas van bien.
  indice: number;
  // Cada gota que cae o palmada que se reconoce (el componente la hace sonar).
  gota: { n: number; golpe: Golpe; tipo: "muestra" | "palmada" | "equivocada" } | null;
  vozPendiente: { clave: string; ficha: number } | null;
  resultado: { clave: string; positivo: boolean } | null;
  // Turno sin cámara: se espera «Listo».
  esperaListo: boolean;
  // Turno: la cámara no ve las manos o las rodillas (el reloj espera).
  sinVer: boolean;
  escuchando: boolean;
  fraseFinal: string | null;
  celebrar: number | null;
}

export interface JuegoLluvia {
  readonly config: ConfigLluvia;
  comenzar(now: number): EstadoLluvia;
  actualizar(pose: PoseFrame | null, now: number): EstadoLluvia;
  vozTermino(ficha: number, now: number): void;
  // Sin cámara: «Listo».
  listo(now: number): void;
  terminar(now: number): void;
  estado(): EstadoLluvia;
  estadisticas(): { patrones: number; aciertos: number; largoMaximo: number };
}

export function patronesValidos(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(PATRONES.max, Math.max(PATRONES.min, Math.round(v))) : PATRONES.porDefecto;
}

// Un patrón de gotas: en el nivel 1, cada mano a su rodilla; desde el 2,
// también cruzadas. Nunca tres gotas iguales seguidas.
export function crearPatron(largo: number, nivel: NivelLluvia, azar: Azar): Golpe[] {
  const p: Golpe[] = [];
  while (p.length < largo) {
    const rodilla: Side = azar() < 0.5 ? "left" : "right";
    const cruzado = nivel >= 2 && azar() < CHANCE_CRUZADO;
    const g: Golpe = { mano: cruzado ? (rodilla === "left" ? "right" : "left") : rodilla, rodilla };
    const n = p.length;
    if (n >= 2 && igual(p[n - 1], g) && igual(p[n - 2], g)) continue;
    p.push(g);
  }
  return p;
}
const igual = (a: Golpe, b: Golpe) => a.mano === b.mano && a.rodilla === b.rodilla;

// Palmadas: lleva el estado de cada mano entre cuadros.
export class DetectorPalmadas {
  private armada: Record<Side, boolean> = { left: false, right: false };

  // Las palmadas nuevas de este cuadro (a lo sumo una por mano).
  palmadas(pose: PoseFrame): Golpe[] {
    const w = anchoHombros(pose);
    if (w === null) return [];
    const nuevas: Golpe[] = [];
    for (const mano of SIDES) {
      const p = palma(mano, pose);
      if (!p) continue;
      let cercana: Side | null = null;
      let min = Infinity;
      for (const r of SIDES) {
        const k = rodillaDe(r, pose);
        if (!k) continue;
        const d = distancia(pose, p, k) / w;
        if (d < min) {
          min = d;
          cercana = r;
        }
      }
      if (cercana === null) continue;
      if (this.armada[mano] && min < UMBRAL_PALMADA.cerca) {
        this.armada[mano] = false;
        nuevas.push({ mano, rodilla: cercana });
      } else if (!this.armada[mano] && min > UMBRAL_PALMADA.lejos) this.armada[mano] = true;
    }
    return nuevas;
  }

  // Al empezar un turno: hay que levantar la mano antes de la primera palmada.
  olvidar() {
    this.armada = { left: false, right: false };
  }
}

export function crearLluvia(config: ConfigLluvia, azar: Azar): JuegoLluvia {
  const cfg: ConfigLluvia = { ...config, patrones: patronesValidos(config.patrones) };
  const f = FACTOR_RITMO[cfg.ritmo];
  const entreGotas = ENTRE_GOTAS * f.pausa;
  const ventanaGolpe = VENTANA_GOLPE * f.ventana;
  const limites = LARGO[cfg.nivel];
  const detector = new DetectorPalmadas();

  let fase: FaseLluvia = "intro";
  let faseDesde = 0;
  let ronda = 0;
  let largo = limites.desde;
  let largoMaximo = 0;
  let patron: Golpe[] = [];
  let indice = 0;
  let gota: EstadoLluvia["gota"] = null;
  let nGota = 0;
  let resultado: EstadoLluvia["resultado"] = null;
  let esperaListo = false;
  let fallosSeguidos = 0;
  let repetir = false;
  let aciertos = 0;
  let ultimoGolpe = 0;
  let escuchaDesde: number | null = null;
  let sinVerDesde: number | null = null;
  let congelado = 0;
  let ultimo = 0;
  let fraseFinal: string | null = null;
  let celebrar: number | null = null;
  let ahora = 0;

  let ficha = 0;
  let vozPendiente: EstadoLluvia["vozPendiente"] = null;
  let voiceDone = true;
  let voiceDoneAt = 0;
  let colaVoz: string[] = [];
  function voz(clave: string, ...siguientes: string[]) {
    ficha += 1;
    vozPendiente = { clave, ficha };
    voiceDone = false;
    colaVoz = siguientes;
  }
  function entrar(fz: FaseLluvia, now: number) {
    fase = fz;
    faseDesde = now;
  }
  function soltarGota(g: Golpe, tipo: "muestra" | "palmada" | "equivocada") {
    nGota += 1;
    gota = { n: nGota, golpe: g, tipo };
  }

  function nuevoPatron(now: number) {
    if (!repetir) patron = crearPatron(largo, cfg.nivel, azar);
    repetir = false;
    largoMaximo = Math.max(largoMaximo, patron.length);
    indice = -1;
    resultado = null;
    esperaListo = false;
    entrar("mostrando", now);
  }

  function empezarTurno(now: number) {
    indice = 0;
    detector.olvidar();
    escuchaDesde = null;
    sinVerDesde = null;
    congelado = 0;
    entrar("turno", now);
    voz("lluvia-tu-turno");
  }

  function cerrarPatron(bien: boolean, now: number) {
    let clave: string;
    if (bien) {
      aciertos += 1;
      fallosSeguidos = 0;
      const crece = largo < limites.hasta;
      clave = crece ? "lluvia-bien-2" : "lluvia-bien-1";
      if (crece) largo += 1;
    } else {
      fallosSeguidos += 1;
      if (fallosSeguidos >= 2) {
        fallosSeguidos = 0;
        largo = Math.max(2, largo - 1);
        clave = "lluvia-mas-corto";
      } else {
        repetir = true;
        clave = "lluvia-otra-vez";
      }
    }
    resultado = { clave, positivo: bien };
    voz(clave);
    entrar("resultado", now);
  }

  function siguiente(now: number) {
    ronda += 1;
    if (ronda >= cfg.patrones) terminar(now);
    else nuevoPatron(now);
  }

  function terminar(now: number) {
    if (fase === "terminado") return;
    entrar("terminado", now);
    celebrar = now;
    fraseFinal = "end-lluvia";
    voz("end-lluvia");
  }

  function estado(): EstadoLluvia {
    return {
      fase,
      ronda,
      rondas: cfg.patrones,
      patron: patron.map((g) => ({ ...g })),
      indice,
      gota,
      vozPendiente,
      resultado,
      esperaListo,
      sinVer: fase === "turno" && !cfg.sinCamara && sinVerDesde !== null && ahora - sinVerDesde > SIN_VER,
      escuchando: fase === "turno" && escuchaDesde !== null && ahora >= escuchaDesde,
      fraseFinal,
      celebrar,
    };
  }

  return {
    config: cfg,
    comenzar(now) {
      ahora = now;
      ultimo = now;
      entrar("intro", now);
      if (cfg.nivel >= 2) voz("intro-lluvia", "lluvia-cruzado");
      else voz("intro-lluvia");
      return estado();
    },
    actualizar(pose, now) {
      ahora = now;
      const dt = Math.min(0.2, Math.max(0, now - ultimo));
      ultimo = now;
      const t = now - faseDesde;
      switch (fase) {
        case "intro":
          if ((voiceDone && now - voiceDoneAt > 0.6) || t > 25) nuevoPatron(now);
          break;
        case "mostrando": {
          // Medio segundo de silencio y cae una gota por vez.
          const i = Math.floor((t - 0.5) / entreGotas);
          if (i >= 0 && i < patron.length && i !== indice) {
            indice = i;
            soltarGota(patron[i], "muestra");
          } else if (i >= patron.length) empezarTurno(now);
          break;
        }
        case "turno": {
          if (escuchaDesde === null) {
            if (voiceDone) escuchaDesde = Math.max(faseDesde, voiceDoneAt) + 0.2;
            else if (t > 6) escuchaDesde = now;
            else break;
          }
          if (now < escuchaDesde) break;
          if (cfg.sinCamara) {
            esperaListo = true;
            break;
          }
          const ven = !!pose && SIDES.every((s) => !!rodillaDe(s, pose) && !!palma(s, pose)) && anchoHombros(pose) !== null;
          if (!ven || !pose) {
            sinVerDesde ??= now;
            congelado += dt;
            break;
          }
          sinVerDesde = null;
          const esperado = patron[indice];
          const golpes = detector.palmadas(pose);
          // Si llegan dos a la vez, vale la que se esperaba.
          const g = golpes.find((x) => igual(x, esperado)) ?? golpes[0];
          if (g) {
            if (igual(g, esperado)) {
              soltarGota(g, "palmada");
              indice += 1;
              ultimoGolpe = now;
              if (indice >= patron.length) cerrarPatron(true, now);
            } else {
              soltarGota(g, "equivocada");
              cerrarPatron(false, now);
            }
            break;
          }
          const desde = Math.max(escuchaDesde, indice > 0 ? ultimoGolpe : escuchaDesde);
          if (now - desde - congelado > ventanaGolpe) cerrarPatron(false, now);
          break;
        }
        case "resultado":
          if ((voiceDone && now - voiceDoneAt > 0.4 && t > 1.2) || t > 7) siguiente(now);
          break;
        case "terminado":
          break;
      }
      return estado();
    },
    vozTermino(fz, now) {
      if (fz !== ficha) return;
      const [sig, ...resto] = colaVoz;
      if (sig) {
        voz(sig, ...resto);
        return;
      }
      voiceDone = true;
      voiceDoneAt = now;
      vozPendiente = null;
    },
    listo(now) {
      ahora = now;
      if (fase !== "turno" || !esperaListo) return;
      // Sin cámara no hay quién mire: se sigue, y el patrón crece igual.
      esperaListo = false;
      cerrarPatron(true, now);
    },
    terminar(now) {
      ahora = now;
      terminar(now);
    },
    estado,
    estadisticas() {
      return { patrones: Math.min(ronda + (fase === "terminado" ? 0 : 1), cfg.patrones), aciertos, largoMaximo };
    },
  };
}
