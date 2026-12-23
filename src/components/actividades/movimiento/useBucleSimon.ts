import { useEffect, useRef, useState } from "react";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { Musica, sonar, sonarPaso } from "../../../lib/movimiento/sonidos";
import { FACTOR_RITMO, PULSO_NIVEL } from "../../../lib/movimiento/simon/reglas";
import { confiable, type Joint, type PoseFrame } from "../../../lib/movimiento/pose/tipos";
import type { EstadoSimon, JuegoSimon } from "../../../lib/movimiento/simon/juego";
import { articulaciones } from "../../../lib/movimiento/simon/movimientos";

// El bucle del juego: en cada cuadro de animación le pasa al juego la última
// pose (solo lo confiable decide) y si el seguimiento alcanza para la orden
// actual; hace sonar la voz y los sonidos que el juego pide, y lleva la
// cuenta técnica (seguimiento válido, pausas) para la telemetría. Con
// música: el pulso de fondo (más rápido con el nivel, más bajo mientras
// Clara habla) y una nota que sube mientras se sostiene la orden.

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

const CON_MUSICA = new Set(["subeNivel", "girando", "listo", "orden", "resultado", "pausaSeguimiento"]);

export function useBucleSimon({
  juego,
  poseRef,
  clara,
  activo,
  musica = false,
  alCuadro,
}: {
  juego: JuegoSimon | null;
  poseRef: React.RefObject<PoseFrame | null> | null;
  clara: ClaraAudio;
  activo: boolean;
  musica?: boolean;
  // En cada cuadro, con la pose suavizada (sin filtrar por confianza) y el estado nuevo: para grabar.
  alCuadro?: (pose: PoseFrame | null, e: EstadoSimon, t: number) => void;
}) {
  const alCuadroRef = useRef(alCuadro);
  alCuadroRef.current = alCuadro;
  const [estado, setEstado] = useState<EstadoSimon | null>(null);
  const medidas = useRef<MedidasSeguimiento>({ cuadrosOrden: 0, cuadrosOk: 0, pausas: 0 });

  useEffect(() => {
    if (!juego || !activo) return;
    let id = 0;
    let ultimaFicha = 0;
    let ultimoSonido = 0;
    let faseAnterior = "";
    let pasoSostener = 0;
    const fondo = musica ? new Musica() : null;
    const factor = FACTOR_RITMO[juego.config.ritmo ?? "normal"].pausa;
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
      alCuadroRef.current?.(crudo, e, now);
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
      // Notas del sostener: al pasar el 25, 50 y 75 %.
      const cuarto = e.fase === "orden" && e.esSimon ? Math.floor(e.progresoSostener * 4) : 0;
      if (cuarto > pasoSostener && cuarto >= 1 && cuarto <= 3) sonarPaso(cuarto - 1);
      pasoSostener = cuarto;
      if (fondo) {
        if (CON_MUSICA.has(e.fase) && !e.pausado && !e.dePie) {
          fondo.tempo(PULSO_NIVEL[e.nivel] / factor);
          fondo.empezar();
          fondo.bajar(!!e.vozPendiente);
        } else fondo.parar();
      }
      setEstado(e);
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(id);
      clara.detener();
      fondo?.parar();
    };
  }, [juego, activo, poseRef, clara, musica]);

  const seguimientoValido = () => {
    const m = medidas.current;
    return m.cuadrosOrden > 0 ? m.cuadrosOk / m.cuadrosOrden : null;
  };
  return { estado, medidas, seguimientoValido };
}
