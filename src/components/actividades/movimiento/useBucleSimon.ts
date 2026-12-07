import { useEffect, useRef, useState } from "react";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { sonar } from "../../../lib/movimiento/sonidos";
import { confiable, type Joint, type PoseFrame } from "../../../lib/movimiento/pose/tipos";
import type { EstadoSimon, JuegoSimon } from "../../../lib/movimiento/simon/juego";
import { articulaciones } from "../../../lib/movimiento/simon/movimientos";

// El bucle del juego: en cada cuadro de animación le pasa al juego la última
// pose (solo lo confiable decide) y si el seguimiento alcanza para la orden
// actual; hace sonar la voz y los sonidos que el juego pide, y lleva la
// cuenta técnica (seguimiento válido, pausas) para la telemetría.

export interface MedidasSeguimiento {
  cuadrosOrden: number;
  cuadrosOk: number;
  pausas: number;
}

export const ahoraSeg = () => performance.now() / 1000;

// ¿Se ve lo que necesita la orden actual? Sus articulaciones más hombros y nariz.
export function seguimientoOk(e: EstadoSimon, pose: PoseFrame | null): boolean {
  if (e.fase !== "orden" && e.fase !== "pausaSeguimiento") return true;
  if (!pose || !e.movimiento) return false;
  const necesarias: Joint[] = [...articulaciones(e.movimiento), "leftShoulder", "rightShoulder", "nose"];
  return necesarias.every((j) => (j === "neck" ? !!pose.joints.leftShoulder && !!pose.joints.rightShoulder : !!pose.joints[j]));
}

export function useBucleSimon({ juego, poseRef, clara, activo }: { juego: JuegoSimon | null; poseRef: React.RefObject<PoseFrame | null> | null; clara: ClaraAudio; activo: boolean }) {
  const [estado, setEstado] = useState<EstadoSimon | null>(null);
  const medidas = useRef<MedidasSeguimiento>({ cuadrosOrden: 0, cuadrosOk: 0, pausas: 0 });

  useEffect(() => {
    if (!juego || !activo) return;
    let id = 0;
    let ultimaFicha = 0;
    let ultimoSonido = 0;
    let faseAnterior = "";
    medidas.current = { cuadrosOrden: 0, cuadrosOk: 0, pausas: 0 };
    const inicial = juego.comenzar(ahoraSeg());
    setEstado(inicial);
    const paso = () => {
      const now = ahoraSeg();
      const crudo = poseRef?.current ?? null;
      const pose = crudo ? confiable(crudo) : null;
      const previo = juego.estado();
      const ok = poseRef ? seguimientoOk(previo, pose) : true;
      const e = juego.actualizar(pose, now, ok);
      if (e.fase === "orden" && e.escuchando) {
        medidas.current.cuadrosOrden++;
        if (ok) medidas.current.cuadrosOk++;
      }
      if (e.fase === "pausaSeguimiento" && faseAnterior !== "pausaSeguimiento") medidas.current.pausas++;
      faseAnterior = e.fase;
      if (e.vozPendiente && e.vozPendiente.ficha !== ultimaFicha) {
        ultimaFicha = e.vozPendiente.ficha;
        clara.decir(e.vozPendiente.clave, e.vozPendiente.ficha, (f) => juego.vozTermino(f, ahoraSeg()));
      }
      if (e.sonido && e.sonido.n !== ultimoSonido) {
        ultimoSonido = e.sonido.n;
        sonar(e.sonido.nombre);
      }
      setEstado(e);
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(id);
      clara.detener();
    };
  }, [juego, activo, poseRef, clara]);

  const seguimientoValido = () => {
    const m = medidas.current;
    return m.cuadrosOrden > 0 ? m.cuadrosOk / m.cuadrosOrden : null;
  };
  return { estado, medidas, seguimientoValido };
}
