// Telemetría técnica de una sesión de movimiento en casa. Solo cómo anduvo
// la cámara y la preparación, nunca desempeño (regla de En Casa). Se guarda
// en plan_tasks.progreso.uso.movimiento y sirve para la validación del POC:
// fps en un Android de gama media (P1), tiempo de preparación (P2),
// seguimiento válido (P3) y aceptación de la cámara (P4).
import type { Modelo, TipoDispositivo } from "./pose/mediapipe";

export interface TelemetriaCasa {
  camara: "si" | "no" | "denegada" | "lenta";
  modelo: Modelo | null;
  fpsMedio: number | null;
  preparacionSeg: number | null;
  empezoIgual: boolean;
  seguimientoValido: number | null;
  pausasSeguimiento: number;
  rondasJugadas: number;
  rondasPasadas: number;
  paradaAntes: boolean;
  plataforma: "web" | "ios" | "android";
  dispositivo: TipoDispositivo;
  // Cómo se jugó (preferencias, no desempeño).
  ritmo?: string;
  musica?: boolean;
  familiar?: boolean;
  sinRodillas?: boolean;
  calibracionCasa?: boolean;
  // Qué juego (simon-dice, yiguirro, carretas, lluvia) y, en el iPhone, por
  // dónde salió el sonido (parlante, airplay…).
  juego?: string;
  salidaAudio?: string;
  // La voz de Clara en la app del iPhone: por dónde salió y cuántas frases no sonaron.
  salidaVoz?: string;
  fallosVoz?: number;
}

export const telemetriaInicial = (plataforma: TelemetriaCasa["plataforma"], dispositivo: TipoDispositivo): TelemetriaCasa => ({
  camara: "no",
  modelo: null,
  fpsMedio: null,
  preparacionSeg: null,
  empezoIgual: false,
  seguimientoValido: null,
  pausasSeguimiento: 0,
  rondasJugadas: 0,
  rondasPasadas: 0,
  paradaAntes: false,
  plataforma,
  dispositivo,
});

// Seguimiento válido redondeado a dos decimales (no hace falta más).
export const redondear = (x: number | null) => (x === null ? null : Math.round(x * 100) / 100);
