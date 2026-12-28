import { useState } from "react";
import { Link } from "react-router-dom";
import { resumirDia, tituloDelCamino, type Parada } from "../../lib/caminoSemana";
import { agruparRepetidas } from "../../lib/agruparRepetidas";
import { contarHechas, estaHecha } from "../../lib/estadoActividad";
import { cuentaDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { actividadesHechas } from "../../lib/planWeek";
import { useAltoCamino } from "../../lib/useAltoCamino";
import { TarjetaActividad, Visto } from "../actividad/TarjetaActividad";
import { GrupoRepetida } from "../actividad/GrupoRepetida";
import { Camino, TarjetaCamino } from "./Camino";

// Mi semana como un camino a casa (Camino.tsx), con las actividades del día
// en la tarjeta del medio.
export function CaminoSemana({
  paradas,
  elegido,
  onElegir,
  rutaActividad,
  resumen,
  deVos,
}: {
  paradas: Parada[];
  /** El día que se está mirando (posición en `paradas`). */
  elegido: number;
  onElegir: (i: number) => void;
  rutaActividad: (id: string) => string;
  resumen: string | null;
  deVos: boolean;
}) {
  const n = paradas.length;
  const hoy = paradas.findIndex((p) => p.tiempo === "hoy");
  const todas = paradas.flatMap((p) => p.tasks);
  const hechas = contarHechas(todas);
  const elegida = paradas[elegido]!;
  return (
    <Camino
      etiqueta="Esta semana"
      paradas={paradas.map((p) => ({
        clave: p.dia,
        dia: p.dia,
        numero: p.numero,
        tiempo: p.tiempo,
        completo: p.tasks.length > 0 && p.tasks.every(estaHecha),
        cuenta: p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "día libre",
      }))}
      elegido={elegido}
      onElegir={onElegir}
      completa={todas.length > 0 && hechas === todas.length}
      encabezado={
        <div className="relative px-4.5 mb-1.5 max-sm:[@media(max-height:700px)]:mb-0">
          <h2 className={`m-0 font-serif font-normal text-[25px] leading-tight text-tinta ${n > 1 && hoy === n - 1 ? "" : "pr-16"}`}>{tituloDelCamino(paradas, deVos)}</h2>
          <p className="m-0 flex flex-wrap items-center gap-x-4 text-base text-tinta">
            <span>
              <span aria-hidden="true">
                {hechas} de {todas.length} hechas
              </span>
              <span className="sr-only">{actividadesHechas(hechas, todas.length)}</span>
            </span>
            {resumen && (
              <Link to={resumen} className="inline-flex items-center min-h-11 -my-1.5 font-semibold text-tinta underline underline-offset-4 decoration-tinta/50 hover:decoration-tinta">
                Ver el resumen
              </Link>
            )}
          </p>
        </div>
      }
      tarjeta={(onHoy) => <TarjetaDia key={elegida.dia} parada={elegida} rutaActividad={rutaActividad} deVos={deVos} onHoy={onHoy} />}
    />
  );
}

function TarjetaDia({ parada: p, rutaActividad, deVos, onHoy }: { parada: Parada; rutaActividad: (id: string) => string; deVos: boolean; onHoy?: () => void }) {
  const [entera, setEntera] = useState(false);
  const alto = useAltoCamino();
  const r = resumirDia(p.tasks, alto);
  const grupos = entera ? agruparRepetidas(p.tasks) : r.grupos;
  return (
    <TarjetaCamino dia={p.dia} numero={p.numero} esHoy={p.tiempo === "hoy"} cuenta={p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "Día libre, sin actividades"} onHoy={onHoy}>
      {!entera && r.juntas.length > 0 && (
        <p className="m-0 flex items-center gap-3 min-h-13 px-4 text-base font-medium text-tinta-suave">
          <span aria-hidden="true" className="shrink-0 mx-[9px] w-7 h-7 rounded-full flex items-center justify-center bg-seccion-fria text-semaforo-verde-texto">
            <Visto />
          </span>
          {textoRegistradas(r.juntas, deVos)}
        </p>
      )}
      {grupos.map((g) =>
        g.length > 1 ? (
          <div key={g[0]!.id} className="px-3 py-1.5">
            <GrupoRepetida tasks={g} ruta={rutaActividad} />
          </div>
        ) : (
          <TarjetaActividad key={g[0]!.id} task={g[0]!} suelta={false} to={rutaActividad(g[0]!.id)} />
        ),
      )}
      {r.recortado && (
        <button
          type="button"
          aria-expanded={entera}
          onClick={() => setEntera((v) => !v)}
          className="w-full min-h-12 border-0 border-t border-solid border-borde-suave bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer hover:bg-campo"
        >
          {entera ? "Ver menos" : `Ver las ${p.tasks.length} actividades`}
        </button>
      )}
    </TarjetaCamino>
  );
}
