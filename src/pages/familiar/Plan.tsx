import { Link } from "react-router-dom";
import { usePendingReviews, usePlanActual } from "../../lib/usePlan";
import { weekDays } from "../../lib/planWeek";
import type { PlanDay } from "../../lib/mockData";
import { useSemanasAnteriores } from "../../lib/semanasAnteriores";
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

      {myPatient?.id && <SemanasAnteriores patientId={myPatient.id} />}


    </div>
  );
}

// La semana como línea de tiempo: encabezado con el avance, y cada día con
// su fecha "de calendario" a la izquierda — hoy resaltado, días pasados más
// tenues — y sus actividades a la derecha.
function EstaSemana({ plan, publishAt, planId }: { plan: PlanDay[]; publishAt: string | null; planId: string | null }) {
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
  const hoyIdx = dias.findIndex((d) => d.isToday);

  return (
    <section className="min-w-0">
      <div className="mb-6">
        <CajaAvance
          antetitulo="Esta semana"
          hechas={hechas}
          total={todas.length}
          titulo={rango}
          detalle={`${todas.length} ${todas.length === 1 ? "actividad" : "actividades"} · ${dias.length} ${dias.length === 1 ? "día" : "días"}`}
        />
        {/* El resumen de la semana, siempre a mano (no solo tras evaluarla). */}
        {planId && <EnlaceResumen planId={planId} texto="Ver el resumen de la semana" className="mt-3" />}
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
          const pasado = hoyIdx >= 0 && i < hoyIdx;
          return (
            <li key={day.dia} id={`dia-${day.dia}`} className={`scroll-mt-24 grid gap-2.5 sm:grid-cols-[64px_1fr] sm:gap-4 ${pasado ? "opacity-75" : ""}`}>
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

// Las semanas anteriores no se despliegan acá: al final, un enlace lleva
// al historial completo (/app/historial), solo si hay alguna.
function SemanasAnteriores({ patientId }: { patientId: string }) {
  const { data } = useSemanasAnteriores(patientId, 1);
  if (!data || data.totalAnteriores === 0) return null;
  // A todo el ancho, igual que «Ver el resumen de la semana».
  return (
    <Link
      to="/app/historial"
      className="flex items-center justify-between gap-2 min-h-12 rounded-2xl border-[1.5px] border-borde bg-white px-4 text-base font-semibold text-verde-profundo no-underline hover:border-verde-serenidad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
    >
      Ver semanas anteriores <span aria-hidden="true">→</span>
    </Link>
  );
}
