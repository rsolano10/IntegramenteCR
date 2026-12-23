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
//   - En la app del iPhone no alcanza: con la cámara prendida WebKit deja el
//     audio de la página en el teléfono. Ahí todo lo reproduce la app
//     (audioNativo.ts) con los mismos archivos.
//   - Fuera del iPhone (computadora, Android) no hace falta AirPlay y el
//     <audio> llegaba tarde: cambiar el src en cada sonido obliga al
//     navegador a cargarlo de nuevo (se oía corrido respecto del video). Ahí
//     suena por Web Audio con los sonidos ya decodificados en memoria: el
//     sonido arranca en el mismo cuadro en que se pide.

import { alFinDeVozNativa, audioNativo, cargarNativo, pararNativo, tocarNativo, volumenNativo } from "./audioNativo";

const TASA = 22050;

// ——— Web Audio (computadora y Android): sin espera al sonar ———
const esIOS = typeof navigator !== "undefined" && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const conWebAudio = !audioNativo && !esIOS && typeof window !== "undefined" && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
let ctx: AudioContext | null = null;
let ganVoz: GainNode | null = null;
let ganMusica: GainNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function contexto(): AudioContext | null {
  if (!conWebAudio) return null;
  if (!ctx) {
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctor({ latencyHint: "interactive" });
      ganVoz = ctx.createGain();
      ganVoz.connect(ctx.destination);
      ganMusica = ctx.createGain();
      ganMusica.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

// Decodifica una vez (al dibujar el sonido o al precargar la voz), para que
// al pedirlo ya esté listo.
export function prepararAudio(url: string): Promise<AudioBuffer | null> | null {
  if (!conWebAudio) return null;
  let p = buffers.get(url);
  if (!p) {
    const c = contexto();
    if (!c) return null;
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then(
        (datos) =>
          new Promise<AudioBuffer>((ok, mal) => {
            const r = c.decodeAudioData(datos, ok, mal);
            if (r && typeof r.then === "function") r.then(ok, mal);
          }),
      )
      .catch(() => null);
    buffers.set(url, p);
  }
  return p;
}

function fuente(b: AudioBuffer, destino: AudioNode, volumen = 1): AudioBufferSourceNode | null {
  const c = contexto();
  if (!c) return null;
  const src = c.createBufferSource();
  src.buffer = b;
  if (volumen !== 1) {
    const g = c.createGain();
    g.gain.value = volumen;
    src.connect(g).connect(destino);
  } else src.connect(destino);
  src.start();
  return src;
}

let fuenteVoz: AudioBufferSourceNode | null = null;
let fuenteMusica: AudioBufferSourceNode | null = null;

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
        const u = URL.createObjectURL(aWav(b.getChannelData(0), b.sampleRate));
        if (audioNativo) void cargarNativo(u);
        else void prepararAudio(u);
        return u;
      } catch {
        return null;
      }
    })();
    clips.set(nombre, p);
  }
  return p;
}

// Un audio comprimido (la voz de Clara, mp3) pasado a WAV de un canal a
// 22 kHz, como los efectos. En la app del iPhone la voz va así, por el mismo
// camino que los efectos que ya salen por AirPlay. null si no se pudo.
export async function aWavDesde(datos: ArrayBuffer): Promise<Blob | null> {
  const ctx = contextoOffline(0.1);
  if (!ctx) return null;
  try {
    const b = await new Promise<AudioBuffer>((ok, mal) => {
      const p = ctx.decodeAudioData(datos, ok, mal);
      if (p && typeof p.then === "function") p.then(ok, mal);
    });
    return aWav(b.getChannelData(0), b.sampleRate);
  } catch {
    return null;
  }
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
function elementoVoz(): HTMLAudioElement | null {
  voz ??= nuevo();
  return voz;
}
function elementoMusica(): HTMLAudioElement | null {
  if (!musica) {
    musica = nuevo();
    if (musica) musica.loop = true;
  }
  return musica;
}

// Llamar SIN await antes, dentro del toque en «Empezar».
export function desbloquearSalida() {
  if (audioNativo) return;
  // Web Audio: el contexto se crea (o se reanuda) con el toque.
  if (contexto()) return;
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
  if (audioNativo) {
    void tocarNativo(url, "efecto", volumen);
    return;
  }
  const c = contexto();
  if (c) {
    void prepararAudio(url)?.then((b) => {
      if (b) fuente(b, c.destination, volumen);
    });
    return;
  }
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

// ——— La voz (una frase a la vez) ———
let fichaVoz = 0;

// Dice el audio y llama a `alTerminar` una vez (al terminar o si no puede
// sonar). Devuelve la duración en segundos, si se conoce, para el respaldo.
export function decirAudio(url: string, alTerminar: () => void): Promise<number | null> {
  pararAudioVoz();
  const ficha = ++fichaVoz;
  let hecho = false;
  const fin = () => {
    if (hecho || ficha !== fichaVoz) return;
    hecho = true;
    alTerminar();
  };
  if (audioNativo) {
    alFinDeVozNativa((f) => {
      if (f === ficha) fin();
    });
    return tocarNativo(url, "voz", 1, ficha).then((d) => {
      if (d === null) fin();
      return d;
    });
  }
  if (contexto() && ganVoz) {
    const salida = ganVoz;
    return (prepararAudio(url) ?? Promise.resolve(null)).then((b) => {
      if (ficha !== fichaVoz) return null;
      const src = b ? fuente(b, salida) : null;
      if (!src || !b) {
        fin();
        return null;
      }
      fuenteVoz = src;
      src.onended = fin;
      return b.duration;
    });
  }
  const a = elementoVoz();
  if (!a) {
    fin();
    return Promise.resolve(null);
  }
  return new Promise((resolver) => {
    a.onended = fin;
    a.onerror = () => {
      fin();
      resolver(null);
    };
    a.onloadedmetadata = () => resolver(Number.isFinite(a.duration) ? a.duration : null);
    a.src = url;
    a.volume = 1;
    a.play().catch(() => {
      fin();
      resolver(null);
    });
  });
}

export function pararAudioVoz() {
  fichaVoz++;
  if (audioNativo) {
    pararNativo("voz");
    return;
  }
  if (fuenteVoz) {
    fuenteVoz.onended = null;
    try {
      fuenteVoz.stop();
    } catch {
      // Ya había terminado.
    }
    fuenteVoz = null;
  }
  const a = voz;
  if (!a) return;
  a.onended = null;
  a.onerror = null;
  a.onloadedmetadata = null;
  a.pause();
}

// ——— La música de fondo (en bucle) ———
export function ponerMusica(url: string) {
  if (audioNativo) {
    void tocarNativo(url, "musica", 1);
    return;
  }
  if (contexto() && ganMusica) {
    const salida = ganMusica;
    pararMusica();
    salida.gain.value = 1;
    void prepararAudio(url)?.then((b) => {
      if (!b) return;
      pararMusica();
      const src = fuente(b, salida);
      if (src) {
        src.loop = true;
        fuenteMusica = src;
      }
    });
    return;
  }
  const a = elementoMusica();
  if (!a) return;
  a.src = url;
  a.loop = true;
  a.volume = 1;
  void a.play().catch(() => {});
}

// En el iPhone (por la app) sí se puede bajar; en un <audio> de iOS, no.
export function volumenMusica(v: number) {
  if (audioNativo) volumenNativo("musica", v);
  else if (ganMusica && ctx) ganMusica.gain.setTargetAtTime(v, ctx.currentTime, 0.08);
  else if (musica) musica.volume = v;
}

export function pararMusica() {
  if (audioNativo) pararNativo("musica");
  else if (fuenteMusica) {
    try {
      fuenteMusica.stop();
    } catch {
      // Ya estaba parada.
    }
    fuenteMusica = null;
  } else musica?.pause();
}
