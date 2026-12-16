import type { Joint, PoseFrame, Punto, Punto3 } from "./tipos";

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
  z?: number;
  visibility?: number;
}

// Landmarks crudos (imagen sin espejar) → pose en espacio espejado: x' = 1 - x.
// `neck` y `root` son el punto medio de hombros y de caderas, con la menor
// de las dos confianzas.
// Con los puntos 3D (worldLandmarks), en metros: x se espeja igual (x' = -x).
export function poseDesdeLandmarks(lm: LandmarkCrudo[] | null | undefined, aspect: number, timestamp: number, mundoCrudo?: LandmarkCrudo[] | null): PoseFrame {
  const joints: PoseFrame["joints"] = {};
  const confidence: PoseFrame["confidence"] = {};
  const mundo: Partial<Record<Joint, Punto3>> = {};
  const conMundo = !!mundoCrudo && mundoCrudo.length >= 29;
  if (lm && lm.length >= 29) {
    for (const [j, i] of Object.entries(INDICE_BLAZEPOSE) as [Joint, number][]) {
      const p = lm[i];
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      joints[j] = { x: 1 - p.x, y: p.y };
      confidence[j] = p.visibility ?? 0;
      const w = conMundo ? mundoCrudo![i] : null;
      if (w && Number.isFinite(w.x) && Number.isFinite(w.y) && Number.isFinite(w.z ?? NaN)) mundo[j] = { x: -w.x, y: w.y, z: w.z as number };
    }
    const medio = (a: Joint, b: Joint, nuevo: Joint) => {
      const pa = joints[a];
      const pb = joints[b];
      if (!pa || !pb) return;
      joints[nuevo] = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } as Punto;
      confidence[nuevo] = Math.min(confidence[a] ?? 0, confidence[b] ?? 0);
      const ma = mundo[a];
      const mb = mundo[b];
      if (ma && mb) mundo[nuevo] = { x: (ma.x + mb.x) / 2, y: (ma.y + mb.y) / 2, z: (ma.z + mb.z) / 2 };
    };
    medio("leftShoulder", "rightShoulder", "neck");
    medio("leftHip", "rightHip", "root");
  }
  return conMundo ? { joints, confidence, aspect, timestamp, mundo } : { joints, confidence, aspect, timestamp };
}

export type Modelo = "lite" | "full" | "heavy";
export const RUTA_MOTOR = "/movimiento/mediapipe";
export const rutaModelo = (m: Modelo) => `/movimiento/modelos/pose_landmarker_${m}.task`;

// Umbrales de detección, presencia y seguimiento (spec 5.4).
const UMBRAL = 0.5;

export interface Detector {
  modelo: Modelo;
  detectar: (video: HTMLVideoElement, timestampMs: number) => { landmarks: LandmarkCrudo[]; mundo: LandmarkCrudo[] | null } | null;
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
      const lm = r.landmarks?.[0] as LandmarkCrudo[] | undefined;
      if (!lm) return null;
      return { landmarks: lm, mundo: (r.worldLandmarks?.[0] as LandmarkCrudo[] | undefined) ?? null };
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

// Siempre se arranca con full, también en teléfonos: es bastante más preciso
// en muñecas y rodillas, y la medición de los primeros 2 s baja a lite si el
// equipo no da. Solo los teléfonos con poca memoria (3 GB o menos, cuando el
// navegador lo informa) arrancan en lite.
export function modeloInicial(d: TipoDispositivo): Modelo {
  const memoria = typeof navigator !== "undefined" ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined;
  return d === "telefono" && typeof memoria === "number" && memoria <= 3 ? "lite" : "full";
}
// Consultorio con compu de escritorio: heavy, si el equipo lo sostiene.
export const modeloConsultorio = (d: TipoDispositivo): Modelo => (d === "escritorio" ? "heavy" : "full");
// Si en los primeros 2 s heavy da menos de 20 fps, se pasa a full; full con
// menos de 15, a lite; con lite por debajo de 10, el dispositivo es lento.
export const FPS_MINIMO_HEAVY = 20;
export const FPS_MINIMO_FULL = 15;
export const FPS_MINIMO_LITE = 10;
