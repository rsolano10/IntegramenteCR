import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { PlanTask } from "../../lib/mockData";
import { partesDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { useParaMi } from "../../lib/useParaMi";
import { ETIQUETA_ESTADO, contarHechas, estaRegistrada } from "../../lib/estadoActividad";
import { cierreDelDia, mensajeDelDia } from "../../lib/textosDelDia";
import type { SiguienteDia } from "../../lib/siguienteDia";
import { CajaAvance } from "../ui/CajaAvance";
import { CajaDiaLibre } from "./CajaProximaSemana";
import { TarjetaActividad, Visto } from "../actividad/TarjetaActividad";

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
  const paradas: { clave: string; tipo: "hecha" | "ahora" | "sigue"; cuerpo: ReactNode }[] = [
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

  // Una sola línea vertical: verde hasta donde va el día, arena lo que falta.
  return (
    <ol aria-label="Las actividades de hoy, en orden" className="list-none m-0 p-0">
      {paradas.map((x, i) => {
        const alto = x.tipo === "hecha" ? (large ? 26 : 22) : x.tipo === "ahora" ? (large ? 58 : 50) : large ? 42 : 38; // centro del punto
        return (
          <li key={x.clave} className={`relative ${large ? "pl-10" : "pl-9"} ${i === paradas.length - 1 ? "" : x.tipo === "ahora" ? "pb-4" : "pb-2"} ${x.tipo === "ahora" && i > 0 ? "pt-2" : ""}`}>
            {i > 0 && <span aria-hidden="true" className={`absolute left-[12.5px] top-0 w-[3px] ${x.tipo === "sigue" ? "bg-borde-campo" : "bg-verde-serenidad"}`} style={{ height: alto }} />}
            {i < paradas.length - 1 && <span aria-hidden="true" className={`absolute left-[12.5px] bottom-0 w-[3px] ${x.tipo === "hecha" ? "bg-verde-serenidad" : "bg-borde-campo"}`} style={{ top: alto }} />}
            <Punto tipo={x.tipo} centro={alto} />
            {x.cuerpo}
          </li>
        );
      })}
    </ol>
  );
}

function Punto({ tipo, centro }: { tipo: "hecha" | "ahora" | "sigue"; centro: number }) {
  const lado = tipo === "sigue" ? 16 : 28;
  return (
    <span
      aria-hidden="true"
      className={`absolute z-[1] flex items-center justify-center rounded-full ${
        tipo === "hecha" ? "bg-verde-profundo text-white" : tipo === "ahora" ? "bg-mostaza-vital border-[3px] border-verde-profundo" : "bg-fondo-papel border-[3px] border-[#b9b291]"
      }`}
      style={{ width: lado, height: lado, left: 14 - lado / 2, top: centro - lado / 2 }}
    >
      {tipo === "hecha" && <Visto />}
    </span>
  );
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

// Cierre de la línea del día: un final tranquilo después de la última
// actividad, que dice qué sigue (mañana o el cierre de la semana).
// «¿Con ganas de más?»: un enlace discreto a las actividades extra.
export function EnlaceExtras({ to, claro = false }: { to: string; claro?: boolean }) {
  // claro: sobre la caja verde de la marca.
  const color = claro ? "text-white decoration-white/50 hover:decoration-white" : "text-verde-profundo decoration-verde-serenidad/50 hover:decoration-verde-profundo";
  return (
    <Link to={to} className={`inline-flex items-center gap-1.5 min-h-11 text-[15px] font-semibold underline underline-offset-4 ${color}`}>
      ¿Con ganas de más?
      <span aria-hidden="true">›</span>
    </Link>
  );
}

export function CierreDelDia({ pendientes, siguiente, size = "compact", extras, preguntas = false }: { pendientes: number; siguiente: SiguienteDia | null; size?: HoySize; extras?: string; preguntas?: boolean }) {
  const large = size === "large";
  // Con actividades pendientes no hay cierre: un ícono solo no dice nada.
  if (pendientes > 0) return null;
  const { titulo, detalle, icono } = cierreDelDia(pendientes, siguiente, large ? "participante" : "familia");

  return (
    <div className="flex flex-col items-center text-center pt-1" role="status">
      <span aria-hidden="true" className="h-6 w-[2px] rounded-full bg-[repeating-linear-gradient(to_bottom,#ddd7be_0_4px,transparent_4px_8px)]" />
      <span aria-hidden="true" className={`mt-2 rounded-full bg-white border border-borde flex items-center justify-center text-verde-profundo ${large ? "w-14 h-14" : "w-12 h-12"}`}>
        {icono === "luna" ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19.5 14.2A7.5 7.5 0 1 1 9.8 4.5a6 6 0 0 0 9.7 9.7z" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 21V4M6 4h11l-2 4 2 4H6" />
          </svg>
        )}
      </span>
      <p className={`m-0 mt-2.5 font-serif text-tinta ${large ? "text-[24px]" : "text-[20px]"}`}>{titulo}</p>
      <p className={`m-0 mt-1 max-w-[26em] text-tinta-suave ${large ? "text-[18px]" : "text-[15px]"}`}>{detalle}</p>
      {extras && (
        <div className="mt-2">
          <EnlaceExtras to={extras} />
        </div>
      )}
      {/* Las preguntas cortas del día (primero, cómo estuvo de ánimo). */}
      {preguntas && (
        <Link to="/app/cuenta/preguntas?tema=dia" className="mt-1 inline-flex min-h-11 items-center text-base font-semibold text-verde-profundo underline underline-offset-4 decoration-verde-serenidad/60">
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
