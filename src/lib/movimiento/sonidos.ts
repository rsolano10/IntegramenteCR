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
