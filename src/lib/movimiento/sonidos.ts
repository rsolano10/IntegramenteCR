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
