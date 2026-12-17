import { detenerVoz, leerEnVoz } from "../voz";
import { cantarAve, type Ave } from "./sonidos";
import { textoFrase } from "./simon/juego";
import FRASES from "./simon/frases.json";

// La voz de Clara en los juegos de movimiento: los audios pregrabados con
// ElevenLabs (public/movimiento/clara/simon/), reproducidos con Web Audio.
//   - El AudioContext se crea o se reanuda al tocar «Empezar» (desbloquea el
//     audio en iOS y Android).
//   - Los audios del nivel se descargan antes de jugar («Preparando a
//     Clara…») y se decodifican al decirlos, con un caché chico (decodificados
//     ocupan mucha memoria en un teléfono de gama media).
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
  // Sesión de audio de «reproducción» (Safari y WKWebView en iOS 17+): así la
  // voz sigue a AirPlay cuando se duplica la pantalla en la TV y no la calla
  // el interruptor de silencio. Por defecto Web Audio es «ambiente».
  try {
    const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesion) sesion.type = "playback";
  } catch {
    // Navegador sin la API: sigue igual.
  }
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

// Claves que puede necesitar una partida en este nivel (para precargar).
export function clavesDeNivel(ruletaNivel: string[], modo: "consultorio" | "casa", sinCamara = false, variante: "simon" | "yiguirro" = "simon"): string[] {
  const yiguirro = variante === "yiguirro" ? ["intro-yiguirro", "este-yiguirro", "este-zanate", "ave-quieto-1", "ave-quieto-2", "ave-atrapado", "end-yiguirro"] : [];
  const generales = ["intro", "intro-short", "level-1", "level-2", "level-3", "rest", "last", "fixed", "wrong", "almost", "fix-right", "fix-left", "end-great", "end-nocam", "nocam-ready"];
  const ok = ["ok-1", "ok-2", "ok-3", "ok-4", "ok-5", "ok-6", "avoided-1", "avoided-2", "avoided-3", "caught-1", "caught-2", "caught-3"];
  const consultorio = ["fast-1", "fast-2", "fast-3", "streak-3", "streak-4", "streak-5", "streak-6", "streak-7", "streak-8", "streak-9", "streak-10", "levelup-2", "levelup-3", "timeout-1", "timeout-2", "end-record", "end-ok"];
  const casa = ["next-1", "next-2"];
  const porMov = ruletaNivel.flatMap((m) => ["simon-" + m, "trap-" + m, "oops-" + m]);
  const pistas = sinCamara ? [] : Object.keys(FRASES).filter((k) => k.startsWith("hint-"));
  return [...generales, ...ok, ...(modo === "consultorio" ? consultorio : casa), ...porMov, ...pistas, ...yiguirro];
}

// Cuántos audios decodificados se guardan (los demás quedan comprimidos).
const DECODIFICADOS_MAX = 24;

export class ClaraAudio {
  // Comprimidos (mp3): unos KB cada uno.
  private crudos = new Map<string, ArrayBuffer>();
  // Decodificados: pocos, los últimos usados (un audio decodificado ocupa mucho más).
  private buffers = new Map<string, AudioBuffer>();
  private actual: { fuente: AudioBufferSourceNode | null; ficha: number } | null = null;
  private faltantes = new Set<string>();
  // El final de un canto de pájaro (no es un buffer con onended).
  private reloj = 0;
  silenciada = false;

  // Descarga los audios de estas claves (sin decodificar). Los que falten
  // quedan para la voz del dispositivo.
  async precargar(claves: string[], alAvanzar?: (hechas: number, total: number) => void) {
    const lista = [...new Set(claves)].filter((k) => k !== "ave-yiguirro" && k !== "ave-zanate" && !this.crudos.has(k) && !this.faltantes.has(k));
    let hechas = 0;
    await Promise.all(
      lista.map(async (k) => {
        try {
          const r = await fetch(`${CARPETA}/clara-${k}.mp3`);
          if (!r.ok) throw new Error(String(r.status));
          this.crudos.set(k, await r.arrayBuffer());
        } catch {
          this.faltantes.add(k);
        }
        hechas++;
        alAvanzar?.(hechas, lista.length);
      }),
    );
  }

  private async decodificar(clave: string): Promise<AudioBuffer | null> {
    const ya = this.buffers.get(clave);
    if (ya) {
      // Al final: el más reciente.
      this.buffers.delete(clave);
      this.buffers.set(clave, ya);
      return ya;
    }
    const ctx = audioContexto();
    let crudo = this.crudos.get(clave);
    if (!crudo && !this.faltantes.has(clave)) {
      await this.precargar([clave]);
      crudo = this.crudos.get(clave);
    }
    if (!ctx || !crudo) return null;
    try {
      // decodeAudioData se queda con el buffer: se le pasa una copia.
      const b = await ctx.decodeAudioData(crudo.slice(0));
      this.buffers.set(clave, b);
      while (this.buffers.size > DECODIFICADOS_MAX) this.buffers.delete(this.buffers.keys().next().value as string);
      return b;
    } catch {
      this.faltantes.add(clave);
      return null;
    }
  }

  // Dice la frase; `alTerminar(ficha)` cuando termina. Una frase nueva corta la anterior.
  decir(clave: string, ficha: number, alTerminar: (ficha: number) => void) {
    this.detener();
    if (this.silenciada) {
      alTerminar(ficha);
      return;
    }
    if (clave === "ave-yiguirro" || clave === "ave-zanate") {
      const dur = cantarAve(clave.slice(4) as Ave);
      this.actual = { fuente: null, ficha };
      // Sin audio (contexto suspendido): sigue enseguida, con el texto en pantalla.
      this.reloj = window.setTimeout(() => {
        if (this.actual?.ficha === ficha) this.actual = null;
        alTerminar(ficha);
      }, Math.max(150, dur * 1000 + 250));
      return;
    }
    this.actual = { fuente: null, ficha };
    void this.decodificar(clave).then((buffer) => {
      // Si mientras tanto se pidió otra frase, esta ya no va.
      if (this.actual?.ficha !== ficha) return;
      const ctx = audioContexto();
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
      const texto = textoFrase(clave);
      if (!texto) {
        alTerminar(ficha);
        return;
      }
      leerEnVoz(texto, () => alTerminar(ficha), { soloDispositivo: true });
    });
  }

  detener() {
    if (this.reloj) window.clearTimeout(this.reloj);
    this.reloj = 0;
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

// Las frases de El desfile de carretas y La lluvia en el zinc.
export const CLAVES_CARRETAS = ["intro-carretas", "carretas-cantones", "carretas-otra", "carretas-mitad", "carretas-casi", "end-carretas"];
export const CLAVES_LLUVIA = ["intro-lluvia", "lluvia-cruzado", "lluvia-tu-turno", "lluvia-bien-1", "lluvia-bien-2", "lluvia-otra-vez", "lluvia-mas-corto", "end-lluvia"];
