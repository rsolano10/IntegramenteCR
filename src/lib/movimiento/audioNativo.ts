import { registerPlugin } from "@capacitor/core";
import { plataforma } from "../plataforma";

// Audio de los juegos de movimiento en la app del iPhone
// (ios/App/App/ViewController.swift, complemento «AudioJuego»). Al encender
// la cámara, el sistema puede pasar el audio de la app a un modo de grabación
// que no sale por AirPlay: el complemento lo devuelve a «reproducción» (o
// permite AirPlay y el parlante) mientras el juego está abierto.
// En la web y en Android no hace nada.

export interface EstadoAudio {
  categoria: string;
  salidas: string[];
}
interface AudioJuegoPlugin {
  activar(): Promise<EstadoAudio>;
  desactivar(): Promise<void>;
}
const AudioJuego = registerPlugin<AudioJuegoPlugin>("AudioJuego");

// Por dónde sale el sonido (para la telemetría técnica): «airplay», «parlante»…
export let ultimaSalida: string | null = null;

export function activarAudioJuego() {
  if (plataforma !== "ios") return;
  AudioJuego.activar()
    .then((e) => (ultimaSalida = e.salidas.join(",") || null))
    .catch(() => {});
}

export function desactivarAudioJuego() {
  if (plataforma !== "ios") return;
  AudioJuego.desactivar().catch(() => {});
}
