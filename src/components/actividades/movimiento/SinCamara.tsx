import { useMemo, useState, type ReactNode } from "react";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { crearJuego, textoFrase, type NivelNum } from "../../../lib/movimiento/simon/juego";
import { EscenarioSimon } from "./EscenarioSimon";
import { ahoraSeg, useBucleSimon } from "./useBucleSimon";

// Modo sin cámara (solo casa): misma voz y mismas rondas, sin detección.
// Después de que Clara dice la orden aparece «Listo, siguiente». Sin marcas,
// pistas ni reloj. El cierre y el registro son los de siempre.
export function SinCamara({
  config,
  clara,
  onParar,
  onTerminado,
  cierre,
}: {
  config: { nivel: NivelNum; rondas: number; trampas: boolean; correccionDeLado: boolean };
  clara: ClaraAudio;
  onParar: (rondasJugadas: number) => void;
  onTerminado: (rondasJugadas: number) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const juego = useMemo(
    () => crearJuego({ modo: "casa", nivel: config.nivel, rondas: config.rondas, trampas: config.trampas, correccionDeLado: config.correccionDeLado, subirSolo: false, mostrarPuntos: false, sinCamara: true }, crearAzar(nuevaSemilla())),
    [config.nivel, config.rondas, config.trampas, config.correccionDeLado],
  );
  const [activo] = useState(true);
  const { estado } = useBucleSimon({ juego, poseRef: null, clara, activo });
  if (!estado) return null;
  const jugadas = estado.ronda;
  return (
    <EscenarioSimon
      e={estado}
      modo="casa"
      videoRef={null}
      poseRef={null}
      onParar={() => {
        clara.detener();
        onParar(jugadas);
      }}
      onPasar={() => juego.pasar(ahoraSeg())}
      cierre={cierre(() => onTerminado(estado.rondas), textoFrase("end-nocam"))}
    />
  );
}
