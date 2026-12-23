import { useMemo, useState, type ReactNode } from "react";
import { crearAzar, nuevaSemilla } from "../../../lib/actividades/azar";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { crearJuego, textoFrase, type NivelNum, type Ritmo, type Variante } from "../../../lib/movimiento/simon/juego";
import type { SimonMove } from "../../../lib/movimiento/simon/movimientos";
import { EscenarioSimon } from "./EscenarioSimon";
import { ahoraSeg, useBucleSimon } from "./useBucleSimon";

// Modo sin cámara (solo casa): misma voz y mismas rondas, sin detección.
// Después de que Clara dice la orden aparece «Listo, siguiente». Sin marcas,
// pistas ni reloj. El cierre y el registro son los de siempre.
export function SinCamara({
  config,
  opciones,
  clara,
  onParar,
  onTerminado,
  cierre,
}: {
  config: { nivel: NivelNum; rondas: number; trampas: boolean; correccionDeLado: boolean; cambioDeRegla?: boolean };
  opciones: { ritmo: Ritmo; musica: boolean; evitar: SimonMove[]; introCorta: boolean; variante?: Variante };
  clara: ClaraAudio;
  onParar: (rondasJugadas: number) => void;
  onTerminado: (rondasJugadas: number) => void;
  cierre: (alSeguir: () => void, frase: string) => ReactNode;
}) {
  const juego = useMemo(
    () =>
      crearJuego(
        { modo: "casa", nivel: config.nivel, rondas: config.rondas, trampas: config.trampas, correccionDeLado: config.correccionDeLado, subirSolo: false, mostrarPuntos: false, sinCamara: true, cambioDeRegla: config.cambioDeRegla, ritmo: opciones.ritmo, evitar: opciones.evitar, introCorta: opciones.introCorta, variante: opciones.variante },
        crearAzar(nuevaSemilla()),
      ),
    // La configuración se fija al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [activo] = useState(true);
  const { estado } = useBucleSimon({ juego, poseRef: null, clara, activo, musica: opciones.musica });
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
      onPausa={() => juego.pausar(ahoraSeg())}
      onPasar={() => juego.pasar(ahoraSeg())}
      cierre={cierre(() => onTerminado(estado.rondas), textoFrase("end-nocam"))}
    />
  );
}
