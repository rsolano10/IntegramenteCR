import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { claveSemanaAbierta, marcarHecho } from "../../lib/avisosCuenta";
import { usePendingReviews, usePlanActual } from "../../lib/usePlan";
import type { PlanDay } from "../../lib/mockData";
import { useSemanasAnteriores } from "../../lib/semanasAnteriores";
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
      {myPatient?.id && <SemanasAnteriores patientId={myPatient.id} />}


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
      resumen={planId ? `/app/resumen?plan=${planId}` : null}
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
        <span className="block mb-1 text-base font-semibold text-aviso-texto">Semanas anteriores</span>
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
