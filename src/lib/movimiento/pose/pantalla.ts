import type { Punto } from "./tipos";

// De la pose (0..1 del video, ya espejada) a píxeles de la caja donde el video
// se muestra con `object-fit: cover` (se recorta lo que sobra, centrado). Como
// el recorte es simétrico, espejar el video con CSS no cambia la cuenta.
export interface Encaje {
  escala: number;
  ancho: number;
  alto: number;
  dx: number;
  dy: number;
}

export function encajeCover(videoW: number, videoH: number, cajaW: number, cajaH: number): Encaje {
  if (!videoW || !videoH) return { escala: 1, ancho: cajaW, alto: cajaH, dx: 0, dy: 0 };
  const escala = Math.max(cajaW / videoW, cajaH / videoH);
  const ancho = videoW * escala;
  const alto = videoH * escala;
  return { escala, ancho, alto, dx: (cajaW - ancho) / 2, dy: (cajaH - alto) / 2 };
}

export const aPantalla = (p: Punto, e: Encaje): Punto => ({ x: e.dx + p.x * e.ancho, y: e.dy + p.y * e.alto });
