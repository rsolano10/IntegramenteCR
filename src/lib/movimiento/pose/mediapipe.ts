import type { Joint, PoseFrame, Punto } from "./tipos";

// Capa de MediaPipe Pose Landmarker. Todo se procesa en el dispositivo: el
// motor (wasm) y los modelos se sirven desde la propia app
// (public/movimiento/), nunca desde un CDN, y ningún fotograma sale de acá.

// Índices de BlazePose (33 puntos) que usamos, con el nombre del Swift.
// Los nombres izquierda/derecha de MediaPipe ya son los anatómicos: no se
// intercambian al espejar.
export const INDICE_BLAZEPOSE: Partial<Record<Joint, number>> = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
};

export interface LandmarkCrudo {
  x: number;
  y: number;
  visibility?: number;
}

// Landmarks crudos (imagen sin espejar) → pose en espacio espejado: x' = 1 - x.
// `neck` y `root` son el punto medio de hombros y de caderas, con la menor
// de las dos confianzas.
export function poseDesdeLandmarks(lm: LandmarkCrudo[] | null | undefined, aspect: number, timestamp: number): PoseFrame {
  const joints: PoseFrame["joints"] = {};
  const confidence: PoseFrame["confidence"] = {};
  if (lm && lm.length >= 29) {
    for (const [j, i] of Object.entries(INDICE_BLAZEPOSE) as [Joint, number][]) {
      const p = lm[i];
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      joints[j] = { x: 1 - p.x, y: p.y };
      confidence[j] = p.visibility ?? 0;
    }
    const medio = (a: Joint, b: Joint, nuevo: Joint) => {
      const pa = joints[a];
      const pb = joints[b];
      if (!pa || !pb) return;
      joints[nuevo] = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } as Punto;
      confidence[nuevo] = Math.min(confidence[a] ?? 0, confidence[b] ?? 0);
    };
    medio("leftShoulder", "rightShoulder", "neck");
    medio("leftHip", "rightHip", "root");
  }
  return { joints, confidence, aspect, timestamp };
}

export type Modelo = "lite" | "full";
export const RUTA_MOTOR = "/movimiento/mediapipe";
export const rutaModelo = (m: Modelo) => `/movimiento/modelos/pose_landmarker_${m}.task`;

// Umbrales de detección, presencia y seguimiento (spec 5.4).
const UMBRAL = 0.5;

export interface Detector {
  modelo: Modelo;
  detectar: (video: HTMLVideoElement, timestampMs: number) => LandmarkCrudo[] | null;
  cerrar: () => void;
}

// Carga perezosa: MediaPipe solo se descarga cuando alguien toca «Empezar».
// GPU con respaldo a CPU.
export async function crearDetector(modelo: Modelo): Promise<Detector> {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const base = (typeof window !== "undefined" ? window.location.origin : "") + RUTA_MOTOR;
  const motor = await FilesetResolver.forVisionTasks(base);
  const opciones = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: rutaModelo(modelo), delegate },
    runningMode: "VIDEO" as const,
    numPoses: 1,
    minPoseDetectionConfidence: UMBRAL,
    minPosePresenceConfidence: UMBRAL,
    minTrackingConfidence: UMBRAL,
    outputSegmentationMasks: false,
  });
  let landmarker;
  try {
    landmarker = await PoseLandmarker.createFromOptions(motor, opciones("GPU"));
  } catch {
    landmarker = await PoseLandmarker.createFromOptions(motor, opciones("CPU"));
  }
  let ultimo = -1;
  return {
    modelo,
    detectar(video, timestampMs) {
      // MediaPipe exige un timestamp estrictamente creciente.
      const t = Math.max(ultimo + 1, Math.round(timestampMs));
      ultimo = t;
      const r = landmarker.detectForVideo(video, t);
      return (r.landmarks?.[0] as LandmarkCrudo[] | undefined) ?? null;
    },
    cerrar() {
      try {
        landmarker.close();
      } catch {
        // Ya estaba cerrado.
      }
    },
  };
}

// Dispositivo, para elegir modelo y para la telemetría.
export type TipoDispositivo = "telefono" | "tablet" | "escritorio";
export function tipoDispositivo(): TipoDispositivo {
  if (typeof window === "undefined") return "escritorio";
  const ua = navigator.userAgent;
  const tactil = navigator.maxTouchPoints > 1;
  const corto = Math.min(window.screen.width, window.screen.height);
  if (/iPad|Tablet/i.test(ua) || (tactil && /Macintosh/.test(ua)) || (tactil && corto >= 600)) return "tablet";
  if (/Mobi|Android|iPhone/i.test(ua) || (tactil && corto < 600)) return "telefono";
  return "escritorio";
}

// Consultorio, escritorio y tablets: full. Teléfonos: lite.
export const modeloInicial = (d: TipoDispositivo): Modelo => (d === "telefono" ? "lite" : "full");
// Si en los primeros 2 s full da menos de 15 fps, se pasa a lite; con lite
// por debajo de 10, el dispositivo es lento para la cámara.
export const FPS_MINIMO_FULL = 15;
export const FPS_MINIMO_LITE = 10;
