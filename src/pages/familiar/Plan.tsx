import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { claveSemanaAbierta, marcarHecho } from "../../lib/avisosCuenta";
import { usePendingReviews, usePlanActual } from "../../lib/usePlan";
import { weekDays } from "../../lib/planWeek";
import type { PlanDay } from "../../lib/mockData";
import { useSemanasAnteriores } from "../../lib/semanasAnteriores";
import { useRecuerdos } from "../../lib/recuerdos";
import { nombrePila } from "../../lib/sesiones";
import { Cargando } from "../../components/ui/Cargando";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";
import { CajaProximaSemana } from "../../components/hoy/CajaProximaSemana";
import { CajaAvance } from "../../components/ui/CajaAvance";
import { TarjetaActividad } from "../../components/actividad/TarjetaActividad";
import { GrupoRepetida } from "../../components/actividad/GrupoRepetida";
import { agruparRepetidas } from "../../lib/agruparRepetidas";
import { estaRegistrada } from "../../lib/estadoActividad";
import { AvisoEvaluarSemana } from "../../components/familiar/AvisoEvaluarSemana";
import { contarHechas } from "../../lib/estadoActividad";
import { rangoSemana, semanaTerminada } from "../../lib/planWeek";

export function Plan() {
  const { days: plan, planMeta, estado, reintentar, paciente: myPatient } = usePlanActual();
  const { data: pendientes } = usePendingReviews(myPatient?.id);

  if (estado === "cargando") return <Cargando />;
  if (estado === "error") return <ErrorDeCarga onReintentar={reintentar} />;

  // Sin semana en curso (la última ya terminó y no hay otra publicada): solo
  // el aviso, sin el detalle de la semana pasada, que queda en «Semanas
  // anteriores» como las demás.
  const sinSemanaActual = semanaTerminada(planMeta?.publish_at);
  const nombre = myPatient?.nombre?.split(" ")[0] ?? null;
  // Evaluación semanal, solo cuando corresponde. Si la semana sigue en curso
  // y está pendiente, es porque se hizo todo.
  const aviso =
    pendientes && pendientes.length > 0 ? (
      <AvisoEvaluarSemana to={`/app/revision?plan=${pendientes[0].id}`} completa={!semanaTerminada(pendientes[0].publishAt)} publishAt={pendientes[0].publishAt} />
    ) : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <h1 className="sr-only">Mi semana</h1>
      {/* Primero siempre la semana actual (o el mensaje de que se está
          preparando); el aviso de evaluar la anterior va después. */}
      {sinSemanaActual ? (
        <div className="grid gap-3">
          <CajaProximaSemana detalle={`El equipo está armando las actividades${nombre ? ` de ${nombre}` : ""}. Te avisamos cuando estén listas.`} />
          {/* Mientras tanto, la semana que terminó sigue a mano. */}
          {planMeta?.id && <EnlaceResumen planId={planMeta.id} texto="Ver el resumen de la semana pasada" />}
        </div>
      ) : !plan || plan.length === 0 ? (
        <p className="m-0 text-base text-tinta-tenue">Todavía no hay un plan asignado.</p>
      ) : (
        // Toda actividad se abre en su pantalla (la misma que desde Hoy);
        // «Volver» regresa a Mi semana.
        <EstaSemana plan={plan} publishAt={planMeta?.publish_at ?? null} planId={planMeta?.id ?? null} />
      )}

      {aviso}

      {myPatient?.id && <EnlaceAlbum patientId={myPatient.id} nombre={myPatient.nombre} />}
      {myPatient?.id && <SemanasAnteriores patientId={myPatient.id} />}


    </div>
  );
}

// La semana como línea de tiempo: encabezado con el avance, y cada día con
// su fecha "de calendario" a la izquierda — hoy resaltado, días pasados más
// tenues — y sus actividades a la derecha.
function EstaSemana({ plan, publishAt, planId }: { plan: PlanDay[]; publishAt: string | null; planId: string | null }) {
  // Abrir Mi semana quita el aviso «Ya está lista la semana nueva».
  useEffect(() => {
    if (planId) marcarHecho(claveSemanaAbierta(planId));
  }, [planId]);
  // El aviso «Para mañana» del teléfono abre la semana en ese día (#dia-…).
  const { hash } = useLocation();
  useEffect(() => {
    if (hash.startsWith("#dia-")) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [hash]);
  const fechas = new Map((publishAt ? weekDays(new Date(publishAt)) : []).map((d) => [d.dia, d.date]));
  const todas = plan.flatMap((d) => d.tasks);
  const hechas = contarHechas(todas);
  // By real date when the plan's start is known (a plan published on a
  // Sunday starts with that Sunday; a mid-week one ends with the coming
  // Sunday) — the stored order only knows weekday names.
  const dias = plan
    .filter((d) => d.tasks.length > 0)
    .sort((a, b) => (fechas.get(a.dia)?.getTime() ?? 0) - (fechas.get(b.dia)?.getTime() ?? 0));
  const rango = publishAt ? rangoSemana(publishAt) : "Tu plan";

  return (
    <section className="min-w-0">
      <div className="mb-6">
        <CajaAvance
          antetitulo="Esta semana"
          hechas={hechas}
          total={todas.length}
          titulo={rango}
          detalle={`${todas.length} ${todas.length === 1 ? "actividad" : "actividades"} · ${dias.length} ${dias.length === 1 ? "día" : "días"}`}
        >
          {/* El resumen de la semana, siempre a mano, discreto dentro de la caja. */}
          {planId && (
            <Link
              to={`/app/resumen?plan=${planId}`}
              className="mt-1 -ml-1 inline-flex items-center gap-1.5 min-h-11 px-1 rounded-lg text-base font-semibold text-white underline decoration-white/45 underline-offset-4 hover:decoration-white focus-visible:outline-2 focus-visible:outline-white"
            >
              Ver el resumen <span aria-hidden="true">→</span>
            </Link>
          )}
        </CajaAvance>
      </div>

      {/* Celular: los días de la semana en una tira, para saltar a uno. */}
      {dias.length > 2 && (
        <nav aria-label="Días de la semana" className="sm:hidden -mx-5 px-5 mb-5 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {dias.map((day) => {
            const fecha = fechas.get(day.dia);
            const listo = day.tasks.every(estaRegistrada);
            return (
              <button
                key={day.dia}
                type="button"
                onClick={() => document.getElementById(`dia-${day.dia}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className={`relative shrink-0 w-[52px] rounded-2xl py-2 text-center border cursor-pointer ${
                  day.isToday ? "bg-verde-profundo border-verde-profundo text-white" : "bg-white border-borde text-tinta"
                }`}
              >
                {/* Lo que lee el lector de pantalla: el día completo (la abreviatura es solo visual). */}
                <span className="sr-only">{`${day.dia}${fecha ? ` ${fecha.getDate()}` : ""}${day.isToday ? ", hoy" : ""}${listo ? ", todo registrado" : ""}`}</span>
                <span aria-hidden="true" className={`block text-[14px] font-semibold uppercase tracking-wide ${day.isToday ? "text-[#e6f0f0]" : "text-tinta-suave"}`}>{day.dia.slice(0, 3)}</span>
                <span aria-hidden="true" className="block font-serif text-[21px] leading-tight">{fecha ? fecha.getDate() : "·"}</span>
                <span aria-hidden="true" className={`mx-auto mt-1 block w-1.5 h-1.5 rounded-full ${listo ? (day.isToday ? "bg-mostaza-vital" : "bg-semaforo-verde-claro") : "bg-transparent"}`} />
              </button>
            );
          })}
        </nav>
      )}

      <ol className="list-none m-0 p-0 grid gap-6">
        {dias.map((day, i) => {
          const fecha = fechas.get(day.dia);
          return (
            <li key={day.dia} id={`dia-${day.dia}`} className="scroll-mt-24 grid gap-2.5 sm:grid-cols-[64px_1fr] sm:gap-4">
              {/* Celular: el día como encabezado, así las tarjetas usan todo el ancho. */}
              <p className={`sm:hidden m-0 flex items-center gap-2 text-base font-semibold ${day.isToday ? "text-verde-profundo" : "text-tinta-suave"}`}>
                <span className="first-letter:uppercase">
                  {day.dia}
                  {fecha ? ` ${fecha.getDate()}` : ""}
                </span>
                {day.isToday && <span className="rounded-full bg-verde-profundo px-2.5 py-0.5 text-[14px] font-bold uppercase tracking-wider text-white">Hoy</span>}
              </p>
              <div className="hidden sm:flex flex-col items-center">
                <div
                  className={`w-[52px] sm:w-[60px] rounded-2xl text-center py-2 ${
                    day.isToday ? "bg-verde-profundo text-white shadow-elevada" : "bg-white border border-borde text-tinta"
                  }`}
                >
                  <span className={`block text-[14px] font-semibold uppercase tracking-wide ${day.isToday ? "text-[#e6f0f0]" : "text-tinta-suave"}`}>
                    {day.dia.slice(0, 3)}
                  </span>
                  <span className="block font-serif text-[22px] leading-tight">{fecha ? fecha.getDate() : "·"}</span>
                </div>
                {day.isToday && <span className="mt-1.5 text-[14px] font-bold uppercase tracking-wider text-verde-profundo">Hoy</span>}
                {i < dias.length - 1 && <span aria-hidden="true" className="flex-1 w-px bg-borde mt-2" />}
              </div>
              <div className="grid gap-2.5 min-w-0">
                {agruparRepetidas(day.tasks).map((g) =>
                  g.length > 1 ? (
                    <GrupoRepetida key={g[0]!.id} tasks={g} ruta={(id) => `/app/plan/actividad/${id}`} />
                  ) : (
                    <TarjetaActividad key={g[0]!.id} task={g[0]!} to={`/app/plan/actividad/${g[0]!.id}`} />
                  ),
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function EnlaceResumen({ planId, texto, className = "" }: { planId: string; texto: string; className?: string }) {
  return (
    <Link
      to={`/app/resumen?plan=${planId}`}
      className={`flex items-center justify-between gap-2 min-h-12 rounded-2xl border-[1.5px] border-borde bg-white px-4 text-base font-semibold text-verde-profundo no-underline hover:border-verde-serenidad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${className}`}
    >
      {texto} <span aria-hidden="true">→</span>
    </Link>
  );
}

// El álbum: lo que contó en las actividades. Solo si ya hay algo guardado.
function EnlaceAlbum({ patientId, nombre }: { patientId: string; nombre: string }) {
  const { data } = useRecuerdos(patientId);
  if (!data?.length) return null;
  const n = data.length;
  const quien = nombrePila(nombre);
  return (
    <Link
      to="/app/album"
      className="flex items-center gap-4 rounded-[22px] border border-borde bg-white px-5 py-4 no-underline text-tinta hover:border-verde-serenidad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
    >
      <span aria-hidden="true" className="shrink-0 w-14 h-14 rounded-2xl bg-campo flex items-center justify-center text-verde-profundo">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="16" height="18" rx="2.5" />
          <path d="M8 3v18M11.5 8.5h5M11.5 12h5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-[21px] leading-tight">{quien ? `El álbum de ${quien}` : "El álbum"}</span>
        <span className="block mt-0.5 text-base text-tinta-suave">{n === 1 ? "1 recuerdo guardado" : `${n} recuerdos guardados`}</span>
      </span>
      <span aria-hidden="true" className="text-verde-profundo text-xl">→</span>
    </Link>
  );
}

// Las semanas anteriores no se despliegan acá: al final, una tarjeta invita
// a recorrerlas (/app/historial), solo si hay alguna. Cálida (crema y
// mostaza, para no competir con la caja verde de esta semana), con un
// pequeño montón de semanas dibujadas.
function SemanasAnteriores({ patientId }: { patientId: string }) {
  const { data } = useSemanasAnteriores(patientId, 1);
  if (!data || data.totalAnteriores === 0) return null;
  const n = data.totalAnteriores;
  return (
    <Link
      to="/app/historial"
      className="group relative overflow-hidden flex items-center gap-4.5 rounded-[26px] border border-riesgo-borde px-5 py-5 sm:px-6 no-underline text-tinta hover:border-mostaza-vital focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
      style={{ backgroundImage: "linear-gradient(140deg, #fbf7ea 0%, #f6efd6 60%, #ebe6ce 100%)" }}
    >
      <span aria-hidden="true" className="absolute -right-8 -top-10 w-32 h-32 rounded-[22%_50%_50%_50%] bg-mostaza-vital/20" />
      <span aria-hidden="true" className="absolute right-16 -bottom-12 w-24 h-24 rounded-full bg-verde-serenidad/10" />
      <PilaSemanas />
      <span className="relative min-w-0 flex-1">
        <span className="block mb-1 text-[14px] tracking-[0.14em] uppercase font-semibold text-aviso-texto">Semanas anteriores</span>
        <span className="block font-serif text-[22px] leading-tight">Todo lo hecho, semana a semana</span>
        <span className="block mt-1 text-base text-tinta-suave">
          {n === 1 ? "1 semana guardada" : `${n} semanas guardadas`}, con sus actividades y su resumen.
        </span>
        <span className="mt-2.5 inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-verde-profundo text-white text-base font-semibold group-hover:bg-tinta">
          Ver semanas <span aria-hidden="true">→</span>
        </span>
      </span>
    </Link>
  );
}

// Tres semanas apiladas, como hojas de un calendario.
function PilaSemanas() {
  return (
    <span aria-hidden="true" className="relative shrink-0 w-[84px] h-[88px]">
      <svg viewBox="0 0 84 88" width="84" height="88" fill="none">
        <g transform="rotate(-10 30 50)">
          <rect x="6" y="20" width="50" height="56" rx="10" fill="#fff" stroke="#ead9af" strokeWidth="1.5" />
          <path d="M6 30a10 10 0 0 1 10-10h30a10 10 0 0 1 10 10v2H6z" fill="#dfeceb" />
        </g>
        <g transform="rotate(5 50 50)">
          <rect x="22" y="14" width="50" height="56" rx="10" fill="#fff" stroke="#ead9af" strokeWidth="1.5" />
          <path d="M22 24a10 10 0 0 1 10-10h30a10 10 0 0 1 10 10v2H22z" fill="#ebe6ce" />
        </g>
        <rect x="16" y="26" width="52" height="58" rx="11" fill="#fff" stroke="#e0b45f" strokeWidth="1.5" />
        <path d="M16 37a11 11 0 0 1 11-11h30a11 11 0 0 1 11 11v3H16z" fill="#f4d096" />
        <rect x="27" y="20" width="4" height="10" rx="2" fill="#3f6a70" />
        <rect x="53" y="20" width="4" height="10" rx="2" fill="#3f6a70" />
        {[0, 1, 2].map((c) => (
          <rect key={`a${c}`} x={24 + c * 13} y="48" width="9" height="8" rx="2.5" fill="#dfeceb" />
        ))}
        {[0, 1].map((c) => (
          <rect key={`b${c}`} x={24 + c * 13} y="62" width="9" height="8" rx="2.5" fill="#dfeceb" />
        ))}
        <circle cx="54.5" cy="66" r="5.5" fill="#3f6a70" />
        <path d="m52 66 1.8 1.8 3.2-3.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
