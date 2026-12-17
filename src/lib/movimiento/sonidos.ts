import { clip, desbloquearSalida, elementoMusica, tocar } from "./salidaAudio";

// Sonidos cortos (earcons) con osciladores, a volumen bajo, como en
// IntegraMovimiento: el clic de la ruleta, el acierto, la racha, la subida de
// nivel y una bajadita amable de error (esta última, solo en el consultorio:
// el juego no la pide en casa).
// Cada sonido se dibuja una vez (OfflineAudioContext) y suena como archivo
// por un <audio>: así sale por AirPlay junto con la voz (salidaAudio.ts).
export type NombreSonido = "spin" | "rep" | "win" | "levelUp" | "oops";

const VOLUMEN = 0.08;

function nota(ctx: BaseAudioContext, frecuencia: number, inicio: number, duracion: number, tipo: OscillatorType = "sine", volumen = VOLUMEN, hasta?: number) {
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


// Cada sonido: cuánto dura y cómo se dibuja (desde t = 0).
const EARCONS: Record<NombreSonido, [number, (ctx: BaseAudioContext) => void]> = {
  spin: [0.06, (c) => nota(c, 1800, 0, 0.025, "triangle", VOLUMEN * 0.5)],
  rep: [0.3, (c) => {
    nota(c, 660, 0, 0.12);
    nota(c, 880, 0.09, 0.16);
  }],
  win: [0.48, (c) => {
    nota(c, 523, 0, 0.14);
    nota(c, 659, 0.1, 0.14);
    nota(c, 784, 0.2, 0.22);
  }],
  levelUp: [0.5, (c) => [523, 659, 784, 1047].forEach((f, i) => nota(c, f, i * 0.09, 0.18))],
  // Bajadita amable, sin estridencia.
  oops: [0.32, (c) => nota(c, 392, 0, 0.28, "sine", VOLUMEN * 0.8, 294)],
};

export function sonar(nombre: NombreSonido) {
  const [dur, dibujar] = EARCONS[nombre];
  void clip("earcon-" + nombre, dur, dibujar).then((u) => tocar(u));
}

// Mientras se sostiene la orden: una nota que sube por cada cuarto (escala
// pentatónica), para acompañar el anillo que se llena.
const ESCALA_PASO = [523, 587, 659, 784, 880];
export function sonarPaso(n: number) {
  const i = Math.max(0, Math.min(ESCALA_PASO.length - 1, n));
  void clip("paso-" + i, 0.12, (c) => nota(c, ESCALA_PASO[i], 0, 0.09, "triangle", VOLUMEN * 0.45)).then((u) => tocar(u));
}

// Música de fondo: un pulso suave de marimba (nota con ataque corto y caída,
// más un armónico) sobre un ostinato pentatónico. Muy bajo. Se dibuja una
// vuelta del ostinato por cada tempo y suena en bucle. Mientras Clara habla,
// más bajo (donde el sistema deja cambiar el volumen de un <audio>: en el
// iPhone no, y ahí queda igual de suave).
const OSTINATO = [196, 262, 294, 262, 196, 330, 294, 262];
const VOLUMEN_MUSICA = 0.035;

function marimba(ctx: BaseAudioContext, f: number, t: number, fuerza: number) {
  for (const [mult, vol, dur] of [
    [1, 1, 0.5],
    [4, 0.18, 0.12],
  ] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f * mult, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * fuerza * VOLUMEN_MUSICA, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

const vueltaMusica = (bpm: number) => {
  const pulso = 60 / bpm;
  return clip("musica-" + bpm, pulso * OSTINATO.length, (c) => OSTINATO.forEach((f, i) => marimba(c, f, i * pulso, i % 4 === 0 ? 1 : 0.7)));
};

export class Musica {
  private bpm = 72;
  private sonando = false;
  private actual = 0;

  // Pulsos por minuto; se puede cambiar en marcha (sube con el nivel).
  tempo(bpm: number) {
    this.bpm = Math.round(Math.max(40, Math.min(140, bpm)));
    if (this.sonando && this.bpm !== this.actual) this.poner();
  }

  empezar() {
    if (this.sonando) return;
    this.sonando = true;
    this.poner();
  }

  private poner() {
    const bpm = this.bpm;
    this.actual = bpm;
    void vueltaMusica(bpm).then((u) => {
      const a = elementoMusica();
      if (!u || !a || !this.sonando || this.actual !== bpm) return;
      a.src = u;
      a.loop = true;
      void a.play().catch(() => {});
    });
  }

  bajar(si: boolean) {
    const a = elementoMusica();
    if (a && this.sonando) a.volume = si ? 0.3 : 1;
  }

  parar() {
    if (!this.sonando) return;
    this.sonando = false;
    this.actual = 0;
    elementoMusica()?.pause();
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
export type Ave = "yiguirro" | "zanate";
const VOLUMEN_AVE = 0.12;
export const DURACION_AVE: Record<Ave, number> = { yiguirro: 1.25, zanate: 1.0 };

function silbido(ctx: BaseAudioContext, t: number, dur: number, desde: number, hasta: number, tipo: OscillatorType, vol: number, vibrato = 0) {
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
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// La URL del canto (lo reproduce la voz de Clara, en su cola de frases).
export function urlAve(ave: Ave): Promise<string | null> {
  return clip("ave-" + ave, DURACION_AVE[ave] + 0.1, (c) => {
    const t = 0.02;
    if (ave === "yiguirro") {
      // Cinco notas que cantan: sube, baja, un trino y cierra arriba.
      const notas: [number, number, number, number][] = [
        [0, 0.22, 1700, 2300],
        [0.26, 0.2, 2500, 1900],
        [0.5, 0.12, 2100, 2600],
        [0.64, 0.12, 2100, 2600],
        [0.82, 0.34, 1800, 2700],
      ];
      for (const [d, dur, a, b] of notas) silbido(c, t + d, dur, a, b, "sine", VOLUMEN_AVE, 60);
      return;
    }
    // Zanate: tres «tic» metálicos que suben y un «chuíii» áspero.
    const pasos: [number, number, number, number][] = [
      [0, 0.07, 3200, 3400],
      [0.12, 0.07, 3600, 3800],
      [0.24, 0.07, 4000, 4300],
      [0.4, 0.5, 1200, 3800],
    ];
    for (const [d, dur, a, b] of pasos) silbido(c, t + d, dur, a, b, "sawtooth", VOLUMEN_AVE * 0.45);
    // Un segundo armónico desafinado le da lo áspero.
    silbido(c, t + 0.4, 0.5, 1260, 3700, "square", VOLUMEN_AVE * 0.25);
  });
}

// El tambor de la carreta (Fase 2, «El desfile de carretas»): un golpe grave
// en cada pulso; el primero de cada cuatro, un poco más fuerte.
const tambor = (fuerte: boolean) =>
  clip("tambor-" + (fuerte ? "fuerte" : "suave"), 0.3, (c) => {
    nota(c, 110, 0, 0.22, "sine", VOLUMEN * (fuerte ? 2.4 : 1.7), 60);
    nota(c, 220, 0, 0.05, "triangle", VOLUMEN * 0.6);
  });
export function golpeTambor(fuerte = false) {
  void tambor(fuerte).then((u) => tocar(u));
}

// Un paso contado: el «tac» de la rueda de madera.
const rueda = () => clip("paso-carreta", 0.12, (c) => nota(c, 330, 0, 0.08, "square", VOLUMEN * 0.35, 280));
export function pasoCarreta() {
  void rueda().then((u) => tocar(u));
}

// Una gota en el techo de zinc (Fase 2, «La lluvia en el zinc»): un ruido
// muy corto filtrado y un «ting» metálico. Cada lado suena un poco distinto.
const gota = (lado: "left" | "right") =>
  clip("gota-" + lado, 0.3, (c) => {
    const largo = Math.floor(c.sampleRate * 0.06);
    const b = c.createBuffer(1, largo, c.sampleRate);
    const d = b.getChannelData(0);
    // Ruido fijo (siempre la misma gota): una secuencia simple, sin Math.random.
    let x = 12345;
    for (let i = 0; i < largo; i++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      d[i] = ((x / 0x7fffffff) * 2 - 1) * Math.pow(1 - i / largo, 3);
    }
    const s = c.createBufferSource();
    s.buffer = b;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = lado === "right" ? 3400 : 2600;
    f.Q.value = 6;
    const g = c.createGain();
    g.gain.value = VOLUMEN * 3;
    s.connect(f);
    f.connect(g);
    g.connect(c.destination);
    s.start(0);
    nota(c, lado === "right" ? 1760 : 1320, 0, 0.25, "triangle", VOLUMEN * 0.5);
  });
export function gotaZinc(lado: "left" | "right") {
  void gota(lado).then((u) => tocar(u));
}

// Al tocar «Empezar»: desbloquea la salida y dibuja de antemano lo que va a
// sonar (así el primer acierto no llega tarde).
export function prepararSonidos(juego: "simon" | "yiguirro" | "carretas" | "lluvia") {
  desbloquearSalida();
  if (juego === "carretas") {
    void tambor(true);
    void tambor(false);
    void rueda();
    return;
  }
  if (juego === "lluvia") {
    void gota("left");
    void gota("right");
    return;
  }
  for (const n of Object.keys(EARCONS) as NombreSonido[]) void clip("earcon-" + n, EARCONS[n][0], EARCONS[n][1]);
  if (juego === "yiguirro") {
    void urlAve("yiguirro");
    void urlAve("zanate");
  }
}
