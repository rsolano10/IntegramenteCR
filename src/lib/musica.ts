// Música para moverse, hecha en el momento con el audio del navegador (sin
// archivos ni conexión): un pulso claro en cada tiempo, bajo, acordes y una
// melodía alegre en sol mayor, a 96 golpes por minuto. Se puede parar de
// golpe (el juego del «¡alto!») y retomar desde el principio del compás.

const BPM = 96;
const TIEMPO = 60 / BPM;
const VOLUMEN = 0.55;

// Cuatro compases que se repiten: sol, do, re, sol.
const ACORDES = [
  [55, 59, 62],
  [60, 64, 67],
  [62, 66, 69],
  [55, 59, 62],
];
const BAJOS = [43, 48, 50, 43];
// La melodía en corcheas (null: silencio).
const MELODIA: (number | null)[][] = [
  [74, null, 71, 74, 76, null, 74, null],
  [76, null, 79, 76, 74, null, 71, null],
  [74, null, 76, 74, 69, null, 66, null],
  [67, null, 71, null, 67, null, null, null],
];

const frecuencia = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Musica {
  private ctx: AudioContext;
  private master: GainNode;
  private sonando = false;
  private proximo = 0;
  private golpe = 0;
  private reloj: ReturnType<typeof setInterval> | null = null;
  private volumen = VOLUMEN;
  // Avisa cada tiempo (para que el círculo lata con la música).
  onGolpe: ((n: number) => void) | null = null;

  constructor() {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new C();
    const comp = this.ctx.createDynamicsCompressor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp).connect(this.ctx.destination);
  }

  get activa() {
    return this.sonando;
  }

  // Hay que llamarla desde un toque (los navegadores no dejan sonar antes).
  tocar() {
    if (this.sonando) return;
    void this.ctx.resume();
    this.sonando = true;
    this.golpe = 0;
    this.proximo = this.ctx.currentTime + 0.06;
    this.rampa(this.volumen, 0.05);
    this.reloj ??= setInterval(() => this.programar(), 25);
  }

  // Corta en seco (el «¡alto!»): se nota enseguida que paró.
  parar() {
    this.sonando = false;
    this.rampa(0, 0.06);
  }

  // Más bajita mientras habla la voz.
  bajar(si: boolean) {
    this.volumen = si ? VOLUMEN * 0.3 : VOLUMEN;
    if (this.sonando) this.rampa(this.volumen, 0.25);
  }

  cerrar() {
    if (this.reloj) clearInterval(this.reloj);
    this.reloj = null;
    this.sonando = false;
    void this.ctx.close().catch(() => {});
  }

  private rampa(valor: number, segundos: number) {
    const g = this.master.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(valor, t + segundos);
  }

  private programar() {
    if (!this.sonando) return;
    while (this.proximo < this.ctx.currentTime + 0.15) {
      this.compas(this.golpe, this.proximo);
      const n = this.golpe;
      const espera = Math.max(0, (this.proximo - this.ctx.currentTime) * 1000);
      setTimeout(() => this.sonando && this.onGolpe?.(n), espera);
      this.proximo += TIEMPO;
      this.golpe++;
    }
  }

  private compas(golpe: number, t: number) {
    const compas = Math.floor(golpe / 4) % 4;
    const tiempo = golpe % 4;
    // El pulso: un golpe grave y corto en cada tiempo, más fuerte en el 1.
    this.bombo(t, tiempo === 0 ? 0.9 : 0.6);
    if (tiempo === 0 || tiempo === 2) this.nota(frecuencia(BAJOS[compas]), t, 0.5, "triangle", 0.35);
    if (tiempo === 1 || tiempo === 3) for (const m of ACORDES[compas]) this.nota(frecuencia(m), t, 0.35, "sine", 0.09);
    // La melodía: dos corcheas por tiempo.
    for (let k = 0; k < 2; k++) {
      const m = MELODIA[compas][tiempo * 2 + k];
      if (m) this.nota(frecuencia(m), t + (k * TIEMPO) / 2, 0.28, "sine", 0.16);
    }
  }

  private bombo(t: number, fuerza: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(fuerza, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.25);
  }

  // Una nota con ataque rápido y caída suave (como una marimba).
  private nota(f: number, t: number, dura: number, forma: OscillatorType, vol: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = forma;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dura + 0.05);
  }
}

// Un tono corto (para marcar el cambio de fase sin voz).
export function campanita(ctx: AudioContext, agudo = true) {
  const t = ctx.currentTime + 0.01;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = agudo ? 880 : 660;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.4);
}
