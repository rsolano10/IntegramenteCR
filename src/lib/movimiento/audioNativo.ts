import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { plataforma } from "../plataforma";

// Audio de los juegos de movimiento en la app del iPhone
// (ios/App/App/ViewController.swift, complemento «AudioJuego»).
// Con la cámara prendida, WebKit pasa el audio de la página a un modo de
// grabación que iOS deja en el teléfono: no sale por AirPlay. Por eso en el
// iPhone los sonidos los reproduce la app (efectos, voz de Clara y música),
// con la sesión en «reproducción». En la web y en Android no hace nada: ahí
// suenan por <audio> (salidaAudio.ts).

export interface EstadoAudio {
  categoria: string;
  salidas: string[];
}
type Canal = "efecto" | "voz" | "musica";
interface AudioJuegoPlugin {
  activar(): Promise<EstadoAudio>;
  desactivar(): Promise<void>;
  cargar(o: { id: string; datos: string }): Promise<void>;
  tocar(o: { id: string; canal: Canal; volumen?: number; ficha?: number }): Promise<EstadoAudio & { duracion: number }>;
  volumen(o: { canal: Canal; volumen: number }): Promise<void>;
  parar(o: { canal: Canal }): Promise<void>;
  pantalla(): Promise<{ tv: boolean }>;
  addListener(evento: "fin", f: (d: { ficha: number }) => void): Promise<PluginListenerHandle>;
  addListener(evento: "pantalla", f: (d: { tv: boolean }) => void): Promise<PluginListenerHandle>;
}
const AudioJuego = registerPlugin<AudioJuegoPlugin>("AudioJuego");

export const audioNativo = plataforma === "ios" && Capacitor.isPluginAvailable("AudioJuego");

// Por dónde sale el sonido (para la telemetría técnica): «playback:airplay»…
// También la última salida de la voz de Clara y cuántas frases no pudo
// reproducir la app (para ver si la voz va por otro lado que los efectos).
export let ultimaSalida: string | null = null;
export let salidaVoz: string | null = null;
export let fallosVoz = 0;
const texto = (e: EstadoAudio) => `${e.categoria.replace("AVAudioSessionCategory", "")}:${e.salidas.join(",") || "-"}`;
const anotar = (e: EstadoAudio) => {
  ultimaSalida = texto(e);
};

export function activarAudioJuego() {
  if (!audioNativo) return;
  AudioJuego.activar().then(anotar).catch(() => {});
}

export function desactivarAudioJuego() {
  if (!audioNativo) return;
  cargados.clear();
  AudioJuego.desactivar().catch(() => {});
}

// Cada audio (una URL blob o del sitio) se pasa una sola vez a la app.
const cargados = new Map<string, Promise<boolean>>();
function aBase64(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function cargarNativo(url: string): Promise<boolean> {
  let p = cargados.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((buf) => AudioJuego.cargar({ id: url, datos: aBase64(buf) }))
      .then(() => true)
      .catch(() => false);
    cargados.set(url, p);
  }
  return p;
}

// Reproduce; devuelve la duración en segundos (null si no sonó).
export async function tocarNativo(url: string, canal: Canal, volumen = 1, ficha = 0): Promise<number | null> {
  if (!(await cargarNativo(url))) {
    if (canal === "voz") fallosVoz++;
    return null;
  }
  try {
    const r = await AudioJuego.tocar({ id: url, canal, volumen, ficha });
    anotar(r);
    if (canal === "voz") salidaVoz = texto(r);
    return r.duracion;
  } catch {
    if (canal === "voz") fallosVoz++;
    return null;
  }
}

export function volumenNativo(canal: Canal, volumen: number) {
  AudioJuego.volumen({ canal, volumen }).catch(() => {});
}

export function pararNativo(canal: Canal) {
  AudioJuego.parar({ canal }).catch(() => {});
}

// Aviso de fin de la voz (con su ficha). Un solo oyente para toda la app.
let alTerminarVoz: ((ficha: number) => void) | null = null;
let oyente = false;
export function alFinDeVozNativa(f: ((ficha: number) => void) | null) {
  alTerminarVoz = f;
  if (oyente || !audioNativo) return;
  oyente = true;
  void AudioJuego.addListener("fin", (d) => alTerminarVoz?.(d.ficha));
}

// «Ver en la TV»: si la pantalla del iPhone ya está duplicada en una TV, y
// aviso cuando cambia. Fuera de la app del iPhone no se puede saber: no avisa.
export function seguirPantallaTV(alCambiar: (tv: boolean) => void): () => void {
  if (!audioNativo) return () => {};
  let vivo = true;
  let handle: PluginListenerHandle | null = null;
  AudioJuego.pantalla()
    .then((r) => vivo && alCambiar(r.tv))
    .catch(() => {});
  AudioJuego.addListener("pantalla", (d) => vivo && alCambiar(d.tv))
    .then((h) => {
      if (vivo) handle = h;
      else void h.remove();
    })
    .catch(() => {});
  return () => {
    vivo = false;
    void handle?.remove();
  };
}
