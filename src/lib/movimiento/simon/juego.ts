import type { Azar } from "../../actividades/azar";
import { inclinacionLateral, rodillaDe } from "../pose/metricas";
import { SIDES, type Joint, type PoseFrame, type Side } from "../pose/tipos";
import { SimonDetector, type KneeLift } from "./detector";
import frases from "./frases.json";
import { articulaciones, espejo, familia, lado, ruleta, type SimonMove } from "./movimientos";
import { ganancia } from "./puntos";
import { RITMO, tiempos, type Modo, type NivelNum, type Tiempos } from "./reglas";

// Simón dice: máquina de estados pura (sin React ni DOM). Port de
// SimonGame.swift. Una ruleta elige el movimiento; Clara lo dice. Si empieza
// con «Simón dice», hay que hacerlo; si no, es una trampa y hay que quedarse
// quieto. La lógica es la misma en los dos modos; el modo solo cambia qué se
// muestra, qué frases se usan y qué se guarda:
//   - consultorio: puntos, racha, récord, barra de tiempo, subir de nivel solo
//     y el resultado de cada ronda para el equipo;
//   - casa: nada de eso. Reloj interno más largo, sin sonido de error, sin
//     frases de rachas, velocidad ni marcas, y no se guarda desempeño.
// Tiempos en segundos.

export type { Modo, NivelNum };
export type Fase = "intro" | "subeNivel" | "girando" | "listo" | "orden" | "resultado" | "pausaSeguimiento" | "terminado";
export type ResultadoRonda = "ok" | "fixed" | "avoided" | "side" | "part" | "caught" | "wrong" | "almost" | "timeout" | "skipped";
export type Sonido = "spin" | "rep" | "win" | "levelUp" | "oops";

// Port de SimonRoundInfo (SimonReport.swift).
export interface SimonRoundInfo {
  round: number;
  level: number;
  simon: boolean;
  move: SimonMove;
  outcome: ResultadoRonda;
  did: string | null;
  reaction: number | null;
}

export interface ConfigSimon {
  modo: Modo;
  nivel: NivelNum;
  rondas: number;
  trampas: boolean;
  // Subir de nivel solo tras 4 aciertos seguidos (solo consultorio).
  subirSolo: boolean;
  // Corrección de lado completo en el nivel 1.
  correccionDeLado: boolean;
  // Marcador visible (solo consultorio).
  mostrarPuntos: boolean;
  kneeLift?: KneeLift | null;
  mejorAnterior?: number;
  // Sin cámara (solo casa): misma voz y rondas, sin detección.
  sinCamara?: boolean;
  // Con la capa de depuración, en casa también se devuelven los resultados.
  depurar?: boolean;
}

export interface EstadoSimon {
  fase: Fase;
  nivel: NivelNum;
  ronda: number;
  rondas: number;
  movimiento: SimonMove | null;
  esSimon: boolean;
  ruleta: SimonMove[];
  anguloRuleta: number;
  // 1..0, solo en consultorio (null en casa).
  tiempoRestante: number | null;
  // 0..1
  progresoSostener: number;
  // Escuchando: Clara terminó la orden y corre el reloj.
  escuchando: boolean;
  marcas: { joints: Joint[]; tipo: "bien" | "ajustar"; desde: number } | null;
  pista: { texto: string; tipo: "falta" | "equivocada" } | null;
  // null en casa.
  marcador: { puntos: number; ganancia: number | null; gananciaDesde: number | null; racha: number; mejor: number } | null;
  vozPendiente: { clave: string; ficha: number } | null;
  sonido: { nombre: Sonido; n: number } | null;
  // Confeti (consultorio: rachas, subida de nivel y cierre; casa: solo el cierre).
  celebrar: number | null;
  // Frase y signo del resultado de la ronda (para la tarjeta).
  resultado: { clave: string; positivo: boolean } | null;
  // Sin cámara: la persona toca «Listo» cuando lo hizo.
  esperaListo: boolean;
  // Más de 15 s sin ver bien a la persona.
  pausaLarga: boolean;
  nuevoRecord: boolean;
}

export interface JuegoSimon {
  readonly config: ConfigSimon;
  readonly detector: SimonDetector;
  comenzar(now: number): EstadoSimon;
  actualizar(pose: PoseFrame | null, now: number, seguimientoOk: boolean): EstadoSimon;
  vozTermino(ficha: number, now: number): void;
  // Consultorio: «Omitir» (resultado skipped). Casa: «Pasar a la siguiente».
  // Sin cámara: «Listo, siguiente».
  pasar(now: number): void;
  // Solo consultorio: pausa o la retoma.
  pausar(now: number): void;
  // «Escuchar otra vez»: Clara repite la orden (el reloj se congela mientras habla).
  repetirOrden(now: number): void;
  terminar(now: number): void;
  resultados(): SimonRoundInfo[];
  estado(): EstadoSimon;
  // Para el panel del terapeuta y la depuración.
  estadisticas(): { aciertos: number; racha: number; mejorRacha: number; trampasEvitadas: number; erroresLado: number; reaccionMedia: number | null; puntos: number; pausado: boolean };
}

// Frases que en casa no se usan (hablan de rachas, velocidad o marcas).
export const EXCLUIDAS_CASA = (clave: string) => /^streak-|^fast-/.test(clave) || ["levelup-2", "levelup-3", "timeout-1", "timeout-2", "end-record", "end-ok"].includes(clave);
export const textoFrase = (clave: string): string => (frases as Record<string, string>)[clave] ?? "";

export function crearJuego(config: ConfigSimon, azar: Azar): JuegoSimon {
  const casa = config.modo === "casa";
  const cfg: ConfigSimon = {
    ...config,
    // En casa no se sube de nivel ni hay marcador.
    subirSolo: casa ? false : config.subirSolo,
    mostrarPuntos: casa ? false : config.mostrarPuntos,
    sinCamara: casa ? !!config.sinCamara : false,
  };
  const detector = new SimonDetector(cfg.kneeLift ?? null);

  let fase: Fase = "intro";
  let nivel: NivelNum = cfg.nivel;
  let ronda = 0;
  let move: SimonMove | null = null;
  let esSimon = true;
  let hold = 0;
  let wheel = ruleta(nivel);
  let anguloRuleta = 0;
  let spinFrom = 0;
  let spinTo = 0;
  let lastTick = -1;
  let ahora = 0;
  let phaseStart = 0;
  let lastUpdate: number | null = null;
  const results: SimonRoundInfo[] = [];

  // Puntos y festejos (consultorio).
  let puntos = 0;
  let lastGain: number | null = null;
  let gainAt: number | null = null;
  const mejorAnterior = cfg.mejorAnterior ?? 0;
  let mejor = mejorAnterior;
  let nuevoRecord = false;
  let racha = 0;
  let mejorRacha = 0;
  let trampasEvitadas = 0;
  let erroresLado = 0;
  let celebrar: number | null = null;
  let resultado: EstadoSimon["resultado"] = null;
  let marcas: EstadoSimon["marcas"] = null;
  let pista: EstadoSimon["pista"] = null;
  let sonido: EstadoSimon["sonido"] = null;
  let nSonido = 0;

  // Referencias de reposo.
  let kneeSamples: Partial<Record<Side, number[]>> = {};
  let leanSamples: number[] = [];
  let quietSince: number | null = null;
  let restSaid = false;
  let previousTrap = false;
  let callStart = 0;
  let listenStart: number | null = null;
  let firstDetect: number | null = null;
  let peakHold = 0;
  let wrongProgress = 0;
  let otherProgress = 0;
  let caughtProgress = 0;
  let corrected = false;
  let givenHints = new Set<string>();
  let hintCandidate: string | null = null;
  let hintProgress = 0;
  let partError: string | null = null;
  let extraTime = 0;
  let assist = 0;
  let consecutiveFails = 0;
  let levelStreak = 0;
  let pendingLevelUp = false;
  let recentLines: string[] = [];
  // Reloj congelado por voz o por seguimiento (se suma a la ventana).
  let congelado = 0;
  // Seguimiento.
  let sinVer = 0;
  let viendo = 0;
  let pausaDesde: number | null = null;
  // Pausa del terapeuta.
  let pausado = false;
  let pausadoDesde = 0;
  // Sin cámara.
  let esperaListo = false;
  let nocamDicho = false;

  // Voz: cada frase lleva una ficha; un aviso de fin de una frase ya cortada se ignora.
  let ficha = 0;
  let vozPendiente: EstadoSimon["vozPendiente"] = null;
  let voiceDone = true;
  let voiceDoneAt = 0;

  const reglas = (): Tiempos => tiempos(cfg.modo, nivel);

  function voz(clave: string) {
    ficha += 1;
    vozPendiente = { clave, ficha };
    voiceDone = false;
  }
  function sonar(nombre: Sonido) {
    if (casa && nombre === "oops") return;
    nSonido += 1;
    sonido = { nombre, n: nSonido };
  }
  function enter(f: Fase, now: number) {
    fase = f;
    phaseStart = now;
  }
  function mark(joints: Joint[], bien: boolean, now: number) {
    marcas = { joints, tipo: bien ? "bien" : "ajustar", desde: now };
  }
  // Variedad: no repite ninguna de las dos últimas frases.
  function pick(claves: string[]): string {
    const pool = claves.filter((k) => !(casa && EXCLUIDAS_CASA(k)));
    const lista = pool.length ? pool : claves;
    const fresh = lista.filter((k) => !recentLines.includes(k));
    const opciones = fresh.length ? fresh : lista;
    const k = opciones[Math.floor(azar() * opciones.length)];
    recentLines = [...recentLines, k].slice(-2);
    return k;
  }

  function refreshNeutrals() {
    for (const s of SIDES) {
      const ys = kneeSamples[s];
      if (ys && ys.length) {
        const recent = ys.slice(-20);
        detector.kneeNeutral[s] = recent.reduce((a, b) => a + b, 0) / recent.length;
      }
    }
    if (leanSamples.length) {
      const recent = leanSamples.slice(-30);
      detector.leanNeutral = recent.reduce((a, b) => a + b, 0) / recent.length;
    }
    kneeSamples = {};
    leanSamples = [];
  }

  function startSpin(now: number) {
    // Nunca el mismo movimiento dos veces seguidas; evita repetir la familia si se puede.
    let options = wheel.filter((m) => m !== move);
    const prev = move;
    if (prev && options.some((m) => familia(m) !== familia(prev))) {
      options = options.filter((m) => familia(m) !== familia(prev) || azar() < 0.25);
    }
    const chosen = options.length ? options[Math.floor(azar() * options.length)] : wheel[0];
    const index = Math.max(0, wheel.indexOf(chosen));
    const seg = 360 / wheel.length;
    const current = anguloRuleta % 360;
    let delta = (-index * seg - current) % 360;
    if (delta < 0) delta += 360;
    spinFrom = current;
    spinTo = current + 360 * (nivel === 1 ? 3 : 2) + delta;
    anguloRuleta = current;
    lastTick = -1;
    move = chosen;
    marcas = null;
    pista = null;
    resultado = null;
    if (ronda === cfg.rondas - 1) voz("last");
    enter("girando", now);
  }

  function call(now: number) {
    if (!move) return;
    // Las 2 primeras siempre son «Simón dice»; nunca dos trampas seguidas.
    const trap = cfg.trampas && ronda >= 2 && !previousTrap && azar() < reglas().trapChance;
    previousTrap = trap;
    esSimon = !trap;
    hold = 0;
    peakHold = 0;
    wrongProgress = 0;
    otherProgress = 0;
    caughtProgress = 0;
    corrected = false;
    givenHints = new Set();
    hintCandidate = null;
    hintProgress = 0;
    partError = null;
    pista = null;
    extraTime = 0;
    congelado = 0;
    sinVer = 0;
    viendo = 0;
    firstDetect = null;
    listenStart = null;
    callStart = now;
    esperaListo = false;
    enter("orden", now);
    voz((esSimon ? "simon-" : "trap-") + move);
  }

  // Ventana total para responder en esta orden.
  const ventana = () => (esSimon ? reglas().window + extraTime + assist : reglas().trapWindow) + congelado;

  function calling(pose: PoseFrame | null, dt: number, now: number, seguimientoOk: boolean) {
    if (!move) return;
    // Nada se evalúa mientras Clara dice la orden. El reloj arranca 0,2 s
    // después de que termina de hablar.
    if (listenStart === null) {
      if (voiceDone) listenStart = Math.max(callStart, voiceDoneAt) + RITMO.despuesDeVoz;
      else if (now - callStart > RITMO.respaldoVoz) listenStart = now;
      else return;
    }
    if (now < listenStart) return;
    // Sin cámara: se espera «Listo». En las trampas, sin reloj tampoco.
    if (cfg.sinCamara) {
      if (!esperaListo) {
        esperaListo = true;
        if (!nocamDicho) {
          nocamDicho = true;
          voz("nocam-ready");
        }
      }
      return;
    }
    // Si Clara vuelve a hablar (corrección, pista o «Escuchar otra vez»), el
    // reloj se detiene. En las trampas no hay tiempo extra: se congela.
    if (!voiceDone) {
      if (esSimon) extraTime += dt;
      else congelado += dt;
      return;
    }
    // Perder el seguimiento nunca es un fallo: el reloj se congela, el
    // sostener se mantiene y, tras 1 s, la ronda espera.
    if (!seguimientoOk) {
      congelado += dt;
      sinVer += dt;
      viendo = 0;
      if (sinVer > RITMO.pausaSeguimiento) {
        pausaDesde = now;
        enter("pausaSeguimiento", now);
      }
      return;
    }
    sinVer = 0;

    const doing = pose ? detector.detect(move, pose) : false;
    if (doing && firstDetect === null) firstDetect = now;
    const r = reglas();
    hold = doing ? Math.min(1, hold + dt / r.hold) : Math.max(0, hold - dt / r.hold);
    peakHold = Math.max(peakHold, hold);

    if (esSimon) {
      if (hold >= 1) {
        const reaction = Math.max(0, (firstDetect ?? now) - (listenStart ?? now));
        complete({ tipo: "success", fast: reaction < RITMO.rapido, corrected }, now);
        return;
      }
      // ¿Lo hizo con el otro lado?
      const m = espejo(move);
      if (m && pose && !doing && detector.detect(m, pose)) wrongProgress += dt / RITMO.persistenciaLado;
      else wrongProgress = Math.max(0, wrongProgress - dt / RITMO.persistenciaLado);
      if (wrongProgress >= 1 && m) {
        const side = lado(move);
        if (nivel === 1 && r.correccionLado && cfg.correccionDeLado && !corrected && side) {
          // Nivel 1: una oportunidad de corregir, sin cortar la ronda.
          corrected = true;
          wrongProgress = 0;
          extraTime += RITMO.extraLado;
          erroresLado += 1;
          sonar("oops");
          mark(articulaciones(m), false, now);
          const clave = side === "right" ? "fix-right" : "fix-left";
          pista = { texto: textoFrase(clave), tipo: "equivocada" };
          voz(clave);
        } else {
          erroresLado += 1;
          complete({ tipo: "mistake", hizo: m }, now);
        }
        return;
      }
      // ¿Una parte equivocada o una que falta? Clara lo dice y deja corregir.
      const hint = pose && !doing ? detector.diagnose(move, pose) : null;
      if (hint && givenHints.size < RITMO.maxPistas && !givenHints.has(hint.key)) {
        if (hintCandidate !== hint.key) {
          hintCandidate = hint.key;
          hintProgress = 0;
        }
        hintProgress += dt;
        if (hintProgress >= (hint.kind === "wrongPart" ? RITMO.persistenciaParteEquivocada : RITMO.persistenciaParteFalta)) {
          givenHints.add(hint.key);
          hintProgress = 0;
          otherProgress = 0;
          if (hint.kind === "wrongPart") {
            partError = hint.key;
            corrected = true;
            extraTime += RITMO.extraPista;
            sonar("oops");
            mark(hint.joints, false, now);
          } else {
            mark(hint.joints, true, now);
          }
          pista = { texto: textoFrase("hint-" + hint.key), tipo: hint.kind === "missingPart" ? "falta" : "equivocada" };
          voz("hint-" + hint.key);
          return;
        }
      } else {
        hintCandidate = null;
        hintProgress = 0;
      }
      // ¿Hizo un movimiento de otra parte del cuerpo y lo sostiene?
      const current = move;
      const otro =
        pose &&
        !hint &&
        partError === null &&
        familia(current) !== "combo" &&
        hold < 0.2 &&
        wheel.some((x) => x !== current && x !== espejo(current) && familia(x) !== familia(current) && familia(x) !== "combo" && detector.detect(x, pose));
      if (otro) otherProgress += dt / RITMO.persistenciaOtroMovimiento;
      else otherProgress = Math.max(0, otherProgress - dt);
      if (otherProgress >= 1) {
        complete({ tipo: "wrong" }, now);
        return;
      }
      if (listenStart !== null && now - listenStart > ventana()) complete({ tipo: peakHold > 0.35 ? "almost" : "timeout" }, now);
    } else {
      const moved = pose ? detector.detect(move, pose) || detector.detectMirror(move, pose) : false;
      caughtProgress = moved ? caughtProgress + dt / (r.hold * RITMO.fraccionTrampa) : Math.max(0, caughtProgress - dt / r.hold);
      if (caughtProgress >= 1) {
        complete({ tipo: "caught" }, now);
        return;
      }
      if (listenStart !== null && now - listenStart > ventana()) complete({ tipo: "avoided" }, now);
    }
  }

  type Outcome = { tipo: "success"; fast: boolean; corrected: boolean } | { tipo: "avoided" } | { tipo: "mistake"; hizo: SimonMove } | { tipo: "wrong" } | { tipo: "caught" } | { tipo: "almost" } | { tipo: "timeout" };

  function complete(o: Outcome, now: number) {
    if (!move) return;
    const success = o.tipo === "success" || o.tipo === "avoided";
    const reaction = esSimon ? Math.max(0, (firstDetect ?? now) - (listenStart ?? callStart)) : 0;
    if (success) {
      racha += 1;
      mejorRacha = Math.max(mejorRacha, racha);
      consecutiveFails = 0;
      levelStreak += 1;
      if (o.tipo === "success") {
        lastGain = ganancia({ tipo: "acierto", reaccion: reaction, ventana: reglas().window + extraTime + assist, corregido: o.corrected, racha });
      } else {
        lastGain = ganancia({ tipo: "trampa", racha });
        trampasEvitadas += 1;
      }
      assist = 0;
      if (!casa) {
        puntos += lastGain;
        gainAt = now;
      }
      if (esSimon) mark(articulaciones(move), true, now);
      if (!casa && racha >= 3) celebrar = now;
      sonar(!casa && racha >= 3 ? "win" : "rep");
      if (cfg.subirSolo && nivel < 3 && levelStreak >= RITMO.aciertosParaSubir) pendingLevelUp = true;
    } else {
      racha = 0;
      levelStreak = 0;
      consecutiveFails += 1;
      // Ayuda silenciosa: dos fallos seguidos dan más tiempo, sin decirlo.
      if (consecutiveFails >= 2) assist = RITMO.ayudaSilenciosa;
      lastGain = 0;
      sonar("oops");
      if (o.tipo === "mistake") mark(articulaciones(o.hizo), false, now);
      if (o.tipo === "caught") mark(articulaciones(move), false, now);
    }

    let outcome: ResultadoRonda;
    let did: string | null = null;
    switch (o.tipo) {
      case "success":
        outcome = o.corrected ? "fixed" : "ok";
        if (o.corrected) did = partError ? "part:" + partError : espejo(move);
        break;
      case "avoided":
        outcome = "avoided";
        break;
      case "mistake":
        outcome = "side";
        did = o.hizo;
        break;
      case "caught":
        outcome = "caught";
        break;
      case "wrong":
        outcome = "wrong";
        break;
      default:
        if (partError) {
          outcome = "part";
          did = partError;
        } else outcome = o.tipo;
    }
    results.push({ round: ronda + 1, level: nivel, simon: esSimon, move, outcome, did, reaction: success && esSimon ? reaction : null });

    const clave = linea(o);
    resultado = { clave, positivo: success };
    voz(clave);
    enter("resultado", now);
  }

  function linea(o: Outcome): string {
    switch (o.tipo) {
      case "success":
        if (o.corrected) return "fixed";
        if (!casa && racha >= 3 && racha <= 10) return `streak-${racha}`;
        return pick(!casa && o.fast ? ["fast-1", "fast-2", "fast-3"] : ["ok-1", "ok-2", "ok-3", "ok-4", "ok-5", "ok-6"]);
      case "avoided":
        return pick(["avoided-1", "avoided-2", "avoided-3"]);
      case "caught":
        return pick(["caught-1", "caught-2", "caught-3"]);
      case "mistake":
        return `oops-${move}`;
      case "wrong":
        return "wrong";
      case "almost":
        return "almost";
      case "timeout":
        return casa ? pick(["next-1", "next-2"]) : pick(["timeout-1", "timeout-2"]);
    }
  }

  function nextRound(now: number) {
    ronda += 1;
    if (ronda >= cfg.rondas) {
      finish(now);
      return;
    }
    if (pendingLevelUp) {
      pendingLevelUp = false;
      levelStreak = 0;
      nivel = Math.min(3, nivel + 1) as NivelNum;
      wheel = ruleta(nivel);
      celebrar = now;
      sonar("levelUp");
      voz(`levelup-${nivel}`);
      enter("subeNivel", now);
    } else {
      startSpin(now);
    }
  }

  function finish(now: number) {
    if (fase === "terminado") return;
    enter("terminado", now);
    celebrar = now;
    if (!casa && puntos > mejor && puntos > 0) {
      nuevoRecord = mejorAnterior > 0;
      mejor = puntos;
    }
    sonar("win");
    if (casa) voz(cfg.sinCamara ? "end-nocam" : "end-great");
    else {
      const aciertos = results.filter((r) => ["ok", "fixed", "avoided"].includes(r.outcome)).length;
      const ratio = results.length ? aciertos / results.length : 0;
      voz(nuevoRecord ? "end-record" : ratio >= 0.7 ? "end-great" : "end-ok");
    }
  }

  function estado(): EstadoSimon {
    const enOrden = fase === "orden";
    let tiempoRestante: number | null = null;
    if (!casa) {
      if (enOrden && listenStart !== null && voiceDone) tiempoRestante = Math.max(0, 1 - (ahora - listenStart) / ventana());
      else if (enOrden || fase === "pausaSeguimiento") tiempoRestante = 1;
      else tiempoRestante = 0;
    }
    return {
      fase,
      nivel,
      ronda,
      rondas: cfg.rondas,
      movimiento: move,
      esSimon,
      ruleta: wheel,
      anguloRuleta,
      tiempoRestante,
      progresoSostener: esSimon ? hold : 0,
      escuchando: enOrden && listenStart !== null && ahora >= listenStart,
      marcas,
      pista,
      marcador: cfg.mostrarPuntos ? { puntos, ganancia: lastGain, gananciaDesde: gainAt, racha, mejor } : null,
      vozPendiente,
      sonido,
      celebrar,
      resultado,
      esperaListo,
      pausaLarga: fase === "pausaSeguimiento" && pausaDesde !== null && ahora - pausaDesde > RITMO.pausaLarga,
      nuevoRecord,
    };
  }

  const juego: JuegoSimon = {
    config: cfg,
    detector,
    comenzar(now) {
      ahora = now;
      lastUpdate = now;
      enter("intro", now);
      voz(nivel === 1 ? "intro" : "intro-short");
      return estado();
    },
    actualizar(pose, now, seguimientoOk) {
      ahora = now;
      const dt = Math.min(0.2, Math.max(0, now - (lastUpdate ?? now)));
      lastUpdate = now;
      if (pausado) {
        // Pausa del terapeuta: todo quieto.
        return estado();
      }
      const elapsed = now - phaseStart;

      // Referencias de reposo (rodillas y tronco) mientras la persona está quieta.
      if (pose && (fase === "intro" || fase === "subeNivel" || fase === "girando" || fase === "listo") && detector.isAtRest(pose)) {
        for (const s of SIDES) {
          const k = rodillaDe(s, pose);
          if (k) (kneeSamples[s] ??= []).push(k.y);
        }
        const l = inclinacionLateral(pose);
        if (l !== null) leanSamples.push(l);
      }

      switch (fase) {
        case "intro":
          if ((voiceDone && now - voiceDoneAt > 0.6) || elapsed > 22) {
            voz(`level-${nivel}`);
            enter("subeNivel", now);
          }
          break;
        case "subeNivel":
          if ((voiceDone && now - voiceDoneAt > 0.5 && elapsed > 1.2) || elapsed > 8) startSpin(now);
          break;
        case "girando": {
          const t = Math.min(1, elapsed / reglas().spin);
          const eased = 1 - Math.pow(1 - t, 3);
          anguloRuleta = spinFrom + (spinTo - spinFrom) * eased;
          const n = wheel.length;
          const seg = 360 / n;
          let raw = Math.round(-anguloRuleta / seg) % n;
          if (raw < 0) raw += n;
          if (raw !== lastTick) {
            lastTick = raw;
            sonar("spin");
          }
          if (t >= 1) {
            refreshNeutrals();
            quietSince = null;
            restSaid = false;
            enter("listo", now);
          }
          break;
        }
        case "listo": {
          // Sin cámara no hay reposo que esperar.
          const quiet = cfg.sinCamara || !pose ? true : detector.isAtRest(pose);
          if (quiet) quietSince ??= now;
          else quietSince = null;
          if (quietSince !== null && now - quietSince >= RITMO.reposo && elapsed >= reglas().gap && voiceDone) call(now);
          else if (!quiet && elapsed > RITMO.avisoReposo && !restSaid) {
            restSaid = true;
            voz("rest");
          } else if (elapsed > RITMO.topeListo) call(now);
          break;
        }
        case "orden":
          calling(pose, dt, now, seguimientoOk);
          break;
        case "pausaSeguimiento":
          // El reloj sigue congelado; vuelve cuando se ve bien 0,5 s.
          congelado += dt;
          if (seguimientoOk) {
            viendo += dt;
            if (viendo >= RITMO.retomaSeguimiento) {
              viendo = 0;
              sinVer = 0;
              pausaDesde = null;
              fase = "orden";
            }
          } else viendo = 0;
          break;
        case "resultado":
          if ((voiceDone && now - voiceDoneAt > 0.35 && elapsed > 1.4) || elapsed > 7) nextRound(now);
          break;
        case "terminado":
          break;
      }
      return estado();
    },
    vozTermino(f, now) {
      if (f !== ficha) return;
      voiceDone = true;
      voiceDoneAt = now;
      vozPendiente = null;
    },
    pasar(now) {
      ahora = now;
      if (fase !== "orden" && fase !== "pausaSeguimiento") return;
      if (!move) return;
      // Sin cámara: «Listo, siguiente» no es un resultado; solo sigue.
      if (!cfg.sinCamara) results.push({ round: ronda + 1, level: nivel, simon: esSimon, move, outcome: "skipped", did: null, reaction: null });
      vozPendiente = null;
      voiceDone = true;
      voiceDoneAt = now;
      nextRound(now);
    },
    repetirOrden(now) {
      ahora = now;
      if (fase !== "orden" || !move) return;
      voz((esSimon ? "simon-" : "trap-") + move);
    },
    pausar(now) {
      if (casa) return;
      ahora = now;
      if (!pausado) {
        pausado = true;
        pausadoDesde = now;
      } else {
        pausado = false;
        // Lo que duró la pausa no cuenta: se corre el inicio de la fase y el reloj.
        const d = now - pausadoDesde;
        phaseStart += d;
        if (listenStart !== null) listenStart += d;
        callStart += d;
        lastUpdate = now;
      }
    },
    terminar(now) {
      ahora = now;
      pausado = false;
      finish(now);
    },
    resultados() {
      return casa && !cfg.depurar ? [] : results.map((r) => ({ ...r }));
    },
    estado,
    estadisticas() {
      const reacciones = results.filter((r) => r.reaction !== null && ["ok", "fixed"].includes(r.outcome)).map((r) => r.reaction as number);
      return {
        aciertos: results.filter((r) => ["ok", "fixed", "avoided"].includes(r.outcome)).length,
        racha,
        mejorRacha,
        trampasEvitadas,
        erroresLado,
        reaccionMedia: reacciones.length ? reacciones.reduce((a, b) => a + b, 0) / reacciones.length : null,
        puntos,
        pausado,
      };
    },
  };
  return juego;
}
