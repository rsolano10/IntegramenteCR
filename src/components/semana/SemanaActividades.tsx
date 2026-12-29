import { useState } from "react";
import { Link } from "react-router-dom";
import { resumirDia, tituloDeLaSemana, type Parada } from "../../lib/diasSemana";
import { agruparRepetidas } from "../../lib/agruparRepetidas";
import { contarHechas, estaHecha } from "../../lib/estadoActividad";
import { cuentaDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { TarjetaActividad, Visto } from "../actividad/TarjetaActividad";
import { GrupoRepetida } from "../actividad/GrupoRepetida";
import { CajaAvance } from "../ui/CajaAvance";
import { Semana, TarjetaDelDia } from "./Semana";

// Mi semana (Semana.tsx), con las actividades del día en la tarjeta.
export function SemanaActividades({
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
  const todas = paradas.flatMap((p) => p.tasks);
  const hechas = contarHechas(todas);
  const elegida = paradas[elegido]!;
  return (
    <Semana
      etiqueta="Esta semana"
      dias={paradas.map((p) => ({
        clave: p.dia,
        dia: p.dia,
        numero: p.numero,
        tiempo: p.tiempo,
        completo: p.tasks.length > 0 && p.tasks.every(estaHecha),
        cuenta: p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "día libre",
      }))}
      elegido={elegido}
      onElegir={onElegir}
      encabezado={
        <CajaAvance hechas={hechas} total={todas.length} titulo={tituloDeLaSemana(paradas)}>
          {resumen && (
            <Link to={resumen} className="inline-flex items-center min-h-11 -mb-2 font-semibold text-white underline underline-offset-4 decoration-white/60 hover:decoration-white">
              Ver el resumen
            </Link>
          )}
        </CajaAvance>
      }
      tarjeta={(onHoy) => <TarjetaDia key={elegida.dia} parada={elegida} rutaActividad={rutaActividad} deVos={deVos} onHoy={onHoy} />}
    />
  );
}

function TarjetaDia({ parada: p, rutaActividad, deVos, onHoy }: { parada: Parada; rutaActividad: (id: string) => string; deVos: boolean; onHoy?: () => void }) {
  const [entera, setEntera] = useState(false);
  const r = resumirDia(p.tasks);
  const grupos = entera ? agruparRepetidas(p.tasks) : r.grupos;
  return (
    <TarjetaDelDia dia={p.dia} numero={p.numero} esHoy={p.tiempo === "hoy"} cuenta={p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "Día libre, sin actividades"} onHoy={onHoy}>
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
    </TarjetaDelDia>
  );
}
