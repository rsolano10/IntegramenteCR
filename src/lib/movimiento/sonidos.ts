import { audioContexto } from "./claraAudio";

// Sonidos cortos (earcons) con osciladores, a volumen bajo, como en
// IntegraMovimiento: el clic de la ruleta, el acierto, la racha, la subida de
// nivel y una bajadita amable de error (esta última, solo en el consultorio:
// el juego no la pide en casa).
export type NombreSonido = "spin" | "rep" | "win" | "levelUp" | "oops";

const VOLUMEN = 0.08;

function nota(ctx: AudioContext, frecuencia: number, inicio: number, duracion: number, tipo: OscillatorType = "sine", volumen = VOLUMEN, hasta?: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(frecuencia, inicio);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, inicio + duracion);
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(volumen, inicio + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(inicio);
  o.stop(inicio + duracion + 0.02);
}

export function sonar(nombre: NombreSonido) {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  switch (nombre) {
    case "spin":
      nota(ctx, 1800, t, 0.025, "triangle", VOLUMEN * 0.5);
      break;
    case "rep":
      nota(ctx, 660, t, 0.12);
      nota(ctx, 880, t + 0.09, 0.16);
      break;
    case "win":
      nota(ctx, 523, t, 0.14);
      nota(ctx, 659, t + 0.1, 0.14);
      nota(ctx, 784, t + 0.2, 0.22);
      break;
    case "levelUp":
      [523, 659, 784, 1047].forEach((f, i) => nota(ctx, f, t + i * 0.09, 0.18));
      break;
    case "oops":
      // Bajadita amable, sin estridencia.
      nota(ctx, 392, t, 0.28, "sine", VOLUMEN * 0.8, 294);
      break;
  }
}

// Mientras se sostiene la orden: una nota que sube por cada cuarto (escala
// pentatónica), para acompañar el anillo que se llena.
const ESCALA_PASO = [523, 587, 659, 784, 880];
export function sonarPaso(n: number) {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return;
  nota(ctx, ESCALA_PASO[Math.max(0, Math.min(ESCALA_PASO.length - 1, n))], ctx.currentTime, 0.09, "triangle", VOLUMEN * 0.45);
}

// Música de fondo: un pulso suave de marimba (nota con ataque corto y caída,
// más un armónico) sobre un ostinato pentatónico. Muy bajo; mientras Clara
// habla, más bajo todavía. Se programa por adelantado con el reloj del
// audio (sin saltos aunque la pantalla vaya lenta).
const OSTINATO = [196, 262, 294, 262, 196, 330, 294, 262];
const VOLUMEN_MUSICA = 0.035;

export class Musica {
  private ganancia: GainNode | null = null;
  private reloj = 0;
  private proxima = 0;
  private i = 0;
  private bpm = 72;
  private sonando = false;

  // Pulsos por minuto; se puede cambiar en marcha (sube con el nivel).
  tempo(bpm: number) {
    this.bpm = Math.max(40, Math.min(140, bpm));
  }

  empezar() {
    if (this.sonando) return;
    const ctx = audioContexto();
    if (!ctx || ctx.state !== "running") return;
    this.sonando = true;
    this.ganancia = ctx.createGain();
    this.ganancia.gain.value = VOLUMEN_MUSICA;
    this.ganancia.connect(ctx.destination);
    this.proxima = ctx.currentTime + 0.1;
    this.reloj = window.setInterval(() => this.programar(), 100);
  }

  // Mientras Clara habla: casi en silencio (y vuelve suave).
  bajar(si: boolean) {
    const ctx = audioContexto();
    if (!ctx || !this.ganancia) return;
    this.ganancia.gain.setTargetAtTime(si ? VOLUMEN_MUSICA * 0.25 : VOLUMEN_MUSICA, ctx.currentTime, 0.15);
  }

  parar() {
    if (!this.sonando) return;
    this.sonando = false;
    window.clearInterval(this.reloj);
    const ctx = audioContexto();
    const g = this.ganancia;
    this.ganancia = null;
    if (ctx && g) {
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      window.setTimeout(() => g.disconnect(), 600);
    }
  }

  private programar() {
    const ctx = audioContexto();
    if (!ctx || !this.ganancia) return;
    while (this.proxima < ctx.currentTime + 0.3) {
      const f = OSTINATO[this.i % OSTINATO.length];
      this.marimba(ctx, f, this.proxima, this.i % 4 === 0 ? 1 : 0.7);
      this.i++;
      this.proxima += 60 / this.bpm;
    }
  }

  private marimba(ctx: AudioContext, f: number, t: number, fuerza: number) {
    if (!this.ganancia) return;
    for (const [mult, vol, dur] of [
      [1, 1, 0.5],
      [4, 0.18, 0.12],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(f * mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * fuerza, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.ganancia);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }
}

// Preferencia del dispositivo: música de fondo en los juegos de movimiento.
const CLAVE_MUSICA = "movimiento-musica";
export function leerMusica(): boolean {
  try {
    return localStorage.getItem(CLAVE_MUSICA) !== "0";
  } catch {
    return true;
  }
}
export function guardarMusica(si: boolean) {
  try {
    localStorage.setItem(CLAVE_MUSICA, si ? "1" : "0");
  } catch {
    // Sin almacenamiento: vale para esta vez.
  }
}

// Cantos de pájaro sintetizados (Fase 2, «El yigüirro canta»). No imitan una
// grabación: tienen que distinguirse a la primera, también con poco oído.
//   - yigüirro: frases melodiosas que suben y bajan, redondas (seno con vibrato);
//   - zanate: silbidos metálicos que suben en escalón y un «chuí» áspero.
// Devuelven cuánto duran (segundos), para avisar el final como una frase.
export type Ave = "yiguirro" | "zanate";
const VOLUMEN_AVE = 0.12;

function silbido(ctx: AudioContext, destino: AudioNode, t: number, dur: number, desde: number, hasta: number, tipo: OscillatorType, vol: number, vibrato = 0) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(desde, t);
  o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 28;
    lg.gain.value = vibrato;
    lfo.connect(lg);
    lg.connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(destino);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function cantarAve(ave: Ave): number {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return 0;
  const t = ctx.currentTime + 0.02;
  if (ave === "yiguirro") {
    // Cinco notas que cantan: sube, baja, un trino y cierra arriba.
    const notas: [number, number, number, number][] = [
      [0, 0.22, 1700, 2300],
      [0.26, 0.2, 2500, 1900],
      [0.5, 0.12, 2100, 2600],
      [0.64, 0.12, 2100, 2600],
      [0.82, 0.34, 1800, 2700],
    ];
    for (const [d, dur, a, b] of notas) silbido(ctx, ctx.destination, t + d, dur, a, b, "sine", VOLUMEN_AVE, 60);
    return 1.25;
  }
  // Zanate: tres «tic» metálicos que suben y un «chuíii» áspero.
  const pasos: [number, number, number, number][] = [
    [0, 0.07, 3200, 3400],
    [0.12, 0.07, 3600, 3800],
    [0.24, 0.07, 4000, 4300],
    [0.4, 0.5, 1200, 3800],
  ];
  for (const [d, dur, a, b] of pasos) silbido(ctx, ctx.destination, t + d, dur, a, b, "sawtooth", VOLUMEN_AVE * 0.45);
  // Un segundo armónico desafinado le da lo áspero.
  silbido(ctx, ctx.destination, t + 0.4, 0.5, 1260, 3700, "square", VOLUMEN_AVE * 0.25);
  return 1.0;
}

// El tambor de la carreta (Fase 2, «El desfile de carretas»): un golpe grave
// en cada pulso; el primero de cada cuatro, un poco más fuerte.
export function golpeTambor(fuerte = false) {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  nota(ctx, 110, t, 0.22, "sine", VOLUMEN * (fuerte ? 2.4 : 1.7), 60);
  nota(ctx, 220, t, 0.05, "triangle", VOLUMEN * 0.6);
}

// Un paso contado: el «tac» de la rueda de madera.
export function pasoCarreta() {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return;
  nota(ctx, 330, ctx.currentTime, 0.08, "square", VOLUMEN * 0.35, 280);
}

// Una gota en el techo de zinc (Fase 2, «La lluvia en el zinc»): un ruido
// muy corto filtrado y un «ting» metálico. Cada lado suena un poco distinto.
export function gotaZinc(lado: "left" | "right") {
  const ctx = audioContexto();
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const largo = Math.floor(ctx.sampleRate * 0.06);
  const b = ctx.createBuffer(1, largo, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3);
  const s = ctx.createBufferSource();
  s.buffer = b;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = lado === "right" ? 3400 : 2600;
  f.Q.value = 6;
  const g = ctx.createGain();
  g.gain.value = VOLUMEN * 3;
  s.connect(f);
  f.connect(g);
  g.connect(ctx.destination);
  s.start(t);
  nota(ctx, lado === "right" ? 1760 : 1320, t, 0.25, "triangle", VOLUMEN * 0.5);
}
