import { detenerVoz, leerEnVoz } from "../voz";
import { activarAudioJuego, audioNativo, cargarNativo } from "./audioNativo";
import { aWavDesde, decirAudio, pararAudioVoz, prepararAudio } from "./salidaAudio";
import { DURACION_AVE, prepararSonidos, urlAve, type Ave } from "./sonidos";
import { textoFrase } from "./simon/juego";
import FRASES from "./simon/frases.json";

// La voz de Clara en los juegos de movimiento: los audios pregrabados con
// ElevenLabs (public/movimiento/clara/simon/), reproducidos por un <audio>
// (como en las demás actividades: así salen por AirPlay al duplicar la
// pantalla en la TV; con Web Audio se quedaban en el teléfono).
//   - El <audio> se desbloquea al tocar «Empezar» (iOS y Android).
//   - Los audios del nivel se descargan antes de jugar («Preparando a
//     Clara…») y quedan en memoria comprimidos (unos KB cada uno).
//   - Una frase nueva corta la anterior. Al terminar avisa con su ficha; el
//     juego ignora las fichas viejas.
//   - Si falta un audio, la voz del dispositivo con el mismo texto: ningún
//     texto va a un servicio externo.
//   - «ave-yiguirro» y «ave-zanate» no son frases: son cantos sintetizados
//     (sonidos.ts) que suenan en la cola como una frase más.

const CARPETA = "/movimiento/clara/simon";
const esAve = (k: string): k is "ave-yiguirro" | "ave-zanate" => k === "ave-yiguirro" || k === "ave-zanate";

// Llamar desde el toque en «Empezar», antes de cualquier await.
export function desbloquearAudio(juego: "simon" | "yiguirro" | "semaforo" | "carretas" | "lluvia" = "simon") {
  // Sesión de audio de «reproducción» (Safari y WKWebView en iOS 17+): no la
  // calla el interruptor de silencio y sigue a AirPlay.
  try {
    const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesion) sesion.type = "playback";
  } catch {
    // Navegador sin la API: sigue igual.
  }
  prepararSonidos(juego);
  // En la app del iPhone: que la cámara no deje el sonido solo en el teléfono.
  activarAudioJuego();
}

export function clavesDeNivel(ruletaNivel: string[], modo: "consultorio" | "casa", sinCamara = false, variante: "simon" | "yiguirro" | "semaforo" = "simon"): string[] {
  const yiguirro = variante === "yiguirro" ? ["intro-yiguirro", "este-yiguirro", "este-zanate", "ave-quieto-1", "ave-quieto-2", "ave-atrapado", "end-yiguirro"] : [];
  const semaforo = variante === "semaforo" ? ["intro-semaforo", "sem-ya-1", "sem-ya-2", "sem-ya-3", "sem-otro-color", "sem-otro-palabra", "sem-cambio-palabra", "end-semaforo"] : [];
  const generales = ["intro-2", "intro-short", "intro-familiar", "sin-rodillas", "level-1b", "level-2", "level-3", "rest-2", "last", "final", "fixed", "wrong", "almost", "fix-right", "fix-left", "end-great", "end-nocam", "end-nuevos", "end-atento", "end-corrigio", "end-familiar", "nocam-ready", "seq-intro", "seq-despues", "seq-ok", "de-pie", "de-pie-sigue", "seq3-intro", "seq3-ok", "regla-cambia", "reves-quieto-1", "reves-quieto-2", "reves-atrapado", "end-reves"];
  const ok = ["ok-1", "ok-2", "ok-3", "ok-4", "ok-5", "ok-6", "avoided-1", "avoided-2", "avoided-3", "caught-1", "caught-2", "caught-3"];
  const consultorio = ["fast-1", "fast-2", "fast-3", "streak-3", "streak-4", "streak-5", "streak-6", "streak-7", "streak-8", "streak-9", "streak-10", "levelup-2", "levelup-3", "timeout-1", "timeout-2", "end-record", "end-ok"];
  const casa = ["next-1", "next-3", "casa-nuevos-2", "casa-nuevos-3"];
  const porMov = ruletaNivel.flatMap((m) => ["simon-" + m, "trap-" + m, "oops-" + m]);
  const pistas = sinCamara ? [] : Object.keys(FRASES).filter((k) => k.startsWith("hint-"));
  return [...generales, ...ok, ...(modo === "consultorio" ? consultorio : casa), ...porMov, ...pistas, ...yiguirro, ...semaforo];
}

export class ClaraAudio {
  // Comprimidos (mp3), como URL para el <audio>.
  private urls = new Map<string, string>();
  private faltantes = new Set<string>();
  private actual: { ficha: number; alTerminar: (ficha: number) => void } | null = null;
  // Respaldo por si el <audio> no avisa que terminó.
  private reloj = 0;
  // Si alguna frase usó la voz del teléfono (falta su audio): solo entonces
  // hay que callarla al cambiar de frase.
  private usoVozDispositivo = false;
  silenciada = false;

  // Descarga los audios de estas claves. Los que falten quedan para la voz del dispositivo.
  async precargar(claves: string[], alAvanzar?: (hechas: number, total: number) => void) {
    const lista = [...new Set(claves)].filter((k) => !esAve(k) && !this.urls.has(k) && !this.faltantes.has(k));
    let hechas = 0;
    await Promise.all(
      lista.map(async (k) => {
        try {
          const r = await fetch(`${CARPETA}/clara-${k}.mp3`);
          if (!r.ok) throw new Error(String(r.status));
          const datos = await r.arrayBuffer();
          // En la app del iPhone la voz va en WAV, igual que los efectos (que
          // sí salen por AirPlay), y la app ya lo tiene antes de jugar.
          const wav = audioNativo ? await aWavDesde(datos.slice(0)) : null;
          const u = URL.createObjectURL(wav ?? new Blob([datos], { type: "audio/mpeg" }));
          this.urls.set(k, u);
          if (audioNativo) void cargarNativo(u);
          else void prepararAudio(u);
        } catch {
          this.faltantes.add(k);
        }
        hechas++;
        alAvanzar?.(hechas, lista.length);
      }),
    );
  }

  private async url(clave: string): Promise<{ url: string; dur: number | null } | null> {
    if (esAve(clave)) {
      const u = await urlAve(clave.slice(4) as Ave);
      return u ? { url: u, dur: DURACION_AVE[clave.slice(4) as Ave] } : null;
    }
    if (!this.urls.has(clave) && !this.faltantes.has(clave)) await this.precargar([clave]);
    const u = this.urls.get(clave);
    return u ? { url: u, dur: null } : null;
  }

  private terminar(ficha: number) {
    if (this.actual?.ficha !== ficha) return;
    const { alTerminar } = this.actual;
    this.actual = null;
    window.clearTimeout(this.reloj);
    alTerminar(ficha);
  }

  // Dice la frase; `alTerminar(ficha)` cuando termina. Una frase nueva corta la anterior.
  decir(clave: string, ficha: number, alTerminar: (ficha: number) => void) {
    this.detener();
    if (this.silenciada) {
      alTerminar(ficha);
      return;
    }
    this.actual = { ficha, alTerminar };
    void this.url(clave).then((r) => {
      // Si mientras tanto se pidió otra frase, esta ya no va.
      if (this.actual?.ficha !== ficha) return;
      if (r) {
        // Respaldo: si el aviso de fin no llega (pestaña en segundo plano,
        // etc.). Con la duración real en cuanto se conoce.
        const respaldo = (seg: number) => {
          window.clearTimeout(this.reloj);
          this.reloj = window.setTimeout(() => this.terminar(ficha), (seg + 1.5) * 1000);
        };
        respaldo(r.dur ?? 25);
        void decirAudio(r.url, () => this.terminar(ficha)).then((d) => {
          if (d !== null && this.actual?.ficha === ficha) respaldo(d);
        });
        return;
      }
      if (esAve(clave)) {
        // Sin audio: sigue enseguida, con el texto en pantalla.
        this.reloj = window.setTimeout(() => this.terminar(ficha), 300);
        return;
      }
      // Respaldo: la voz del dispositivo, sin enviar el texto afuera.
      const texto = textoFrase(clave);
      if (!texto) {
        this.terminar(ficha);
        return;
      }
      this.usoVozDispositivo = true;
      leerEnVoz(texto, () => this.terminar(ficha), { soloDispositivo: true });
    });
  }

  detener() {
    window.clearTimeout(this.reloj);
    this.actual = null;
    pararAudioVoz();
    // En el iPhone, tocar el motor de voz del teléfono antes de cada frase
    // puede mover la sesión de audio justo cuando arranca Clara.
    if (this.usoVozDispositivo || !audioNativo) detenerVoz();
  }

  get claveFaltantes() {
    return [...this.faltantes];
  }
}

// Las frases de El desfile de carretas y La lluvia en el zinc.
export const CLAVES_CARRETAS = ["intro-carretas", "carretas-cantones", "carretas-otra", "carretas-mitad", "carretas-casi", "end-carretas"];
export const CLAVES_LLUVIA = ["intro-lluvia", "lluvia-cruzado", "lluvia-tu-turno", "lluvia-bien-1", "lluvia-bien-2", "lluvia-otra-vez", "lluvia-mas-corto", "end-lluvia"];
