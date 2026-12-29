import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { claveSemanaAbierta, marcarHecho } from "../../lib/avisosCuenta";
import { usePendingReviews, usePlanActual } from "../../lib/usePlan";
import type { PlanDay } from "../../lib/mockData";
import { paradasDeLaSemana } from "../../lib/diasSemana";
import { useParaMi } from "../../lib/useParaMi";
import { useRecuerdos } from "../../lib/recuerdos";
import { nombrePila } from "../../lib/sesiones";
import { Cargando } from "../../components/ui/Cargando";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";
import { SemanaActividades } from "../../components/semana/SemanaActividades";
import { CajaProximaSemana } from "../../components/hoy/CajaProximaSemana";
import { AvisoEvaluarSemana } from "../../components/familiar/AvisoEvaluarSemana";
import { hoyEnCostaRica, semanaTerminada } from "../../lib/planWeek";

export function Plan() {
  const { days: plan, planMeta, estado, reintentar, paciente: myPatient } = usePlanActual();
  const { data: pendientes } = usePendingReviews(myPatient?.id);

  if (estado === "cargando") return <Cargando />;
  if (estado === "error") return <ErrorDeCarga onReintentar={reintentar} />;

  // Sin semana en curso (la última ya terminó y no hay otra publicada): solo
  // el aviso, sin el detalle de la semana pasada, que queda en «Resumen por
  // semana» como las demás.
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
        <CajaProximaSemana detalle={`El equipo está armando las actividades${nombre ? ` de ${nombre}` : ""}. Te avisamos cuando estén listas.`} />
      ) : !plan || plan.length === 0 ? (
        <p className="m-0 text-base text-tinta-tenue">Todavía no hay un plan asignado.</p>
      ) : (
        // Toda actividad se abre en su pantalla (la misma que desde Hoy);
        // «Volver» regresa a Mi semana.
        <EstaSemana plan={plan} publishAt={planMeta?.publish_at ?? null} planId={planMeta?.id ?? null} />
      )}

      {aviso}

      {myPatient?.id && <EnlaceAlbum patientId={myPatient.id} nombre={myPatient.nombre} />}
      {planMeta && <ResumenPorSemana hayActual={!sinSemanaActual} />}
    </div>
  );
}

// La semana, día por día (SemanaActividades). El día que se mira va en la
// dirección (#dia-Martes): así «Volver» desde una actividad regresa a ese día
// y el aviso «Para mañana» del teléfono abre el suyo. Sin él, hoy.
function EstaSemana({ plan, publishAt, planId }: { plan: PlanDay[]; publishAt: string | null; planId: string | null }) {
  // Abrir Mi semana quita el aviso «Ya está lista la semana nueva».
  useEffect(() => {
    if (planId) marcarHecho(claveSemanaAbierta(planId));
  }, [planId]);
  const deVos = useParaMi();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const paradas = paradasDeLaSemana(plan, publishAt, hoyEnCostaRica());
  const pedido = hash.startsWith("#dia-") ? decodeURIComponent(hash.slice(5)) : null;
  const hoy = Math.max(0, paradas.findIndex((p) => p.tiempo === "hoy"));
  const i = paradas.findIndex((p) => p.dia === pedido);
  if (paradas.length === 0) return <p className="m-0 text-base text-tinta-tenue">Todavía no hay un plan asignado.</p>;

  return (
    <SemanaActividades
      paradas={paradas}
      elegido={i >= 0 ? i : hoy}
      onElegir={(k) => navigate({ hash: paradas[k]!.tiempo === "hoy" ? "" : `dia-${paradas[k]!.dia}` }, { replace: true, preventScrollReset: true })}
      rutaActividad={(id) => `/app/plan/actividad/${id}`}
      deVos={deVos}
    />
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

// El resumen de esta semana y de las anteriores (/app/historial), en una
// fila como la del álbum.
function ResumenPorSemana({ hayActual }: { hayActual: boolean }) {
  return (
    <Link
      to="/app/historial"
      className="flex items-center gap-4 rounded-[22px] border border-borde bg-white px-5 py-4 no-underline text-tinta hover:border-verde-serenidad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
    >
      <span aria-hidden="true" className="shrink-0 w-14 h-14 rounded-2xl bg-campo flex items-center justify-center text-verde-profundo">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="5" width="16" height="16" rx="2.5" />
          <path d="M4 10h16M8.5 3v4M15.5 3v4M9 15.5l2.2 2.2 4-4.2" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-serif text-[21px] leading-tight">Resumen por semana</span>
        <span className="block mt-0.5 text-base text-tinta-suave">{hayActual ? "Esta y las anteriores" : "Las semanas anteriores"}</span>
      </span>
      <span aria-hidden="true" className="text-verde-profundo text-xl">→</span>
    </Link>
  );
}
