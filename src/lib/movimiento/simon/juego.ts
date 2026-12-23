import type { Azar } from "../../actividades/azar";
import { caderas, inclinacionLateral, largoTronco, rodillaDe } from "../pose/metricas";
import { SIDES, type Joint, type PoseFrame, type Side } from "../pose/tipos";
import { SimonDetector, type KneeLift } from "./detector";
import frases from "./frases.json";
import { articulaciones, espejo, familia, lado, ruleta, type SimonMove } from "./movimientos";
import { ganancia } from "./puntos";
import { FACTOR_RITMO, GIRO_DESDE_TERCERA, RITMO, tiempos, type Modo, type NivelNum, type Ritmo, type Tiempos } from "./reglas";

// Simón dice: máquina de estados pura (sin React ni DOM). Port de
// SimonGame.swift. Una ruleta elige el movimiento; Clara lo dice. Si empieza
// con «Simón dice», hay que hacerlo; si no, es una trampa y hay que quedarse
// quieto. La lógica es la misma en los dos modos; el modo solo cambia qué se
// muestra, qué frases se usan y qué se guarda:
//   - consultorio: puntos, racha, récord, barra de tiempo, subir de nivel solo
//     y el resultado de cada ronda para el equipo;
//   - casa: nada de eso. Reloj interno más largo, sin sonido de error, sin
//     frases de rachas, velocidad ni marcas, y no se guarda desempeño.
// Para que dé ganas de jugar (en los dos modos):
//   - ritmo elegible, intro corta desde la segunda vez y ruleta más corta
//     desde la tercera ronda;
//   - arco de sesión: 2 rondas de calentamiento, el cuerpo de la sesión y un
//     «gran final» con un movimiento festivo;
//   - movimientos a evitar por persona (los decide la clínica) y ruleta sin
//     rodillas si la cámara no las ve;
//   - «Seguí la secuencia»: a veces, dos movimientos seguidos;
//   - un familiar puede hacer de Simón (elige si dice «Simón dice»).
// Variante «El yigüirro canta» (Fase 2): el mismo motor con brazos solos.
// Antes de cada orden canta un pájaro: si es el yigüirro, se hace; si es el
// zanate, quieto. Trabaja la inhibición con una señal que no es una palabra.
// Tiempos en segundos.

export type { Modo, NivelNum };
export type Fase = "intro" | "subeNivel" | "cambioRegla" | "girando" | "listo" | "orden" | "resultado" | "pausaSeguimiento" | "terminado";
export type ResultadoRonda = "ok" | "fixed" | "avoided" | "side" | "part" | "caught" | "wrong" | "almost" | "timeout" | "skipped";
export type Sonido = "spin" | "rep" | "win" | "levelUp" | "oops";
export type { Ritmo };

// Port de SimonRoundInfo (SimonReport.swift).
export interface SimonRoundInfo {
  round: number;
  level: number;
  simon: boolean;
  move: SimonMove;
  outcome: ResultadoRonda;
  did: string | null;
  reaction: number | null;
  // «Seguí la secuencia»: los dos movimientos pedidos, en orden.
  secuencia?: SimonMove[];
  // Un familiar hizo de Simón en esta ronda.
  familiar?: boolean;
  // Con la regla al revés: «Simón dice» era quedarse quieto.
  invertida?: boolean;
  // Colores del semáforo: si la palabra no coincidía con el color.
  incongruente?: boolean;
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
  // Desde la segunda vez: la presentación corta.
  introCorta?: boolean;
  ritmo?: Ritmo;
  // Movimientos que esta persona no hace (los decide la clínica).
  evitar?: SimonMove[];
  // La cámara no ve las rodillas: se juega sin movimientos de rodillas.
  sinRodillas?: boolean;
  // A veces, dos movimientos seguidos («Seguí la secuencia»).
  secuencias?: boolean;
  // En casa: sumar movimientos nuevos tras 5 aciertos seguidos (si la clínica lo permite).
  subirEnCasa?: boolean;
  // Rango de la clínica para la dificultad adaptativa en casa: el juego sube
  // un nivel tras 5 aciertos seguidos y baja uno tras 2 fallos seguidos, sin
  // decirlo y sin salir de este rango. Por defecto, sin bajar del nivel de
  // inicio y subiendo hasta 3 solo si subirEnCasa.
  nivelMin?: NivelNum;
  nivelMax?: NivelNum;
  // Un familiar hace de Simón: Clara no dice las órdenes.
  simonFamiliar?: boolean;
  // «El yigüirro canta»: el canto del pájaro reemplaza a «Simón dice».
  variante?: Variante;
  // A mitad del juego la regla se da vuelta: se hace solo lo que Clara dice
  // SIN «Simón dice» (flexibilidad mental). Solo con trampas.
  cambioDeRegla?: boolean;
}

export type Variante = "simon" | "yiguirro" | "semaforo";
// «Colores del semáforo» (tipo Stroop): una palabra de color pintada de un
// color. Se responde al color de las letras (o, desde la mitad en retador, a
// lo que dice la palabra). Verde: brazo derecho; rojo: brazo izquierdo;
// amarillo: los dos.
export type ColorSemaforo = "verde" | "rojo" | "amarillo";
export const COLORES_SEMAFORO: ColorSemaforo[] = ["verde", "rojo", "amarillo"];
export const MOVIMIENTO_COLOR: Record<ColorSemaforo, SimonMove> = { verde: "rightArmUp", rojo: "leftArmUp", amarillo: "bothArmsUp" };
export const RUEDA_SEMAFORO: SimonMove[] = ["rightArmUp", "leftArmUp", "bothArmsUp"];
const colorDe = (m: SimonMove): ColorSemaforo => (m === "rightArmUp" ? "verde" : m === "leftArmUp" ? "rojo" : "amarillo");
// Chance de que la palabra no coincida con el color, por nivel.
export const INCONGRUENTE: Record<NivelNum, number> = { 1: 0.25, 2: 0.5, 3: 0.5 };
// Los brazos solos: el yigüirro canta rápido y no da tiempo a más.
export const RUEDA_YIGUIRRO: SimonMove[] = ["rightArmUp", "leftArmUp", "bothArmsUp"];
// Chance de que cante el zanate (desde la tercera ronda).
export const CHANCE_ZANATE = 0.3;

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
  // «Seguí la secuencia»: los dos (o tres, en retador) movimientos y en cuál va.
  secuencia: SimonMove[] | null;
  pasoSecuencia: number;
  // Un familiar hace de Simón y todavía no eligió si dice «Simón dice».
  esperaFamiliar: boolean;
  // La última ronda («gran final»).
  granFinal: boolean;
  // Pausa pedida (botón «Pausa» en casa, panel del terapeuta en el consultorio).
  pausado: boolean;
  // Se puso de pie en un juego sentado: el juego espera a que vuelva a la silla.
  dePie: boolean;
  // Frase del cierre (según cómo fue la sesión, nunca con números).
  fraseFinal: string | null;
  variante: Variante;
  // Lo que dijo Clara: con «Simón dice» o sin (con la regla al revés no
  // coincide con esSimon, que es si hay que hacerlo).
  dijoSimon: boolean;
  reglaInvertida: boolean;
  // «Colores del semáforo»: la palabra, su color y a qué se responde.
  semaforo: { palabra: ColorSemaforo; tinta: ColorSemaforo; modo: "color" | "palabra" } | null;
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
  // Pausa o la retoma (botón «Pausa» en casa, panel en el consultorio).
  pausar(now: number): void;
  // «Escuchar otra vez»: Clara repite la orden (el reloj se congela mientras habla).
  repetirOrden(now: number): void;
  // Un familiar hace de Simón: eligió decir (o no) «Simón dice».
  elegirFamiliar(conSimon: boolean, now: number): void;
  terminar(now: number): void;
  resultados(): SimonRoundInfo[];
  estado(): EstadoSimon;
  // Para el panel del terapeuta y la depuración.
  estadisticas(): { aciertos: number; racha: number; mejorRacha: number; trampasEvitadas: number; erroresLado: number; reaccionMedia: number | null; puntos: number; pausado: boolean };
}

// Frases que en casa no se usan (hablan de rachas, velocidad o marcas).
export const EXCLUIDAS_CASA = (clave: string) => /^streak-|^fast-/.test(clave) || ["levelup-2", "levelup-3", "timeout-1", "timeout-2", "end-record", "end-ok"].includes(clave);

// Movimiento festivo del «gran final» de cada nivel.
export const GRAN_FINAL: Record<NivelNum, SimonMove> = { 1: "clapAbove", 2: "bigHeart", 3: "hug" };
const CON_RODILLAS = (m: SimonMove) => articulaciones(m).some((j) => j === "rightKnee" || j === "leftKnee");

// La ruleta de un nivel sin lo que esta persona no hace. Si quedan menos de
// 3, se completa con lo permitido de los otros niveles (del más cercano).
export function ruletaPara(nivel: NivelNum, evitar: SimonMove[] = [], sinRodillas = false, variante: Variante = "simon"): SimonMove[] {
  const no = new Set(evitar);
  if (variante === "semaforo") {
    const brazos = RUEDA_SEMAFORO.filter((m) => !no.has(m));
    return brazos.length >= 2 ? brazos : RUEDA_SEMAFORO;
  }
  if (variante === "yiguirro") {
    const brazos = RUEDA_YIGUIRRO.filter((m) => !no.has(m));
    // Si alguno no se puede, con los que quedan (al menos dos para que haya ruleta).
    return brazos.length >= 2 ? brazos : RUEDA_YIGUIRRO;
  }
  const sirve = (m: SimonMove) => !no.has(m) && !(sinRodillas && CON_RODILLAS(m));
  const propia = ruleta(nivel).filter(sirve);
  if (propia.length >= 3) return propia;
  const otros = ([1, 2, 3] as NivelNum[]).sort((a, b) => Math.abs(a - nivel) - Math.abs(b - nivel)).flatMap((n) => ruleta(n));
  const lista = [...propia];
  for (const m of otros) {
    if (lista.length >= 6) break;
    if (sirve(m) && !lista.includes(m)) lista.push(m);
  }
  // Nada sirve (no debería pasar): la ruleta del nivel tal cual.
  return lista.length ? lista : ruleta(nivel);
}
export const textoFrase = (clave: string): string => (frases as Record<string, string>)[clave] ?? "";

export function crearJuego(config: ConfigSimon, azar: Azar): JuegoSimon {
  const casa = config.modo === "casa";
  const yiguirro = config.variante === "yiguirro";
  const semaforo = config.variante === "semaforo";
  // Lo que comparten el yigüirro y el semáforo: brazos solos, sin trampas de
  // «Simón dice», sin secuencias, familiar ni subir de nivel.
  const soloBrazos = yiguirro || semaforo;
  // Rango de niveles: en casa lo fija la clínica; en el consultorio, de 1 a 3.
  const nivelMax: NivelNum = casa ? (config.nivelMax ?? (config.subirEnCasa ? 3 : config.nivel)) : 3;
  const nivelMin: NivelNum = casa ? Math.min(config.nivel, config.nivelMin ?? config.nivel) as NivelNum : config.nivel;
  const cfg: ConfigSimon = {
    ...config,
    variante: yiguirro ? "yiguirro" : semaforo ? "semaforo" : "simon",
    trampas: semaforo ? false : config.trampas,
    // En casa no hay marcador; solo se suman movimientos nuevos si la clínica lo permitió.
    subirSolo: casa ? nivelMax > config.nivel && !config.sinCamara : config.subirSolo,
    mostrarPuntos: casa ? false : config.mostrarPuntos,
    sinCamara: casa ? !!config.sinCamara : false,
    // Sin cámara no hay quién mire la secuencia ni al familiar.
    // El yigüirro no tiene secuencias ni familiar que haga de pájaro.
    secuencias: !soloBrazos && !!config.secuencias && !(casa && config.sinCamara),
    simonFamiliar: !soloBrazos && !!config.simonFamiliar && !config.sinCamara,
    // En el semáforo, el cambio (del color a la palabra) es del nivel retador.
    cambioDeRegla: semaforo ? config.nivel === 3 : !soloBrazos && !!config.cambioDeRegla && config.trampas && !config.simonFamiliar,
  };
  // La regla se da vuelta en la mitad (nunca en el calentamiento).
  const rondaCambio = cfg.cambioDeRegla ? Math.max(RITMO.calentamiento + 1, Math.floor(cfg.rondas / 2)) : -1;
  let reglaInvertida = false;
  let estimulo: EstadoSimon["semaforo"] = null;
  const familiarSimon = !!cfg.simonFamiliar;
  const detector = new SimonDetector(cfg.kneeLift ?? null);

  let fase: Fase = "intro";
  let nivel: NivelNum = cfg.nivel;
  let ronda = 0;
  let move: SimonMove | null = null;
  let esSimon = true;
  let hold = 0;
  const ruedaDe = (n: NivelNum) => ruletaPara(n, cfg.evitar, cfg.sinRodillas, cfg.variante);
  let wheel = ruedaDe(nivel);
  // Arco y mecánicas.
  let proximaTrampa = false;
  let secuencia: SimonMove[] | null = null;
  let pasoSecuencia = 0;
  let previaSecuencia = false;
  let esperaFamiliar = false;
  let granFinal = false;
  let subioEnCasa = false;
  let corregidas = 0;
  let atrapadas = 0;
  let fraseFinal: string | null = null;
  let colaVoz: string[] = [];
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
  let pendingLevelDown = false;
  // Fallos seguidos que cuentan para bajar de nivel (el «casi» no cuenta).
  let fallosBajar = 0;
  let recentLines: string[] = [];
  // Reloj congelado por voz o por seguimiento (se suma a la ventana).
  let congelado = 0;
  // Seguimiento.
  let sinVer = 0;
  let viendo = 0;
  let pausaDesde: number | null = null;
  // Pausa pedida (terapeuta o familia) o porque se puso de pie.
  let pausado = false;
  let dePie = false;
  // La pausa del botón sigue aunque ya se haya sentado.
  let pausaBoton = false;
  const pausadoPorBoton = () => pausaBoton;
  let pieProgreso = 0;
  let sentadoProgreso = 0;
  // Referencia sentada: altura de la pelvis y largo del tronco en reposo.
  let caderaSamples: number[] = [];
  let troncoSamples: number[] = [];
  // Sin cámara.
  let esperaListo = false;
  let nocamDicho = false;

  // Voz: cada frase lleva una ficha; un aviso de fin de una frase ya cortada se ignora.
  let ficha = 0;
  let vozPendiente: EstadoSimon["vozPendiente"] = null;
  let voiceDone = true;
  let voiceDoneAt = 0;

  // Tiempos del nivel con el ritmo elegido; desde la tercera ronda, giro más corto.
  const reglas = (): Tiempos => {
    const t = tiempos(cfg.modo, nivel);
    const f = FACTOR_RITMO[cfg.ritmo ?? "normal"];
    return { ...t, window: t.window * f.ventana, trapWindow: t.trapWindow * f.ventana, gap: t.gap * f.pausa, spin: semaforo ? 0.8 : t.spin * f.giro * (ronda >= 2 ? GIRO_DESDE_TERCERA : 1) };
  };

  // Una frase, o varias seguidas (cada una con su ficha; la siguiente sale
  // cuando termina la anterior). Una frase nueva corta lo que quedaba.
  function voz(clave: string, ...siguientes: string[]) {
    ficha += 1;
    vozPendiente = { clave, ficha };
    voiceDone = false;
    colaVoz = siguientes;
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
    // Calentamiento: brazos y rodillas solos, si hay.
    if (ronda < RITMO.calentamiento) {
      const suaves = options.filter((m) => familia(m) === "arms" || familia(m) === "knees");
      if (suaves.length) options = suaves;
    }
    // Gran final: el movimiento festivo del nivel (si se puede hacer y no se repite).
    granFinal = !soloBrazos && ronda === cfg.rondas - 1 && cfg.rondas > 1;
    const festivo = GRAN_FINAL[nivel];
    const chosen = granFinal && wheel.includes(festivo) && festivo !== prev ? festivo : options.length ? options[Math.floor(azar() * options.length)] : wheel[0];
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
    // ¿Trampa? Se decide acá para darle medio segundo más de pausa. Las 2
    // primeras siempre son «Simón dice»; nunca dos trampas seguidas; el gran
    // final tampoco. Con un familiar como Simón, decide el familiar.
    proximaTrampa = !familiarSimon && cfg.trampas && ronda >= 2 && !granFinal && !previousTrap && azar() < (yiguirro ? CHANCE_ZANATE : reglas().trapChance);
    // ¿Secuencia? Nunca en una trampa, ni dos seguidas, ni en el gran final.
    secuencia = null;
    pasoSecuencia = 0;
    if (cfg.secuencias && !reglaInvertida && !proximaTrampa && !familiarSimon && ronda >= 2 && !granFinal && !previaSecuencia && azar() < RITMO.chanceSecuencia) {
      const siguiente = (prev: SimonMove, usados: SimonMove[]) => {
        const op = wheel.filter((m) => !usados.includes(m) && m !== espejo(prev) && familia(m) !== "combo" && familia(m) !== familia(prev));
        return op.length ? op[Math.floor(azar() * op.length)] : null;
      };
      const b = familia(chosen) !== "combo" ? siguiente(chosen, [chosen]) : null;
      if (b) {
        secuencia = [chosen, b];
        // En retador, tres movimientos.
        const c = nivel === 3 ? siguiente(b, [chosen, b]) : null;
        if (c) secuencia.push(c);
      }
    }
    previaSecuencia = !!secuencia;
    // Semáforo: la palabra y el color (a veces no coinciden).
    if (semaforo) {
      const meta = colorDe(chosen);
      const otro = COLORES_SEMAFORO.filter((c) => c !== meta && wheel.includes(MOVIMIENTO_COLOR[c]));
      const distinto = otro.length && azar() < INCONGRUENTE[nivel] ? otro[Math.floor(azar() * otro.length)] : meta;
      estimulo = reglaInvertida ? { palabra: meta, tinta: distinto, modo: "palabra" } : { palabra: distinto, tinta: meta, modo: "color" };
    }
    if (granFinal) voz("final");
    enter("girando", now);
  }

  function call(now: number) {
    if (!move) return;
    const trap = proximaTrampa;
    previousTrap = trap;
    esSimon = !trap;
    detector.olvidar();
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
    pasoSecuencia = 0;
    enter("orden", now);
    if (familiarSimon) {
      // Clara no dice la orden: el familiar elige y la lee en voz alta.
      esperaFamiliar = true;
      return;
    }
    decirOrden();
  }

  function decirOrden() {
    if (!move) return;
    if (secuencia) voz(secuencia.length === 3 ? "seq3-intro" : "seq-intro", ...secuencia.flatMap((m, i) => (i === 0 ? ["trap-" + m] : ["seq-despues", "trap-" + m])));
    // Primero canta el pájaro y después Clara dice el movimiento (igual en los dos).
    else if (yiguirro) voz(esSimon ? "ave-yiguirro" : "ave-zanate", "trap-" + move);
    // Semáforo: Clara no dice el movimiento (sería la respuesta), solo avisa.
    else if (semaforo) voz(pick(["sem-ya-1", "sem-ya-2", "sem-ya-3"]));
    // Con la regla al revés, «Simón dice» es la trampa.
    else voz((dijoSimon() ? "simon-" : "trap-") + move);
  }

  const dijoSimon = () => (reglaInvertida ? !esSimon : esSimon);

  // Lo que hay que hacer ahora (en una secuencia, el paso en el que va).
  const objetivo = (): SimonMove | null => (secuencia ? secuencia[pasoSecuencia] : move);

  // Ventana total para responder en esta orden.
  const ventana = () => (esSimon ? reglas().window * (secuencia ? RITMO.ventanaSecuencia * (secuencia.length === 3 ? 1.4 : 1) : 1) + extraTime + assist : reglas().trapWindow) + congelado;

  function calling(pose: PoseFrame | null, dt: number, now: number, seguimientoOk: boolean) {
    if (!move) return;
    // Un familiar hace de Simón: el reloj espera a que elija.
    if (esperaFamiliar) return;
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

    const meta = objetivo() ?? move;
    // Semáforo: los dos brazos arriba no valen por uno solo (amarillo no es verde).
    const dosBrazos = semaforo && pose && meta !== "bothArmsUp" ? detector.detect("bothArmsUp", pose) : false;
    const doing = pose && !dosBrazos ? detector.detect(meta, pose) : false;
    if (doing && firstDetect === null) firstDetect = now;
    const r = reglas();
    hold = doing ? Math.min(1, hold + dt / r.hold) : Math.max(0, hold - dt / r.hold);
    peakHold = Math.max(peakHold, hold);

    // «Seguí la secuencia»: primero uno, después el otro. Sin correcciones de
    // lado ni pistas (ya es bastante con recordar el orden).
    if (secuencia && esSimon) {
      if (hold >= 1) {
        if (pasoSecuencia < secuencia.length - 1) {
          mark(articulaciones(secuencia[pasoSecuencia]), true, now);
          sonar("rep");
          pasoSecuencia += 1;
          hold = 0;
          detector.olvidar();
          return;
        }
        complete({ tipo: "success", fast: false, corrected: false }, now);
        return;
      }
      if (listenStart !== null && now - listenStart > ventana()) complete({ tipo: pasoSecuencia > 0 || peakHold > 0.35 ? "almost" : "timeout" }, now);
      return;
    }

    if (esSimon) {
      if (hold >= 1) {
        const reaction = Math.max(0, (firstDetect ?? now) - (listenStart ?? now));
        complete({ tipo: "success", fast: reaction < RITMO.rapido, corrected }, now);
        return;
      }
      // ¿Lo hizo con el otro lado?
      const m = espejo(move);
      if (m && pose && !doing && !dosBrazos && detector.detect(m, pose)) wrongProgress += dt / RITMO.persistenciaLado;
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
          // En el semáforo no se dice el lado (sería la respuesta): se vuelve a mirar.
          const clave = semaforo ? (reglaInvertida ? "sem-otro-palabra" : "sem-otro-color") : side === "right" ? "fix-right" : "fix-left";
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
        dosBrazos ||
        (pose &&
        !hint &&
        partError === null &&
        familia(current) !== "combo" &&
        hold < 0.2 &&
        wheel.some((x) => x !== current && x !== espejo(current) && familia(x) !== familia(current) && familia(x) !== "combo" && detector.detect(x, pose)));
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
      fallosBajar = 0;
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
      if (esSimon) mark(articulaciones(secuencia ? secuencia[secuencia.length - 1] : move), true, now);
      if (o.tipo === "success" && o.corrected) corregidas += 1;
      if (!casa && racha >= 3) celebrar = now;
      sonar(!casa && racha >= 3 ? "win" : "rep");
      // El yigüirro no sube de nivel: su ruleta es siempre la de los brazos.
      if (cfg.subirSolo && !soloBrazos && nivel < nivelMax && levelStreak >= (casa ? RITMO.aciertosParaSubirCasa : RITMO.aciertosParaSubir)) pendingLevelUp = true;
    } else {
      racha = 0;
      levelStreak = 0;
      consecutiveFails += 1;
      if (o.tipo !== "almost") fallosBajar += 1;
      // Ayuda silenciosa: dos fallos seguidos dan más tiempo, sin decirlo.
      if (consecutiveFails >= 2) assist = RITMO.ayudaSilenciosa;
      // En casa, dentro del rango de la clínica: dos fallos seguidos bajan un
      // nivel, sin decirlo (no cuenta el «casi»).
      if (casa && !soloBrazos && !cfg.sinCamara && nivel > nivelMin && o.tipo !== "almost" && fallosBajar >= RITMO.fallosParaBajar) pendingLevelDown = true;
      lastGain = 0;
      sonar("oops");
      if (o.tipo === "mistake") mark(articulaciones(o.hizo), false, now);
      if (o.tipo === "caught") {
        mark(articulaciones(move), false, now);
        atrapadas += 1;
      }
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
    results.push({ round: ronda + 1, level: nivel, simon: esSimon, move, outcome, did, reaction: success && esSimon ? reaction : null, ...(secuencia ? { secuencia: [...secuencia] } : {}), ...(familiarSimon ? { familiar: true } : {}), ...(reglaInvertida ? { invertida: true } : {}), ...(estimulo && estimulo.palabra !== estimulo.tinta ? { incongruente: true } : {}) });

    const clave = linea(o);
    resultado = { clave, positivo: success };
    // Con un familiar como Simón, Clara no habla («¡No te engañé!» no
    // tendría sentido): queda el sonido y la frase en pantalla.
    if (familiarSimon) {
      vozPendiente = null;
      voiceDone = true;
      voiceDoneAt = now;
    } else voz(clave);
    enter("resultado", now);
  }

  function linea(o: Outcome): string {
    switch (o.tipo) {
      case "success":
        if (o.corrected) return "fixed";
        if (secuencia) return secuencia.length === 3 ? "seq3-ok" : "seq-ok";
        if (!casa && racha >= 3 && racha <= 10) return `streak-${racha}`;
        return pick(!casa && o.fast ? ["fast-1", "fast-2", "fast-3"] : ["ok-1", "ok-2", "ok-3", "ok-4", "ok-5", "ok-6"]);
      case "avoided":
        return pick(yiguirro ? ["ave-quieto-1", "ave-quieto-2"] : reglaInvertida ? ["reves-quieto-1", "reves-quieto-2"] : ["avoided-1", "avoided-2", "avoided-3"]);
      case "caught":
        return yiguirro ? "ave-atrapado" : reglaInvertida ? "reves-atrapado" : pick(["caught-1", "caught-2", "caught-3"]);
      case "mistake":
        return semaforo ? (reglaInvertida ? "sem-otro-palabra" : "sem-otro-color") : `oops-${move}`;
      case "wrong":
        return "wrong";
      case "almost":
        return "almost";
      case "timeout":
        return casa ? pick(["next-1", "next-3"]) : pick(["timeout-1", "timeout-2"]);
    }
  }

  function nextRound(now: number) {
    ronda += 1;
    if (ronda >= cfg.rondas) {
      finish(now);
      return;
    }
    // A mitad del juego, la regla se da vuelta.
    if (ronda === rondaCambio && !reglaInvertida) {
      reglaInvertida = true;
      // La primera ronda después del cambio nunca es trampa.
      previousTrap = true;
      pendingLevelUp = false;
      voz(semaforo ? "sem-cambio-palabra" : "regla-cambia");
      enter("cambioRegla", now);
      return;
    }
    if (pendingLevelDown) {
      pendingLevelDown = false;
      pendingLevelUp = false;
      levelStreak = 0;
      fallosBajar = 0;
      nivel = Math.max(nivelMin, nivel - 1) as NivelNum;
      wheel = ruedaDe(nivel);
      startSpin(now);
      return;
    }
    if (pendingLevelUp) {
      pendingLevelUp = false;
      levelStreak = 0;
      nivel = Math.min(3, nivel + 1) as NivelNum;
      wheel = ruedaDe(nivel);
      sonar("levelUp");
      if (casa) {
        // En casa no se habla de niveles ni hay confeti: «movimientos nuevos».
        subioEnCasa = true;
        voz(`casa-nuevos-${nivel}`);
      } else {
        celebrar = now;
        voz(`levelup-${nivel}`);
      }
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
    if (casa) {
      // Una frase según lo que pasó, sin números ni desempeño.
      fraseFinal = cfg.sinCamara ? "end-nocam" : yiguirro ? "end-yiguirro" : semaforo ? "end-semaforo" : reglaInvertida ? "end-reves" : familiarSimon ? "end-familiar" : subioEnCasa ? "end-nuevos" : trampasEvitadas > 0 && atrapadas === 0 ? "end-atento" : corregidas > 0 ? "end-corrigio" : "end-great";
    } else {
      const aciertos = results.filter((r) => ["ok", "fixed", "avoided"].includes(r.outcome)).length;
      const ratio = results.length ? aciertos / results.length : 0;
      fraseFinal = nuevoRecord ? "end-record" : ratio >= 0.7 ? "end-great" : "end-ok";
    }
    voz(fraseFinal);
  }

  // Pausa (pedida o de pie): todo quieto; al seguir, lo que duró no cuenta.
  let congeladoDesde: number | null = null;
  function congelar(now: number) {
    pausado = true;
    if (congeladoDesde === null) congeladoDesde = now;
  }
  function descongelar(now: number) {
    if (congeladoDesde === null) return;
    const d = now - congeladoDesde;
    congeladoDesde = null;
    phaseStart += d;
    if (listenStart !== null) listenStart += d;
    callStart += d;
    lastUpdate = now;
  }
  const mediana = (xs: number[]) => {
    const o = [...xs].sort((a, b) => a - b);
    return o[Math.floor(o.length / 2)];
  };
  // Devuelve true mientras el juego espera a que vuelva a sentarse.
  function vigilarPie(pose: PoseFrame | null, dt: number, now: number): boolean {
    if (caderaSamples.length < 10) return dePie;
    const c = pose ? caderas(pose) : null;
    const sube = c ? (mediana(caderaSamples) - c.y) / mediana(troncoSamples) : null;
    if (!dePie) {
      if (sube !== null && sube > RITMO.pieSube) pieProgreso += dt;
      else pieProgreso = Math.max(0, pieProgreso - dt);
      if (pieProgreso < RITMO.piePersistencia) return false;
      dePie = true;
      pieProgreso = 0;
      sentadoProgreso = 0;
      congelar(now);
      voz("de-pie");
      return true;
    }
    // De pie: vuelve cuando la pelvis está otra vez cerca de la altura sentada.
    if (sube !== null && sube < RITMO.pieVuelve) sentadoProgreso += dt;
    else sentadoProgreso = 0;
    if (sentadoProgreso >= RITMO.pieRetoma) {
      dePie = false;
      sentadoProgreso = 0;
      if (!pausadoPorBoton()) {
        pausado = false;
        descongelar(now);
        voz("de-pie-sigue");
      }
      return false;
    }
    return true;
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
      // En una secuencia, el paso actual (para las marcas y el seguimiento).
      movimiento: fase === "orden" || fase === "pausaSeguimiento" ? objetivo() : move,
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
      secuencia: secuencia ? [...secuencia] : null,
      pasoSecuencia,
      esperaFamiliar,
      granFinal,
      fraseFinal,
      variante: cfg.variante ?? "simon",
      dijoSimon: dijoSimon(),
      semaforo: semaforo ? estimulo : null,
      reglaInvertida,
      pausado: pausaBoton,
      dePie,
    };
  }

  const juego: JuegoSimon = {
    config: cfg,
    detector,
    comenzar(now) {
      ahora = now;
      lastUpdate = now;
      enter("intro", now);
      if (semaforo) {
        voz("intro-semaforo");
        return estado();
      }
      if (yiguirro) {
        // Siempre se presentan los dos cantos (la intro corta no aplica: hay que reconocerlos).
        voz("intro-yiguirro", "este-yiguirro", "ave-yiguirro", "este-zanate", "ave-zanate");
        return estado();
      }
      const intro = familiarSimon ? "intro-familiar" : cfg.introCorta || nivel !== 1 ? "intro-short" : "intro-2";
      if (cfg.sinRodillas && !cfg.sinCamara) voz(intro, "sin-rodillas");
      else voz(intro);
      return estado();
    },
    actualizar(pose, now, seguimientoOk) {
      ahora = now;
      const dt = Math.min(0.2, Math.max(0, now - (lastUpdate ?? now)));
      lastUpdate = now;
      // ¿Se puso de pie? Juego sentado: la pelvis sube casi medio tronco.
      if (!cfg.sinCamara && fase !== "intro" && fase !== "terminado" && vigilarPie(pose, dt, now)) return estado();
      if (pausado) {
        // Pausa: todo quieto.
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
        const c = caderas(pose);
        const t = largoTronco(pose);
        if (c && t) {
          caderaSamples = [...caderaSamples, c.y].slice(-60);
          troncoSamples = [...troncoSamples, t].slice(-60);
        }
      }


      switch (fase) {
        case "intro":
          if ((voiceDone && now - voiceDoneAt > 0.6) || elapsed > 22) {
            if (soloBrazos) startSpin(now);
            else {
              voz(nivel === 1 ? "level-1b" : `level-${nivel}`);
              enter("subeNivel", now);
            }
          }
          break;
        case "subeNivel":
          if ((voiceDone && now - voiceDoneAt > 0.5 && elapsed > 1.2) || elapsed > 8) startSpin(now);
          break;
        case "cambioRegla":
          // Un respiro más largo para entender la regla nueva.
          if ((voiceDone && now - voiceDoneAt > 1.5 && elapsed > 3) || elapsed > 18) startSpin(now);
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
          const extra = proximaTrampa ? RITMO.pausaTrampa : 0;
          if (quietSince !== null && now - quietSince >= RITMO.reposo + extra && elapsed >= reglas().gap + extra && voiceDone) call(now);
          else if (!quiet && elapsed > RITMO.avisoReposo && !restSaid) {
            restSaid = true;
            voz("rest-2");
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
          if (familiarSimon ? elapsed > RITMO.resultadoSinVoz : (voiceDone && now - voiceDoneAt > 0.35 && elapsed > 1.4) || elapsed > 7) nextRound(now);
          break;
        case "terminado":
          break;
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
      if (fase !== "orden" || !move || familiarSimon) return;
      decirOrden();
    },
    elegirFamiliar(conSimon, now) {
      ahora = now;
      if (fase !== "orden" || !esperaFamiliar) return;
      esperaFamiliar = false;
      esSimon = conSimon;
      previousTrap = !conSimon;
      // Tiempo para que lo diga en voz alta; después corre el reloj.
      callStart = now;
      listenStart = now + RITMO.lecturaFamiliar;
    },
    pausar(now) {
      ahora = now;
      if (fase === "terminado") return;
      if (!pausaBoton) {
        pausaBoton = true;
        congelar(now);
      } else {
        pausaBoton = false;
        if (!dePie) {
          pausado = false;
          descongelar(now);
        }
      }
    },
    terminar(now) {
      ahora = now;
      pausado = false;
      pausaBoton = false;
      dePie = false;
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
        pausado: pausaBoton,
      };
    },
  };
  return juego;
}
