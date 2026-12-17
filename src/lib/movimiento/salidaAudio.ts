// Salida de audio de los juegos de movimiento por elementos <audio> (no por
// Web Audio en vivo).
// Por qué: en el iPhone, al duplicar la pantalla en la TV con AirPlay, lo que
// suena por un <audio> (como la voz de Clara en las demás actividades) sale
// por la TV; lo que suena por Web Audio en vivo se quedaba en el teléfono.
// Por eso los sonidos sintetizados (aciertos, cantos de pájaro, tambor,
// gotas, música) se dibujan una vez con un OfflineAudioContext, se pasan a
// WAV y se reproducen como archivos. La voz de Clara (mp3) va por su propio
// <audio>.
//   - Los elementos se «desbloquean» al tocar «Empezar» (iOS y Android
//     piden un toque antes del primer sonido).
//   - Varios efectos a la vez: un grupo chico de elementos que se turnan.

const TASA = 22050;

type Dibujo = (ctx: BaseAudioContext) => void;
const clips = new Map<string, Promise<string | null>>();

function contextoOffline(segundos: number): OfflineAudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor(1, Math.max(1, Math.ceil(TASA * segundos)), TASA);
  } catch {
    return null;
  }
}

// AudioBuffer (un canal) → WAV de 16 bits.
export function aWav(datos: Float32Array, tasa: number): Blob {
  const n = datos.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const txt = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  txt(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  txt(8, "WAVE");
  txt(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, tasa, true);
  v.setUint32(28, tasa * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  txt(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, datos[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

// La URL (blob) de un sonido ya dibujado; se dibuja la primera vez.
export function clip(nombre: string, segundos: number, dibujar: Dibujo): Promise<string | null> {
  let p = clips.get(nombre);
  if (!p) {
    p = (async () => {
      const ctx = contextoOffline(segundos);
      if (!ctx) return null;
      try {
        dibujar(ctx);
        const b = await ctx.startRendering();
        return URL.createObjectURL(aWav(b.getChannelData(0), b.sampleRate));
      } catch {
        return null;
      }
    })();
    clips.set(nombre, p);
  }
  return p;
}

// Medio segundo de silencio: para desbloquear cada elemento con el toque.
let silencio: string | null = null;
function urlSilencio(): string {
  silencio ??= URL.createObjectURL(aWav(new Float32Array(TASA / 10), TASA));
  return silencio;
}

function nuevo(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  const a = new Audio();
  a.preload = "auto";
  // iOS: que no se abra el reproductor a pantalla completa ni se muestre en la pantalla bloqueada como «ahora suena».
  a.setAttribute("playsinline", "");
  a.setAttribute("x-webkit-airplay", "allow");
  return a;
}

let efectos: HTMLAudioElement[] = [];
let turno = 0;
let voz: HTMLAudioElement | null = null;
let musica: HTMLAudioElement | null = null;

function grupo(): HTMLAudioElement[] {
  if (!efectos.length) efectos = Array.from({ length: 5 }, nuevo).filter((a): a is HTMLAudioElement => !!a);
  return efectos;
}
export function elementoVoz(): HTMLAudioElement | null {
  voz ??= nuevo();
  return voz;
}
export function elementoMusica(): HTMLAudioElement | null {
  if (!musica) {
    musica = nuevo();
    if (musica) musica.loop = true;
  }
  return musica;
}

// Llamar SIN await antes, dentro del toque en «Empezar».
export function desbloquearSalida() {
  for (const a of [...grupo(), elementoVoz(), elementoMusica()]) {
    if (!a) continue;
    try {
      a.src = urlSilencio();
      void a.play().catch(() => {});
    } catch {
      // Sin audio: el juego sigue con texto.
    }
  }
}

// Un efecto corto (se superpone con la voz y con otros efectos).
export function tocar(url: string | null, volumen = 1) {
  if (!url) return;
  const lista = grupo();
  if (!lista.length) return;
  const a = lista[turno % lista.length];
  turno++;
  try {
    a.pause();
    a.src = url;
    a.volume = volumen;
    void a.play().catch(() => {});
  } catch {
    // Sin audio: sigue.
  }
}
