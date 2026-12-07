import { useEffect, useRef, useState } from "react";
import { aPantalla, encajeCover } from "../../../lib/movimiento/pose/pantalla";
import { CONFIANZA_MINIMA, HUESOS, JOINTS, type PoseFrame } from "../../../lib/movimiento/pose/tipos";

// Capa de depuración (?depurar=pose), solo para roles clínicos: esqueleto con
// su visibilidad, fps, modelo, aspecto, luz y lo que el juego evalúa en vivo,
// más una bitácora de rondas con «observado» para la validación (P3 y P6) y
// «Descargar JSON». Nada de esto sale del dispositivo: el JSON lo guarda el
// propio navegador.

export interface FilaBitacora {
  ronda: number;
  nivel: number;
  simon: boolean;
  move: string;
  outcome: string;
  did?: string | null;
  reaction?: number | null;
  observado?: string;
}

export function Depuracion({
  poseRef,
  videoRef,
  fps,
  modelo,
  aspect,
  luz,
  datos,
  bitacora,
  onObservado,
}: {
  poseRef: React.RefObject<PoseFrame | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  fps: number;
  modelo: string | null;
  aspect: number;
  luz: number | null;
  // Lo que el juego evalúa en este cuadro (movimiento, detect, diagnose, reloj…).
  datos?: Record<string, string>;
  bitacora?: FilaBitacora[];
  onObservado?: (ronda: number, texto: string) => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [abierto, setAbierto] = useState(true);

  // Esqueleto: verde si la articulación cuenta para decidir, gris si no.
  useEffect(() => {
    let id = 0;
    const dibujar = () => {
      const c = lienzo.current;
      const v = videoRef.current;
      const p = poseRef.current;
      if (c && v) {
        const r = c.getBoundingClientRect();
        if (c.width !== Math.round(r.width) || c.height !== Math.round(r.height)) {
          c.width = Math.round(r.width);
          c.height = Math.round(r.height);
        }
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, c.width, c.height);
          if (p) {
            const e = encajeCover(v.videoWidth, v.videoHeight, c.width, c.height);
            const sostenidas = new Set(p.held ?? []);
            const cuenta = (j: (typeof JOINTS)[number]) => !sostenidas.has(j) && (p.confidence[j] ?? 0) >= CONFIANZA_MINIMA;
            ctx.lineWidth = 3;
            for (const [a, b] of HUESOS) {
              const pa = p.joints[a];
              const pb = p.joints[b];
              if (!pa || !pb) continue;
              const A = aPantalla(pa, e);
              const B = aPantalla(pb, e);
              ctx.strokeStyle = cuenta(a) && cuenta(b) ? "rgba(106,150,156,0.9)" : "rgba(160,160,160,0.6)";
              ctx.beginPath();
              ctx.moveTo(A.x, A.y);
              ctx.lineTo(B.x, B.y);
              ctx.stroke();
            }
            ctx.font = "11px ui-monospace, monospace";
            for (const j of JOINTS) {
              const pt = p.joints[j];
              if (!pt) continue;
              const P = aPantalla(pt, e);
              ctx.fillStyle = cuenta(j) ? "#3f6a70" : "#999";
              ctx.beginPath();
              ctx.arc(P.x, P.y, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#fff";
              ctx.fillText(((p.confidence[j] ?? 0) * 100).toFixed(0), P.x + 7, P.y - 6);
            }
          }
        }
      }
      id = requestAnimationFrame(dibujar);
    };
    id = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(id);
  }, [poseRef, videoRef]);

  function descargar() {
    const datosJson = { creado: new Date().toISOString(), modelo, aspect, fps, rondas: bitacora ?? [] };
    const blob = new Blob([JSON.stringify(datosJson, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `simon-depuracion-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <canvas ref={lienzo} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
      <div className="absolute left-2 bottom-2 z-30 max-w-[min(26rem,90vw)] rounded-xl bg-tinta/85 text-white text-[12px] font-mono leading-snug">
        <button type="button" onClick={() => setAbierto((x) => !x)} className="w-full text-left px-3 py-1.5 border-0 bg-transparent text-white font-mono cursor-pointer">
          {abierto ? "▾" : "▸"} Depuración · {fps} fps · {modelo ?? "sin modelo"}
        </button>
        {abierto && (
          <div className="px-3 pb-3 grid gap-1 max-h-[50vh] overflow-auto">
            <span>aspect {aspect.toFixed(2)} · luz {luz === null ? "-" : luz.toFixed(2)}</span>
            {Object.entries(datos ?? {}).map(([k, v]) => (
              <span key={k}>
                {k}: {v}
              </span>
            ))}
            {bitacora && bitacora.length > 0 && (
              <div className="mt-2 grid gap-1">
                {bitacora.map((r) => (
                  <label key={r.ronda} className="flex items-center gap-2">
                    <span className="shrink-0">
                      R{r.ronda} N{r.nivel} {r.simon ? "S" : "T"} {r.move} → {r.outcome}
                    </span>
                    <input
                      value={r.observado ?? ""}
                      onChange={(e) => onObservado?.(r.ronda, e.target.value)}
                      placeholder="observado"
                      className="min-w-0 flex-1 rounded bg-white/15 px-1.5 py-0.5 text-white font-mono text-[12px] border-0"
                    />
                  </label>
                ))}
              </div>
            )}
            <button type="button" onClick={descargar} className="mt-2 justify-self-start rounded-lg bg-white text-tinta px-3 py-1 font-sans font-semibold border-0 cursor-pointer">
              Descargar JSON
            </button>
          </div>
        )}
      </div>
    </>
  );
}
