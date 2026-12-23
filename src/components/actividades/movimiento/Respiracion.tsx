import { useEffect, useRef, useState } from "react";
import type { ClaraAudio } from "../../../lib/movimiento/claraAudio";
import { confiable, type PoseFrame } from "../../../lib/movimiento/pose/tipos";
import { acompana, alturaBrazos, momento, RESPIRACION } from "../../../lib/movimiento/respiracion";

// «Respirá con Clara»: la vuelta a la calma al final de cada juego de
// movimiento (casa). Una guaria morada se abre al tomar aire y se cierra al
// soltarlo; con cámara, brilla cuando los brazos la acompañan. No cuenta nada
// y se puede saltar.

export const CLAVES_RESPIRACION = ["respira-intro", "respira-fin"];

export function Respiracion({ poseRef, clara, onListo }: { poseRef: React.RefObject<PoseFrame | null> | null; clara: ClaraAudio; onListo: () => void }) {
  const [etapa, setEtapa] = useState<"intro" | "respirar" | "fin">("intro");
  const [m, setM] = useState(() => momento(0));
  const [brilla, setBrilla] = useState(false);
  const ficha = useRef(0);
  const desde = useRef(0);

  // Clara explica; la flor arranca cuando termina (o a los 12 s, por si no avisa).
  useEffect(() => {
    let vivo = true;
    ficha.current += 1;
    const respaldo = window.setTimeout(() => vivo && setEtapa((e) => (e === "intro" ? "respirar" : e)), 12000);
    clara.decir("respira-intro", ficha.current, () => vivo && setEtapa((e) => (e === "intro" ? "respirar" : e)));
    return () => {
      vivo = false;
      window.clearTimeout(respaldo);
      clara.detener();
    };
  }, [clara]);

  useEffect(() => {
    if (etapa !== "respirar") return;
    desde.current = performance.now();
    let id = 0;
    const paso = () => {
      const t = (performance.now() - desde.current) / 1000;
      const ahora = momento(t);
      setM(ahora);
      const crudo = poseRef?.current ?? null;
      setBrilla(acompana(alturaBrazos(crudo ? confiable(crudo) : null), ahora.apertura));
      if (ahora.terminado) {
        setEtapa("fin");
        ficha.current += 1;
        clara.decir("respira-fin", ficha.current, () => {});
        return;
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [etapa, poseRef, clara]);

  const texto = etapa === "intro" ? "Terminamos con calma" : etapa === "fin" ? "¡Muy bien!" : m.parte === "sube" ? "Tomá aire y subí los brazos" : "Soltá el aire y bajalos";
  const apertura = etapa === "respirar" ? m.apertura : etapa === "fin" ? 0.6 : 0;

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-auto p-4 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="grid w-full max-w-md justify-items-center gap-4 rounded-[28px] bg-fondo-papel/95 p-6 text-center text-tinta shadow-elevada bajo:max-w-2xl bajo:grid-cols-[auto_1fr] bajo:items-center bajo:gap-6 bajo:p-4">
        <Guaria apertura={apertura} brilla={brilla && etapa === "respirar"} />
        <div className="grid gap-3">
          <p className="m-0 font-serif text-[30px] leading-tight text-verde-profundo bajo:text-[24px]" role="status" aria-live="polite">
            {texto}
          </p>
          {etapa === "respirar" && (
            <p className="m-0 text-[16px] text-tinta-suave tabular-nums">
              Respiración {m.ciclo + 1} de {RESPIRACION.ciclos}
            </p>
          )}
          {etapa === "intro" && <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">Subí los brazos despacio mientras tomás aire, y bajalos mientras lo soltás. Seguí a la flor.</p>}
          {etapa === "fin" ? (
            <button type="button" onClick={onListo} autoFocus className="min-h-14 w-full rounded-full border-0 bg-verde-profundo px-6 text-[18px] font-bold text-white cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital">
              Seguir
            </button>
          ) : (
            <button type="button" onClick={onListo} className="min-h-14 w-full rounded-full border-[1.5px] border-borde bg-white px-6 text-[17px] font-semibold text-tinta cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-mostaza-vital">
              Saltar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// La guaria morada (flor nacional): cinco pétalos y el labelo, que se abren con la respiración.
function Guaria({ apertura, brilla }: { apertura: number; brilla: boolean }) {
  const escala = 0.5 + 0.5 * apertura;
  const giro = 18 * (1 - apertura);
  return (
    <svg viewBox="-110 -110 220 220" className="block h-[min(44vh,240px)] w-[min(44vh,240px)] bajo:h-[min(60vh,200px)] bajo:w-[min(60vh,200px)]" aria-hidden="true">
      <circle r="104" fill={brilla ? "#e7f0f0" : "transparent"} stroke={brilla ? "#3f6a70" : "transparent"} strokeWidth="4" style={{ transition: "fill 300ms, stroke 300ms" }} />
      <g transform={`scale(${escala}) rotate(${giro})`}>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy="-52" rx="24" ry="50" fill="#b98bc9" stroke="#8d5aa1" strokeWidth="2" transform={`rotate(${a})`} />
        ))}
        <ellipse cx="0" cy="18" rx="30" ry="34" fill="#7a3f8e" />
        <ellipse cx="0" cy="8" rx="12" ry="14" fill="#f2c14e" />
      </g>
    </svg>
  );
}
