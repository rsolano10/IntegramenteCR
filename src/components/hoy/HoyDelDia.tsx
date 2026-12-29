import { Link } from "react-router-dom";
import type { PlanTask } from "../../lib/mockData";
import { partesDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { useParaMi } from "../../lib/useParaMi";
import { ETIQUETA_ESTADO, contarHechas, estaRegistrada } from "../../lib/estadoActividad";
import { mensajeDelDia } from "../../lib/textosDelDia";
import { CajaAvance } from "../ui/CajaAvance";
import { CajaDiaLibre } from "./CajaProximaSemana";
import { TarjetaActividad } from "../actividad/TarjetaActividad";
import { Linea, type Parada } from "./Linea";

// Pantalla "Hoy" (familia y participante). Pocas actividades por día (no más
// de 8): el avance arriba, lo ya hecho en una línea, la próxima destacada y
// lo que sigue.
// `size="large"` es la escala de la vista del participante (letra y toques
// más grandes, menos texto).

export type HoySize = "compact" | "large";


// ─── Avance del día ───

// La caja de avance de Hoy: la misma que en Mi semana. La próxima
// actividad ya no va aparte: queda destacada en su lugar en la lista.
export function ResumenDelDia({ tasks, quien, size = "compact" }: { tasks: PlanTask[]; quien: string | null; size?: HoySize }) {
  const hechas = contarHechas(tasks);
  const pendientes = tasks.filter((t) => !estaRegistrada(t)).length;
  const cuenta = (e: PlanTask["estado"]) => tasks.filter((t) => t.estado === e).length;
  const { titulo, detalle } = mensajeDelDia(
    { hechas, pendientes, total: tasks.length, enteras: cuenta("realizado"), enParte: cuenta("parcial"), no: cuenta("no") },
    size === "large" ? "participante" : "familia",
    quien,
  );
  return <CajaAvance hechas={hechas} total={tasks.length} titulo={titulo} detalle={detalle} large={size === "large"} />;
}

// ─── Las actividades del día ───

// El día en una línea vertical, en orden: con visto lo ya registrado (con más
// de tres, juntas en una sola que se abre), la próxima destacada con su botón
// y las demás de hoy, cada una con su hora.
export function LineaDelDia({ tasks, size = "compact", rutaActividad }: { tasks: PlanTask[]; size?: HoySize; rutaActividad: (id: string) => string }) {
  const large = size === "large";
  const paraMi = useParaMi();
  const { registradas, proxima, despues } = partesDelDia(tasks);
  const juntas = registradas.length > 3 && !!proxima;
  const paradas: Parada[] = [
    ...(juntas
      ? [
          {
            clave: "registradas",
            tipo: "hecha" as const,
            cuerpo: (
              <details className="group/hechas">
                <summary
                  className={`list-none [&::-webkit-details-marker]:hidden flex items-center gap-3 rounded-[14px] px-3 cursor-pointer hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo ${large ? "min-h-13" : "min-h-11"}`}
                >
                  <span className={`min-w-0 flex-1 font-medium leading-snug text-tinta-suave ${large ? "text-[18px]" : "text-[16px]"}`}>{textoRegistradas(registradas, large || paraMi)}</span>
                  <span className={`shrink-0 font-semibold text-verde-profundo ${large ? "text-[17px]" : "text-[15px]"}`}>
                    <span className="group-open/hechas:hidden">Ver</span>
                    <span className="hidden group-open/hechas:inline">Cerrar</span>
                  </span>
                </summary>
                <ul className="list-none m-0 p-0">
                  {registradas.map((t) => (
                    <li key={t.id}>
                      <Registrada task={t} large={large} to={rutaActividad(t.id)} />
                    </li>
                  ))}
                </ul>
              </details>
            ),
          },
        ]
      : registradas.map((t) => ({ clave: t.id, tipo: "hecha" as const, cuerpo: <Registrada task={t} large={large} to={rutaActividad(t.id)} /> }))),
    ...(proxima ? [{ clave: proxima.id, tipo: "ahora" as const, cuerpo: <TarjetaActividad task={proxima} large={large} proxima to={rutaActividad(proxima.id)} /> }] : []),
    ...despues.map((t) => ({ clave: t.id, tipo: "sigue" as const, cuerpo: <TarjetaActividad task={t} large={large} suelta={false} enLinea to={rutaActividad(t.id)} /> })),
  ];

  return <Linea paradas={paradas} label="Las actividades de hoy, en orden" large={large} sigueAbajo />;
}

// Lo ya contado, en una línea tranquila.
function Registrada({ task, to, large }: { task: PlanTask; to: string; large: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-[14px] px-3 py-1.5 no-underline hover:bg-white focus-visible:outline-2 focus-visible:outline-verde-profundo ${large ? "min-h-13" : "min-h-11"}`}>
      <span className={`min-w-0 flex-1 font-medium leading-snug text-tinta-suave ${large ? "text-[18px]" : "text-[16px]"}`}>{task.titulo}</span>
      <span className={`shrink-0 font-semibold ${large ? "text-[17px]" : "text-[15px]"} ${task.estado === "realizado" ? "text-semaforo-verde-texto" : "text-tinta-suave"}`}>{ETIQUETA_ESTADO[task.estado]}</span>
    </Link>
  );
}

// ─── Cierre del día ───

// «¿Con ganas de más?»: un enlace discreto a las actividades extra.
export function EnlaceExtras({ to, claro = false }: { to: string; claro?: boolean }) {
  // claro: sobre la caja verde de la marca.
  const color = claro ? "text-white decoration-white/50 hover:decoration-white" : "text-verde-profundo decoration-verde-serenidad/50 hover:decoration-verde-profundo";
  return (
    <Link to={to} className={`inline-flex items-center min-h-11 text-[15px] font-semibold underline underline-offset-4 ${color}`}>
      ¿Con ganas de más?
    </Link>
  );
}

// El final de la línea del día: la luna está siempre, para que se vea dónde
// termina el día; «¡Listo por hoy!» aparece cuando ya se registró todo.
export function CierreDelDia({ pendientes, size = "compact", extras, preguntas = false }: { pendientes: number; size?: HoySize; extras?: string; preguntas?: boolean }) {
  const large = size === "large";
  const listo = pendientes === 0;

  return (
    <div className={`relative ${large ? "pl-14" : "pl-12"}`}>
      {/* Sigue la línea de las actividades (Linea.tsx) hasta la luna. */}
      <span aria-hidden="true" className={`absolute left-[12.5px] top-0 h-4 w-[3px] ${listo ? "bg-verde-serenidad" : "bg-borde-campo"}`} />
      <span
        aria-hidden="true"
        className={`absolute left-[-4px] top-4 w-9 h-9 rounded-full border flex items-center justify-center ${listo ? "bg-verde-profundo border-verde-profundo text-white" : "bg-white border-borde-campo text-tinta-suave"}`}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.5 14.2A7.5 7.5 0 1 1 9.8 4.5a6 6 0 0 0 9.7 9.7z" />
        </svg>
      </span>
      <div className="min-h-13 pt-4" role="status">
        {listo && <p className={`m-0 min-h-9 flex items-center font-serif leading-tight text-tinta ${large ? "text-[24px]" : "text-[20px]"}`}>¡Listo por hoy!</p>}
      </div>
      {listo && extras && <EnlaceExtras to={extras} />}
      {/* Las preguntas cortas del día (primero, cómo estuvo de ánimo). */}
      {listo && preguntas && (
        <Link to="/app/cuenta/preguntas?tema=dia" className="flex w-fit min-h-11 items-center text-base font-semibold text-verde-profundo underline underline-offset-4 decoration-verde-serenidad/60">
          ¿Un minuto más? Contanos cómo están las cosas
        </Link>
      )}
    </div>
  );
}

// ─── Estado vacío ───

export function DiaLibre({ size = "compact", titulo = "Un día libre", mensaje, extras }: { size?: HoySize; titulo?: string; mensaje: string; extras?: string }) {
  return (
    <CajaDiaLibre titulo={titulo} detalle={mensaje} large={size === "large"}>
      {extras && (
        <div className="mt-1 -mb-2">
          <EnlaceExtras to={extras} claro />
        </div>
      )}
    </CajaDiaLibre>
  );
}
