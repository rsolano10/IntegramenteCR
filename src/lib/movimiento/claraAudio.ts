import { detenerVoz, leerEnVoz } from "../voz";
import { textoFrase } from "./simon/juego";

// La voz de Clara en los juegos de movimiento: los audios pregrabados con
// ElevenLabs (public/movimiento/clara/simon/), reproducidos con Web Audio.
//   - El AudioContext se crea o se reanuda al tocar «Empezar» (desbloquea el
//     audio en iOS y Android).
//   - Los audios se decodifican antes de jugar («Preparando a Clara…»).
//   - Una frase nueva corta la anterior. Al terminar avisa con su ficha; el
//     juego ignora las fichas viejas.
//   - Si falta un audio, la voz del dispositivo con el mismo texto: ningún
//     texto va a un servicio externo.

const CARPETA = "/movimiento/clara/simon";
// Si el aviso de fin no llega (respaldo del juego): 10 s.

let contexto: AudioContext | null = null;
export function audioContexto(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  contexto ??= new Ctor();
  return contexto;
}

// Llamar desde el toque en «Empezar».
export async function desbloquearAudio() {
  const ctx = audioContexto();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") await ctx.resume();
    // Un instante de silencio: iOS deja sonar el resto.
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  } catch {
    // Sin audio: el juego sigue con texto.
  }
}

export class ClaraAudio {
  private buffers = new Map<string, AudioBuffer>();
  private actual: { fuente: AudioBufferSourceNode | null; ficha: number } | null = null;
  private faltantes = new Set<string>();
  silenciada = false;

  // Decodifica los audios de estas claves (los que falten quedan para la voz del dispositivo).
  async precargar(claves: string[], alAvanzar?: (hechas: number, total: number) => void) {
    const ctx = audioContexto();
    const lista = [...new Set(claves)].filter((k) => !this.buffers.has(k) && !this.faltantes.has(k));
    let hechas = 0;
    await Promise.all(
      lista.map(async (k) => {
        try {
          if (!ctx) throw new Error("sin audio");
          const r = await fetch(`${CARPETA}/clara-${k}.mp3`);
          if (!r.ok) throw new Error(String(r.status));
          const datos = await r.arrayBuffer();
          this.buffers.set(k, await ctx.decodeAudioData(datos));
        } catch {
          this.faltantes.add(k);
        }
        hechas++;
        alAvanzar?.(hechas, lista.length);
      }),
    );
  }

  // Dice la frase; `alTerminar(ficha)` cuando termina (o si se corta).
  decir(clave: string, ficha: number, alTerminar: (ficha: number) => void) {
    this.detener();
    if (this.silenciada) {
      alTerminar(ficha);
      return;
    }
    const ctx = audioContexto();
    const buffer = this.buffers.get(clave);
    if (ctx && buffer) {
      const fuente = ctx.createBufferSource();
      fuente.buffer = buffer;
      fuente.connect(ctx.destination);
      this.actual = { fuente, ficha };
      fuente.onended = () => {
        if (this.actual?.fuente === fuente) this.actual = null;
        alTerminar(ficha);
      };
      try {
        fuente.start(0);
      } catch {
        alTerminar(ficha);
      }
      return;
    }
    // Respaldo: la voz del dispositivo, sin enviar el texto afuera.
    this.actual = { fuente: null, ficha };
    const texto = textoFrase(clave);
    if (!texto) {
      alTerminar(ficha);
      return;
    }
    leerEnVoz(texto, () => alTerminar(ficha), { soloDispositivo: true });
  }

  detener() {
    const a = this.actual;
    this.actual = null;
    if (a?.fuente) {
      a.fuente.onended = null;
      try {
        a.fuente.stop();
      } catch {
        // Ya había terminado.
      }
    }
    detenerVoz();
  }

  get claveFaltantes() {
    return [...this.faltantes];
  }
}
