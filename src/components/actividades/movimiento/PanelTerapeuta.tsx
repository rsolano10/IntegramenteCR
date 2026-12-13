import { useEffect, useState } from "react";
import type { EstadoSimon, JuegoSimon } from "../../../lib/movimiento/simon/juego";
import { ETIQUETA } from "../../../lib/movimiento/simon/movimientos";

// Panel del terapeuta (consultorio): las estadísticas en vivo del Swift
// (liveStats) y los controles. Una columna plegable en el borde; plegada,
// queda un botón chico en una esquina. Atajos: espacio (pausa), flecha
// derecha (omitir), Esc (terminar).
export function PanelTerapeuta({ juego, e, onOmitir, onPausa, onRecalibrar, onTerminar }: { juego: JuegoSimon; e: EstadoSimon; onOmitir: () => void; onPausa: () => void; onRecalibrar: () => void; onTerminar: () => void }) {
  const [abierto, setAbierto] = useState(true);
  const s = juego.estadisticas();

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (ev.key === " ") {
        ev.preventDefault();
        onPausa();
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        onOmitir();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        onTerminar();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onPausa, onOmitir, onTerminar]);

  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] right-[max(16px,env(safe-area-inset-right))] z-20 min-h-12 rounded-full border-0 bg-fondo-papel/95 px-4 text-[15px] font-semibold text-tinta shadow-elevada cursor-pointer">
        Panel
      </button>
    );

  const filas: [string, string][] = [
    ["Nivel", String(e.nivel)],
    ["Ronda", `${Math.min(e.ronda + 1, e.rondas)} de ${e.rondas}`],
    ["Puntos", String(s.puntos)],
    ["Aciertos", String(s.aciertos)],
    ["Racha", String(s.racha)],
  ];
  if (juego.config.trampas) filas.push(["Trampas evitadas", String(s.trampasEvitadas)]);
  if (s.erroresLado > 0) filas.push(["Errores de lado", String(s.erroresLado)]);
  if (e.movimiento) filas.push([e.esSimon ? "Simón dice" : "Trampa", ETIQUETA[e.movimiento]]);
  if (s.reaccionMedia !== null) filas.push(["Reacción media", `${s.reaccionMedia.toFixed(1).replace(".", ",")} s`]);

  const boton = "min-h-12 rounded-xl border-0 px-3 text-[15px] font-semibold cursor-pointer";
  return (
    <aside className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] right-[max(16px,env(safe-area-inset-right))] z-20 w-[min(17rem,40vw)] rounded-2xl bg-fondo-papel/95 p-3 text-tinta shadow-elevada" aria-label="Panel del terapeuta">
      <div className="mb-2 flex items-center justify-between">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-tinta-tenue">Panel del terapeuta</p>
        <button type="button" onClick={() => setAbierto(false)} className="min-h-11 rounded-lg border-0 bg-transparent px-2 text-[14px] font-semibold text-tinta-suave cursor-pointer">
          Plegar
        </button>
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
        {filas.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-tinta-suave">{k}</dt>
            <dd className="m-0 text-right font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {s.pausado && <p className="m-0 mt-2 rounded-lg bg-mostaza-vital/70 px-2 py-1 text-[14px] font-semibold">En pausa</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onOmitir} disabled={e.fase !== "orden"} className={`${boton} bg-white disabled:opacity-40`}>
          Omitir
        </button>
        <button type="button" onClick={onPausa} className={`${boton} bg-white`}>
          {s.pausado ? "Seguir" : "Pausa"}
        </button>
        <button type="button" onClick={onRecalibrar} className={`${boton} bg-white`}>
          Recalibrar
        </button>
        <button type="button" onClick={onTerminar} className={`${boton} bg-verde-profundo text-white`}>
          Terminar
        </button>
      </div>
      <p className="m-0 mt-2 text-[12px] text-tinta-tenue">Espacio: pausa · →: omitir · Esc: terminar</p>
    </aside>
  );
}
