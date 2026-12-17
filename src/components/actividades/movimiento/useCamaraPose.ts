import { activarAudioJuego } from "../../../lib/movimiento/audioNativo";
import { useCallback, useEffect, useRef, useState } from "react";
import { crearDetector, FPS_MINIMO_FULL, FPS_MINIMO_HEAVY, FPS_MINIMO_LITE, poseDesdeLandmarks, type Detector, type Modelo } from "../../../lib/movimiento/pose/mediapipe";
import { evaluarLuz } from "../../../lib/movimiento/pose/luz";
import { ONE_EURO_VISTA, SuavizadorPose } from "../../../lib/movimiento/pose/suavizado";
import type { PoseFrame } from "../../../lib/movimiento/pose/tipos";

// La cámara y la pose, en el dispositivo. Ningún fotograma se sube, se graba
// ni se guarda: el video solo se dibuja en pantalla y se le pasa a MediaPipe.
//   - Pide la cámara frontal (1280x720, respaldo 640x480).
//   - Carga MediaPipe recién acá (al tocar «Empezar»).
//   - En cada cuadro: pose cruda → espejada → suavizada (poseRef, decide) y
//     una versión casi sin retraso para dibujar las marcas (poseVistaRef).
//   - Mide fps y, en los primeros 2 s, baja de heavy a full o de full a lite
//     si hace falta.
//   - Mide la luz cada 500 ms (canvas de 32x18), y si hay una ventana detrás.
//   - Detiene todo al salir, al pasar a segundo plano y al desmontar.

export type EstadoCamara = "inactiva" | "pidiendo" | "cargando" | "lista" | "denegada" | "sinCamara" | "error" | "lenta";

export interface CamaraPose {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  poseRef: React.RefObject<PoseFrame | null>;
  // Solo para dibujar: sigue al cuerpo casi sin retraso.
  poseVistaRef: React.RefObject<PoseFrame | null>;
  estado: EstadoCamara;
  modelo: Modelo | null;
  fps: number;
  fpsMedio: number;
  luz: number | null;
  // Mucha luz detrás de la persona (una ventana): se le ve oscura.
  contraluz: boolean;
  aspect: number;
  camaras: MediaDeviceInfo[];
  // La cámara en uso (para el selector) y cómo cambiarla (se recuerda en este dispositivo).
  camaraId: string | null;
  cambiarCamara: (deviceId: string | null) => void;
  detener: () => void;
}

const CLAVE_CAMARA = "movimiento-camara";
const leerCamara = () => {
  try {
    return localStorage.getItem(CLAVE_CAMARA);
  } catch {
    return null;
  }
};
// La cámara de continuidad del iPhone (o «Desk View») aparece como la frontal
// en una Mac cerca de un iPhone: si hay otra, se prefiere la otra.
const ES_CONTINUIDAD = /iphone|continuity|continuidad|desk view|vista de escritorio/i;

const LUZ_CADA_MS = 500;
const VENTANA_FPS_MS = 1000;
const PRUEBA_FPS_MS = 2000;

export function useCamaraPose({ activa, modeloInicial }: { activa: boolean; modeloInicial: Modelo }): CamaraPose {
  const [deviceId, setDeviceId] = useState<string | null>(() => leerCamara());
  const [camaraId, setCamaraId] = useState<string | null>(null);
  const cambiarCamara = useCallback((id: string | null) => {
    try {
      if (id) localStorage.setItem(CLAVE_CAMARA, id);
      else localStorage.removeItem(CLAVE_CAMARA);
    } catch {
      // Sin almacenamiento: vale para esta sesión.
    }
    setDeviceId(id);
  }, []);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const poseRef = useRef<PoseFrame | null>(null);
  const poseVistaRef = useRef<PoseFrame | null>(null);
  const [contraluz, setContraluz] = useState(false);
  const [estado, setEstado] = useState<EstadoCamara>("inactiva");
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const [fps, setFps] = useState(0);
  const [luz, setLuz] = useState<number | null>(null);
  const [aspect, setAspect] = useState(16 / 9);
  const [camaras, setCamaras] = useState<MediaDeviceInfo[]>([]);
  const fpsTotales = useRef({ cuadros: 0, desde: 0 });
  const [fpsMedio, setFpsMedio] = useState(0);
  const detenerRef = useRef<() => void>(() => {});

  const detener = useCallback(() => detenerRef.current(), []);

  useEffect(() => {
    if (!activa) return;
    let vivo = true;
    let stream: MediaStream | null = null;
    let detector: Detector | null = null;
    let cuadro = 0;
    let usaRvfc = false;
    let ultimaLuz = 0;
    let inicioPrueba = 0;
    let probado = false;
    const tiempos: number[] = [];
    const suavizador = new SuavizadorPose();
    const suavizadorVista = new SuavizadorPose(ONE_EURO_VISTA);
    const lienzoLuz = document.createElement("canvas");
    lienzoLuz.width = 32;
    lienzoLuz.height = 18;

    const parar = () => {
      vivo = false;
      const v = videoRef.current;
      if (v && usaRvfc && "cancelVideoFrameCallback" in v) (v as HTMLVideoElement & { cancelVideoFrameCallback: (h: number) => void }).cancelVideoFrameCallback(cuadro);
      else cancelAnimationFrame(cuadro);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      if (v) v.srcObject = null;
      detector?.cerrar();
      detector = null;
      poseRef.current = null;
      poseVistaRef.current = null;
    };
    detenerRef.current = () => {
      parar();
      setEstado("inactiva");
    };

    const medirLuz = (v: HTMLVideoElement, ahora: number) => {
      if (ahora - ultimaLuz < LUZ_CADA_MS) return;
      ultimaLuz = ahora;
      const ctx = lienzoLuz.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, 32, 18);
      const r = evaluarLuz(ctx.getImageData(0, 0, 32, 18).data, 32, 18);
      setLuz(r.media);
      setContraluz(r.contraluz);
    };

    const cambiarModelo = async (m: Modelo) => {
      detector?.cerrar();
      detector = null;
      setEstado("cargando");
      const nuevo = await crearDetector(m);
      if (!vivo) {
        nuevo.cerrar();
        return;
      }
      detector = nuevo;
      setModelo(m);
      tiempos.length = 0;
      inicioPrueba = performance.now();
      setEstado("lista");
      // La cámara ya está encendida: el audio vuelve a poder salir por AirPlay (iPhone).
      activarAudioJuego();
    };

    const paso = (ahora: number) => {
      if (!vivo) return;
      const v = videoRef.current;
      if (v && detector && v.readyState >= 2 && v.videoWidth > 0) {
        const asp = v.videoWidth / v.videoHeight;
        const crudo = detector.detectar(v, ahora);
        const pose = poseDesdeLandmarks(crudo?.landmarks, asp, ahora, crudo?.mundo);
        poseRef.current = suavizador.aplicar(pose);
        poseVistaRef.current = suavizadorVista.aplicar(pose);
        tiempos.push(ahora);
        while (tiempos.length && ahora - tiempos[0] > VENTANA_FPS_MS) tiempos.shift();
        const f = tiempos.length;
        fpsTotales.current.cuadros++;
        setFps(f);
        medirLuz(v, ahora);
        // En los primeros 2 s: ¿alcanza el dispositivo?
        if (!probado && ahora - inicioPrueba >= PRUEBA_FPS_MS) {
          probado = true;
          if (detector.modelo === "heavy" && f < FPS_MINIMO_HEAVY) {
            probado = false;
            void cambiarModelo("full");
          } else if (detector.modelo === "full" && f < FPS_MINIMO_FULL) {
            probado = false;
            void cambiarModelo("lite");
          } else if (detector.modelo === "lite" && f < FPS_MINIMO_LITE) {
            setEstado("lenta");
          }
        }
      }
      programar();
    };
    const programar = () => {
      const v = videoRef.current;
      if (v && "requestVideoFrameCallback" in v) {
        usaRvfc = true;
        cuadro = (v as HTMLVideoElement & { requestVideoFrameCallback: (cb: (t: number) => void) => number }).requestVideoFrameCallback((t) => paso(t));
      } else {
        cuadro = requestAnimationFrame(paso);
      }
    };

    const arrancar = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado("sinCamara");
        return;
      }
      setEstado("pidiendo");
      const pedir = (w: number, h: number) =>
        navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: w }, height: { ideal: h } } : { facingMode: "user", width: { ideal: w }, height: { ideal: h } },
          audio: false,
        });
      try {
        stream = await pedir(1280, 720).catch(() => pedir(640, 480));
      } catch (e) {
        const nombre = (e as { name?: string })?.name;
        // La cámara elegida ya no está (se desconectó el monitor): la de siempre.
        if (deviceId && (nombre === "OverconstrainedError" || nombre === "NotFoundError" || nombre === "NotReadableError")) {
          cambiarCamara(null);
          return;
        }
        setEstado(nombre === "NotAllowedError" || nombre === "SecurityError" ? "denegada" : nombre === "NotFoundError" ? "sinCamara" : "error");
        return;
      }
      if (!vivo) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const track = stream.getVideoTracks()[0];
      const actual = track?.getSettings().deviceId ?? null;
      setCamaraId(actual);
      try {
        const lista = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
        if (vivo) setCamaras(lista);
        // Sin elección guardada y con la cámara del iPhone por defecto: si hay
        // otra (la del monitor o la de la compu), se usa esa.
        if (vivo && !deviceId && ES_CONTINUIDAD.test(track?.label ?? "")) {
          const otra = lista.find((d) => d.deviceId && d.deviceId !== actual && !ES_CONTINUIDAD.test(d.label));
          if (otra) {
            setDeviceId(otra.deviceId);
            return;
          }
        }
      } catch {
        // Sin lista de cámaras: se usa la frontal.
      }
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      v.muted = true;
      v.playsInline = true;
      await v.play().catch(() => {});
      if (v.videoWidth) setAspect(v.videoWidth / v.videoHeight);
      v.onloadedmetadata = () => v.videoWidth && setAspect(v.videoWidth / v.videoHeight);
      fpsTotales.current = { cuadros: 0, desde: performance.now() };
      try {
        await cambiarModelo(modeloInicial);
      } catch {
        if (vivo) setEstado("error");
        return;
      }
      programar();
    };

    // Segundo plano: se apaga la cámara; al volver, se vuelve a pedir.
    const visibilidad = () => {
      if (document.visibilityState === "hidden") {
        parar();
        setEstado("inactiva");
      } else if (!stream) {
        vivo = true;
        void arrancar();
      }
    };
    document.addEventListener("visibilitychange", visibilidad);
    void arrancar();
    const reloj = window.setInterval(() => {
      const { cuadros, desde } = fpsTotales.current;
      const s = (performance.now() - desde) / 1000;
      if (s > 0) setFpsMedio(Math.round(cuadros / s));
    }, 1000);
    return () => {
      document.removeEventListener("visibilitychange", visibilidad);
      window.clearInterval(reloj);
      parar();
    };
  }, [activa, modeloInicial, deviceId, cambiarCamara]);

  return { videoRef, poseRef, poseVistaRef, estado, modelo, fps, fpsMedio, luz, contraluz, aspect, camaras, camaraId, cambiarCamara, detener };
}
