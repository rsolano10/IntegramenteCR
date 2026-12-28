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
import { LineaDelDia } from "../../components/hoy/HoyDelDia";
import { cuentaDelDia, partesDeLaSemana } from "../../lib/hoyDelDia";
import { AvisoEvaluarSemana } from "../../components/familiar/AvisoEvaluarSemana";
import { contarHechas, estaHecha } from "../../lib/estadoActividad";
import { hoyEnCostaRica, rangoSemana, semanaTerminada } from "../../lib/planWeek";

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
  // Solo la semana en curso, cuando ya se hizo todo («¡Semana completa!»). El
  // pedido de evaluar una semana anterior está solo en la campana.
  const completa = pendientes?.find((p) => !semanaTerminada(p.publishAt));
  const aviso = completa ? <AvisoEvaluarSemana to={`/app/revision?plan=${completa.id}`} publishAt={completa.publishAt} /> : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <h1 className="sr-only">Mi semana</h1>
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

// La semana: el avance, hoy abierto (igual que en la pantalla Hoy) y los
// demás días en una fila cada uno, los que ya pasaron arriba.
function EstaSemana({ plan, publishAt, planId }: { plan: PlanDay[]; publishAt: string | null; planId: string | null }) {
  // Abrir Mi semana quita el aviso «Ya está lista la semana nueva».
  useEffect(() => {
    if (planId) marcarHecho(claveSemanaAbierta(planId));
  }, [planId]);
  // El aviso «Para mañana» del teléfono abre la semana en ese día (#dia-…).
  const { hash } = useLocation();
  const abierto = hash.startsWith("#dia-") ? decodeURIComponent(hash.slice(5)) : null;
  useEffect(() => {
    if (abierto) document.getElementById(`dia-${abierto}`)?.scrollIntoView({ block: "start" });
  }, [abierto]);
  const fechas = new Map((publishAt ? weekDays(new Date(publishAt)) : []).map((d) => [d.dia, d.date]));
  const todas = plan.flatMap((d) => d.tasks);
  const hechas = contarHechas(todas);
  // By real date when the plan's start is known (a plan published on a
  // Sunday starts with that Sunday; a mid-week one ends with the coming
  // Sunday) — the stored order only knows weekday names.
  const dias = plan
    .filter((d) => d.tasks.length > 0)
    .sort((a, b) => (fechas.get(a.dia)?.getTime() ?? 0) - (fechas.get(b.dia)?.getTime() ?? 0));
  const { pasados, hoy: deHoy, siguen } = partesDeLaSemana(dias, fechas, hoyEnCostaRica());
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

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        {pasados.length > 0 && <Dias titulo="Lo que ya pasó" dias={pasados} fechas={fechas} paso abierto={abierto} />}
        {deHoy && (
          <section id={`dia-${deHoy.dia}`} className="scroll-mt-24">
            <h2 className="m-0 mb-3 flex items-center gap-2 text-[18px] font-bold text-verde-profundo">
              {diaConNumero(deHoy.dia, fechas)}
              <span className="rounded-full bg-verde-profundo px-3 py-0.5 text-[15px] text-white">Hoy</span>
            </h2>
            <LineaDelDia tasks={deHoy.tasks} rutaActividad={rutaActividad} />
          </section>
        )}
        {siguen.length > 0 && <Dias titulo={deHoy || pasados.length > 0 ? "Los días que siguen" : "Los días de la semana"} dias={siguen} fechas={fechas} abierto={abierto} />}
      </div>
    </section>
  );
}

const rutaActividad = (id: string) => `/app/plan/actividad/${id}`;
const diaConNumero = (dia: string, fechas: Map<string, Date>) => {
  const n = fechas.get(dia)?.getDate();
  return n ? `${dia} ${n}` : dia;
};

// Los demás días, una fila cada uno con su cuenta; se abren con un toque.
function Dias({ titulo, dias, fechas, paso = false, abierto }: { titulo: string; dias: PlanDay[]; fechas: Map<string, Date>; paso?: boolean; abierto: string | null }) {
  return (
    <section aria-label={titulo}>
      <h2 className="m-0 mb-2.5 text-[16px] font-semibold text-tinta-suave">{titulo}</h2>
      <ul className="list-none m-0 p-0 rounded-[22px] border border-borde bg-white overflow-hidden divide-y divide-borde-suave">
        {dias.map((d) => (
          <li key={d.dia} id={`dia-${d.dia}`} className="scroll-mt-24">
            <details className="group/dia" open={abierto === d.dia || undefined}>
              <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center gap-2.5 min-h-14.5 px-4 py-2 cursor-pointer hover:bg-campo focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo">
                <span className="flex-1 text-[17px] font-semibold text-tinta">{diaConNumero(d.dia, fechas)}</span>
                <span className={`text-[16px] ${paso && d.tasks.every(estaHecha) ? "font-semibold text-semaforo-verde-texto" : "text-tinta-suave"}`}>{cuentaDelDia(d.tasks, paso)}</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 text-tinta-suave transition-transform motion-reduce:transition-none group-open/dia:rotate-180">
                  <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <div className="pb-2.5">
                {agruparRepetidas(d.tasks).map((g) =>
                  g.length > 1 ? (
                    <div key={g[0]!.id} className="px-3 py-1.5">
                      <GrupoRepetida tasks={g} ruta={rutaActividad} />
                    </div>
                  ) : (
                    <TarjetaActividad key={g[0]!.id} task={g[0]!} suelta={false} to={rutaActividad(g[0]!.id)} />
                  ),
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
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
