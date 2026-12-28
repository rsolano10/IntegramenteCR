import { Link } from "react-router-dom";
import type { PlanTask } from "../../lib/mockData";
import { partesDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { useParaMi } from "../../lib/useParaMi";
import { contarHechas, estaRegistrada } from "../../lib/estadoActividad";
import { cierreDelDia, mensajeDelDia } from "../../lib/textosDelDia";
import type { SiguienteDia } from "../../lib/siguienteDia";
import { CajaAvance } from "../ui/CajaAvance";
import { CajaDiaLibre } from "./CajaProximaSemana";
import { FilaRegistrada, TarjetaActividad, Visto } from "../actividad/TarjetaActividad";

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

// La próxima, siempre a la vista: lo ya registrado va arriba en una línea
// (con dos o más, juntas en una sola que se abre), después la próxima
// destacada y, abajo, lo que sigue. Con todo registrado, una línea por cada una.
export function LineaDelDia({ tasks, size = "compact", rutaActividad }: { tasks: PlanTask[]; size?: HoySize; rutaActividad: (id: string) => string }) {
  const large = size === "large";
  const paraMi = useParaMi();
  const { registradas, proxima, despues } = partesDelDia(tasks);
  const filas = (suelta: boolean) =>
    registradas.map((t) => (
      <li key={t.id}>
        <FilaRegistrada task={t} large={large} suelta={suelta} to={rutaActividad(t.id)} />
      </li>
    ));

  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] max-[374px]:gap-3 ${large ? "gap-3.5" : "gap-4"}`}>
      {registradas.length > 1 && proxima ? (
        <details className="group/hechas rounded-[18px] border border-borde bg-white overflow-hidden">
          <summary
            className={`list-none [&::-webkit-details-marker]:hidden flex items-center gap-3 px-3.5 py-2 cursor-pointer hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo ${large ? "min-h-15" : "min-h-13"}`}
          >
            <span aria-hidden="true" className={`shrink-0 rounded-full flex items-center justify-center bg-seccion-fria text-semaforo-verde-texto ${large ? "w-8 h-8" : "w-7 h-7"}`}>
              <Visto />
            </span>
            <span className={`min-w-0 flex-1 font-medium leading-snug text-tinta-suave ${large ? "text-[18px]" : "text-[16px]"}`}>{textoRegistradas(registradas, large || paraMi)}</span>
            <span className={`shrink-0 font-semibold text-verde-profundo ${large ? "text-[17px]" : "text-[15px]"}`}>
              <span className="group-open/hechas:hidden">Ver</span>
              <span className="hidden group-open/hechas:inline">Cerrar</span>
            </span>
          </summary>
          <ul className="list-none m-0 p-0 border-t border-borde-suave">{filas(false)}</ul>
        </details>
      ) : (
        registradas.length > 0 && <ul className="list-none m-0 p-0 grid gap-2">{filas(true)}</ul>
      )}
      {proxima && <TarjetaActividad task={proxima} large={large} proxima to={rutaActividad(proxima.id)} />}
      {despues.length > 0 && (
        <section aria-label="Después">
          <p className={`m-0 mb-2 font-semibold text-tinta-suave ${large ? "text-[18px]" : "text-[16px]"}`}>Después</p>
          <ul className="list-none m-0 p-0 grid gap-2">
            {despues.map((t) => (
              <li key={t.id}>
                <TarjetaActividad task={t} large={large} to={rutaActividad(t.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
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
  const { titulo, detalle, icono } = cierreDelDia(pendientes, siguiente, large ? "participante" : "familia");

  return (
    <div className="flex flex-col items-center text-center pt-1" role="status">
      <span aria-hidden="true" className="h-6 w-[2px] rounded-full bg-[repeating-linear-gradient(to_bottom,#ddd7be_0_4px,transparent_4px_8px)]" />
      <span aria-hidden="true" className={`mt-2 rounded-full bg-white border border-borde flex items-center justify-center text-verde-profundo ${large ? "w-14 h-14" : "w-12 h-12"}`}>
        {icono === "luna" ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19.5 14.2A7.5 7.5 0 1 1 9.8 4.5a6 6 0 0 0 9.7 9.7z" />
          </svg>
        ) : icono === "sol" ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 21V4M6 4h11l-2 4 2 4H6" />
          </svg>
        )}
      </span>
      {/* El texto (lo de mañana y las actividades extra) aparece recién
          cuando no queda nada pendiente hoy; antes, solo el ícono. */}
      {pendientes === 0 && (
        <>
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
        </>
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
