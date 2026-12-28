import { useHistorialJuegos } from "../../../lib/useHistorialJuegos";
import { useCatalogo } from "../../../lib/plantillas";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { loQueSigue } from "../../../lib/loQueSigue";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { useSession } from "../../../lib/useSession";
import { addDays, formatHora, weekDays } from "../../../lib/planWeek";
import { Button } from "../../ui/Button";
import { SemanaDetalle } from "./SemanaTab";
import { nivelLabel } from "../../../lib/actividades/contrato";
import { estadoMeta, moodMeta, weekStats, type PlanSummary, type TaskRow } from "../../../lib/seguimiento";

interface Panorama {
  resumen: string;
  tendencias: { tipo: "positivo" | "atencion"; texto: string }[];
  voz_familia: { semana: string; texto: string }[];
  sugerencias: string[];
  datos_faltantes: string[];
}
interface ResumenRow {
  contenido: Panorama;
  semanas_incluidas: number;
  fuente: "llm" | "fallback";
  generado_at: string;
}
interface Nota {
  id: string;
  texto: string;
  autor_id: string | null;
  created_at: string;
  plan_id: string | null;
}

type Fase = "proxima" | "en_curso" | "completada";

function faseDe(plan: PlanSummary, tasks: TaskRow[], now: number): Fase {
  const start = new Date(plan.publish_at);
  if (start.getTime() > now) return "proxima";
  const days = weekDays(start);
  const end = addDays(days[days.length - 1].date, 1).getTime();
  const s = weekStats(tasks);
  if (now < end && !(s.total > 0 && s.abiertas === 0)) return "en_curso";
  return "completada";
}

function rango(plan: PlanSummary) {
  const days = weekDays(new Date(plan.publish_at));
  const f = (d: Date) => d.toLocaleDateString("es-CR", { day: "numeric", month: "short" });
  return `${f(days[0].date)} – ${f(days[days.length - 1].date)}`;
}

// «20 al 26 de diciembre», para las frases.
function rangoLargo(plan: PlanSummary) {
  const days = weekDays(new Date(plan.publish_at));
  const a = days[0].date;
  const b = days[days.length - 1].date;
  const mes = (d: Date) => d.toLocaleDateString("es-CR", { month: "long" });
  return mes(a) === mes(b) ? `${a.getDate()} al ${b.getDate()} de ${mes(b)}` : `${a.getDate()} de ${mes(a)} al ${b.getDate()} de ${mes(b)}`;
}

const porcentaje = (s: ReturnType<typeof weekStats>) => (s.total ? Math.round(((s.realizado + s.parcial) / s.total) * 100) : 0);

function haceCuanto(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `el ${new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short" })}`;
}

// Seguimiento: todo lo que la profesional necesita para entrar en contexto
// antes de asignar — el panorama con IA arriba, las dos semanas que
// importan ahora (la última terminada y la que está en curso), la
// evolución semana a semana, el historial completo y sus propias notas.
export function SeguimientoTab({
  patientId,
  patientNombre,
  plans,
  loadingPlans,
  onPlanNext,
}: {
  patientId: string;
  patientNombre: string;
  plans: PlanSummary[];
  loadingPlans: boolean;
  onPlanNext: () => void;
}) {
  const planIds = plans.map((p) => p.id);
  const { sugerencias } = useHistorialJuegos(patientId);
  const { data: catalogo } = useCatalogo();
  const { data: tasks, isLoading: loadingTasks } = useQuery({
    queryKey: ["seguimiento-tasks", patientId, planIds.join(",")],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_tasks")
        .select("id, plan_id, dia, hora, titulo, estado, comentario, dificultad_percibida, ayuda_recibida, esfuerzo_percibido, sort_order, media_resources(modulo)")
        .in("plan_id", planIds)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((t) => {
        const mr = (Array.isArray(t.media_resources) ? t.media_resources[0] : t.media_resources) as { modulo?: string } | null;
        return { ...t, modulo: mr?.modulo ?? null } as TaskRow;
      });
    },
    enabled: planIds.length > 0,
  });

  const now = Date.now();
  const semanas = useMemo(
    () =>
      plans
        .map((p) => {
          const ts = (tasks ?? []).filter((t) => t.plan_id === p.id);
          return { plan: p, tasks: ts, fase: faseDe(p, ts, now), stats: weekStats(ts) };
        })
        .sort((a, b) => new Date(b.plan.publish_at).getTime() - new Date(a.plan.publish_at).getTime()),
    [plans, tasks, now],
  );
  const enCurso = semanas.find((s) => s.fase === "en_curso");
  const proximas = [...semanas].reverse().filter((s) => s.fase === "proxima");
  const proxima = proximas[0];
  const ultimaCompleta = semanas.find((s) => s.fase === "completada");
  const completadas = semanas.filter((s) => s.fase !== "proxima");

  if (loadingPlans || (planIds.length > 0 && loadingTasks)) {
    return <div className="bg-white border border-borde rounded-3xl p-8 text-center text-tinta-tenue">Cargando…</div>;
  }
  if (plans.length === 0) {
    return (
      <div className="bg-white border border-borde rounded-3xl p-8 text-center">
        <p className="m-0 mb-4 text-[15px] text-tinta-suave">Todavía no hay semanas publicadas para este paciente.</p>
        <Button variant="ink" dense onClick={onPlanNext}>
          Armar la primera semana
        </Button>
      </div>
    );
  }

  const sigue = loQueSigue({
    ultima: ultimaCompleta ? { rango: rangoLargo(ultimaCompleta.plan), revisada: !!ultimaCompleta.plan.reviewed_at } : null,
    enCursoHasta: enCurso ? weekDays(new Date(enCurso.plan.publish_at)).at(-1)!.date.toLocaleDateString("es-CR", { day: "numeric", month: "long" }) : null,
    proximaPublicada: !!proxima,
  });
  const anteriores = semanas.filter((s) => s.fase === "completada" && s !== ultimaCompleta);
  const sinRevisar = anteriores.filter((s) => !s.plan.reviewed_at).length;
  const pcts = completadas.filter((s) => s.fase === "completada").slice(0, 4).map((s) => porcentaje(s.stats));
  const [min, max] = [Math.min(...pcts), Math.max(...pcts)];

  // En el celular, una sola columna en este orden: revisar, el caso, más, notas.
  return (
    <div className="grid gap-5 min-w-0">
      <section
        aria-label="Lo que sigue"
        className={`rounded-fila border px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 ${
          sigue.urgente ? "bg-alerta border-alerta-borde" : sigue.paso === "nada" ? "bg-verde-tenue border-borde" : "bg-aviso border-riesgo-borde"
        }`}
      >
        <div className="min-w-0">
          <p className={`m-0 text-base font-bold ${sigue.urgente ? "text-alerta-texto" : "text-tinta"}`}>{sigue.titulo}</p>
          <p className="m-0 text-base text-tinta-suave">{sigue.detalle}</p>
        </div>
        {sigue.paso === "armar" && (
          <Button dense onClick={onPlanNext}>
            Armar la semana
          </Button>
        )}
      </section>

      <div className="grid gap-5 items-start xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="contents xl:grid xl:gap-5 xl:min-w-0">
          <SemanaPorRevisar semana={ultimaCompleta} patientId={patientId} patientNombre={patientNombre} />
          <section aria-labelledby="ver-mas" className="order-3 xl:order-none min-w-0 rounded-caja border border-borde bg-white px-5 pt-5 pb-1 sm:px-7">
            <h2 id="ver-mas" className="m-0 mb-3 font-serif font-normal text-seccion text-tinta">
              Para ver más
            </h2>
            {enCurso && (
              <Pliegue
                titulo="Semana en curso"
                resumen={`${rangoLargo(enCurso.plan)}: ${enCurso.stats.total - enCurso.stats.abiertas} de ${enCurso.stats.total} registradas`}
                abiertoAlInicio={!ultimaCompleta}
              >
                <div className="grid gap-4">
                  <BarraEstados stats={enCurso.stats} />
                  <LoQueViene tareas={enCurso.tasks} />
                  <SemanaDetalle plan={enCurso.plan} tasks={enCurso.tasks} patientId={patientId} patientNombre={patientNombre} enCurso />
                </div>
              </Pliegue>
            )}
            {proximas.map((s) => (
              <Pliegue key={s.plan.id} titulo="Próxima semana" resumen={`${rangoLargo(s.plan)}: publicada, con ${s.stats.total} ${s.stats.total === 1 ? "actividad" : "actividades"}`}>
                <ListaTareas tareas={s.tasks} />
              </Pliegue>
            ))}
            {completadas.length >= 2 && (
              <Pliegue
                titulo="Cómo viene en el tiempo"
                resumen={pcts.length < 2 ? "Actividades por semana" : min === max ? `${min} % de actividades hechas en las últimas ${pcts.length} semanas` : `Entre ${min} y ${max} % de actividades hechas en las últimas ${pcts.length} semanas`}
              >
                <Evolucion semanas={[...completadas].reverse()} />
              </Pliegue>
            )}
            {anteriores.length > 0 && (
              <Pliegue
                titulo="Semanas anteriores"
                resumen={`${anteriores.length} ${anteriores.length === 1 ? "semana" : "semanas"}, ${sinRevisar ? `${sinRevisar} sin revisar` : "con todo su detalle"}`}
              >
                <Historial semanas={anteriores} patientId={patientId} patientNombre={patientNombre} />
              </Pliegue>
            )}
          </section>
        </div>

        <div className="contents xl:grid xl:gap-5 xl:min-w-0">
          <PanoramaIA
            patientId={patientId}
            juegos={sugerencias.map((s) => `${catalogo?.find((r) => r.id === s.resourceId)?.titulo ?? "Un juego"}: ${s.direccion === "subir" ? "subir" : "bajar"} a nivel ${nivelLabel[s.nivel].toLowerCase()}`)}
            onPlanificar={onPlanNext}
          />
          <NotasClinicas patientId={patientId} planActualId={(enCurso ?? ultimaCompleta)?.plan.id ?? null} semanas={semanas.map((s) => s.plan)} />
        </div>
      </div>
    </div>
  );
}

// La semana que terminó: lo primero que hay que mirar.
function SemanaPorRevisar({ semana, patientId, patientNombre }: { semana?: SemanaInfo; patientId: string; patientNombre: string }) {
  if (!semana)
    return (
      <section className="order-1 xl:order-none rounded-caja border border-borde bg-white p-5 sm:p-7">
        <h2 className="m-0 font-serif font-normal text-seccion text-tinta">Todavía no terminó ninguna semana</h2>
        <p className="m-0 mt-1 text-base text-tinta-suave">Cuando termine la primera, acá vas a ver cómo salió y a responderle a la familia.</p>
      </section>
    );
  const s = semana.stats;
  const hechas = s.realizado + s.parcial;
  const partes = [
    s.realizado && `${s.realizado} ${s.realizado === 1 ? "hecha" : "hechas"}`,
    s.parcial && `${s.parcial} en parte`,
    s.no && `${s.no} que no se ${s.no === 1 ? "hizo" : "hicieron"}`,
    s.abiertas && `${s.abiertas} sin registrar`,
  ].filter(Boolean);
  return (
    <section aria-labelledby="semana-por-revisar" className="order-1 xl:order-none min-w-0 rounded-caja border border-borde bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="m-0 text-base font-semibold text-tinta-suave">Semana del {rangoLargo(semana.plan)}</p>
          <h2 id="semana-por-revisar" className="m-0 font-serif font-normal text-seccion text-tinta">
            {hechas > 0 ? `Hizo ${hechas} de ${s.total} actividades` : s.total === s.abiertas ? "No quedaron registros" : "No se hicieron las actividades"}
          </h2>
        </div>
        <span className={`text-nota font-semibold rounded-full px-3 py-1 ${semana.plan.reviewed_at ? "bg-[#e3efe6] text-[#22663f]" : "bg-aviso text-aviso-texto"}`}>
          {semana.plan.reviewed_at ? "Revisada" : "Falta tu revisión"}
        </span>
      </div>
      <div className="mt-4 mb-2">
        <BarraEstados stats={s} />
      </div>
      <p className="m-0 mb-5 text-base text-tinta-suave">{partes.join(", ")}.</p>
      <SemanaDetalle plan={semana.plan} tasks={semana.tasks} patientId={patientId} patientNombre={patientNombre} />
    </section>
  );
}

function Pliegue({ titulo, resumen, abiertoAlInicio = false, children }: { titulo: string; resumen: string; abiertoAlInicio?: boolean; children: ReactNode }) {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const id = useId();
  return (
    <div className="border-t border-borde-suave">
      <h3 className="m-0">
        <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)} className="w-full min-h-16 py-3 border-0 bg-transparent font-sans text-left flex items-center gap-3 cursor-pointer">
          <span className="flex-1 min-w-0">
            <span className="block text-lectura font-bold text-tinta">{titulo}</span>
            <span className="block text-base font-normal text-tinta-suave">{resumen}</span>
          </span>
          <Flecha abierta={abierto} />
        </button>
      </h3>
      {abierto && (
        <div id={id} className="pb-6">
          {children}
        </div>
      )}
    </div>
  );
}

function Flecha({ abierta }: { abierta: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`w-5 h-5 shrink-0 text-tinta-suave motion-safe:transition-transform ${abierta ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9l7 7 7-7" />
    </svg>
  );
}

function ListaTareas({ tareas }: { tareas: TaskRow[] }) {
  return (
    <ul className="m-0 p-0 list-none">
      {tareas.map((t) => (
        <li key={t.id} className="flex flex-wrap gap-x-3 border-t border-borde-suave py-2 text-base text-tinta">
          <span className="w-[150px] shrink-0 text-tinta-suave">
            {t.dia}
            {t.hora ? ` ${formatHora(t.hora)}` : ""}
          </span>
          <span className="flex-1 min-w-[180px]">{t.titulo}</span>
        </li>
      ))}
    </ul>
  );
}

function LoQueViene({ tareas }: { tareas: TaskRow[] }) {
  const siguientes = tareas.filter((t) => t.estado === "pendiente" || t.estado === "futuro").slice(0, 3);
  if (!siguientes.length) return null;
  return (
    <div>
      <p className="m-0 mb-1 text-base font-bold text-tinta">Lo que viene</p>
      <ListaTareas tareas={siguientes} />
    </div>
  );
}

// ─── Panorama con IA ────────────────────────────────────────────────────
function PanoramaIA({ patientId, juegos, onPlanificar }: { patientId: string; juegos: string[]; onPlanificar: () => void }) {
  const [completo, setCompleto] = useState(false);
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  // Lo guardado se muestra al instante; en paralelo se le pide a la
  // función que lo actualice si los datos cambiaron (no llama al modelo si
  // nada cambió).
  const { data: guardado, isPending } = useQuery({
    queryKey: ["panorama", patientId],
    queryFn: async () => {
      const { data } = await supabase
        .from("resumenes_seguimiento")
        .select("contenido, semanas_incluidas, fuente, generado_at")
        .eq("patient_id", patientId)
        .maybeSingle();
      return (data ?? null) as ResumenRow | null;
    },
  });

  async function actualizar(forzar: boolean) {
    setError(false);
    setRefreshing(true);
    const { data, error: fnError } = await supabase.functions.invoke<{ resumen?: ResumenRow }>("seguimiento-ia", { body: { patientId, forzar } });
    setRefreshing(false);
    if (fnError || !data?.resumen) {
      setError(true);
      return;
    }
    queryClient.setQueryData(["panorama", patientId], data.resumen);
  }

  useEffect(() => {
    actualizar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const p = guardado?.contenido;
  const positivos = p?.tendencias.filter((t) => t.tipo === "positivo") ?? [];
  const atencion = p?.tendencias.filter((t) => t.tipo === "atencion") ?? [];

  const enlace = "min-h-11 border-0 bg-transparent p-0 text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer disabled:opacity-60";
  return (
    <section aria-labelledby="caso-breve" className="order-2 xl:order-none min-w-0 rounded-caja border border-borde bg-white p-5 sm:p-6">
      <h2 id="caso-breve" className="m-0 text-tarjeta font-bold text-tinta">
        El caso en breve
      </h2>
      <p className="m-0 mt-0.5 text-nota leading-snug text-tinta-suave">
        {guardado
          ? `${guardado.fuente === "llm" ? "Resumen con IA" : "Resumen automático"} de ${guardado.semanas_incluidas} ${guardado.semanas_incluidas === 1 ? "semana" : "semanas"}, ${haceCuanto(guardado.generado_at)}. Verificalo antes de decidir.`
          : "Resumen con IA. Verificalo antes de decidir."}
      </p>

      {!p && (isPending || refreshing) && (
        <div className="grid gap-2.5 py-4" role="status" aria-label="Preparando el resumen">
          {[92, 80, 65].map((w) => (
            <span key={w} className="h-3.5 rounded-full bg-seccion-fria motion-safe:animate-pulse" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}
      {!p && !isPending && !refreshing && (
        <p className="m-0 mt-3 text-base text-tinta-suave">{error ? "No pudimos preparar el resumen ahora. Probá con Actualizar." : "Todavía no hay resumen."}</p>
      )}

      {p && (
        <>
          <p className="m-0 mt-3 text-base leading-relaxed text-tinta">{p.resumen}</p>
          <Puntos titulo="Para observar" items={atencion.map((t) => t.texto)} />
        </>
      )}
      <Puntos titulo="Para la próxima semana" items={[...(p?.sugerencias ?? []), ...juegos]} />
      {juegos.length > 0 && (
        <button type="button" onClick={onPlanificar} className={enlace}>
          Ajustar los niveles en Planificar
        </button>
      )}
      {p && completo && (
        <>
          <Puntos titulo="Va bien" items={positivos.map((t) => t.texto)} />
          <Puntos titulo="Lo que dice la familia" items={p.voz_familia.map((v) => `«${v.texto}» (${v.semana})`)} />
          <Puntos titulo="Falta información" items={p.datos_faltantes} />
          <p className="m-0 mt-4 text-nota leading-snug text-tinta-suave">Sale de los registros, las evaluaciones, los mensajes de la familia y las notas del equipo.</p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-x-5 mt-1">
        {p && positivos.length + p.voz_familia.length + p.datos_faltantes.length > 0 && (
          <button type="button" aria-expanded={completo} onClick={() => setCompleto((v) => !v)} className={enlace}>
            {completo ? "Ver menos" : "Ver el resumen completo"}
          </button>
        )}
        <button type="button" onClick={() => actualizar(true)} disabled={refreshing} className={enlace}>
          {refreshing ? "Analizando…" : "Actualizar"}
        </button>
      </div>
    </section>
  );
}

function Puntos({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-3.5">
      <h3 className="m-0 mb-1 text-base font-bold text-tinta">{titulo}</h3>
      <ul className="m-0 pl-5 list-disc grid gap-1 text-base leading-snug text-tinta">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

// ─── Barra de una semana ─────────────────────────────────
type SemanaInfo = { plan: PlanSummary; tasks: TaskRow[]; fase: Fase; stats: ReturnType<typeof weekStats> };

function BarraEstados({ stats, alto = "h-2.5" }: { stats: ReturnType<typeof weekStats>; alto?: string }) {
  const segs = [
    { k: "realizado" as const, n: stats.realizado },
    { k: "parcial" as const, n: stats.parcial },
    { k: "no" as const, n: stats.no },
    { k: "pendiente" as const, n: stats.abiertas },
  ].filter((s) => s.n > 0);
  return (
    <div className={`flex gap-[2px] ${alto} rounded-full overflow-hidden bg-beige-serenidad`} role="img" aria-label={`${stats.realizado} hechas, ${stats.parcial} en parte, ${stats.no} no se hicieron, ${stats.abiertas} sin registrar`}>
      {segs.map((s) => (
        <span key={s.k} style={{ flexGrow: s.n, background: estadoMeta[s.k].color }} />
      ))}
    </div>
  );
}

// ─── Evolución semana a semana ──────────────────────────────────────────
function Evolucion({ semanas }: { semanas: SemanaInfo[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const ultimas = semanas.slice(-12);
  const max = Math.max(...ultimas.map((s) => s.stats.total), 1);
  return (
    <div>
      <div className="mb-8">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-nota text-tinta-suave" aria-hidden="true">
          {(["realizado", "parcial", "no", "pendiente"] as const).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: estadoMeta[k].color }} />
              {estadoMeta[k].label}
            </span>
          ))}
        </div>
      </div>
      <div className="relative">
        <div className="flex items-end gap-2 sm:gap-3 h-[150px] border-b border-borde-suave" role="list" aria-label="Actividades por semana">
          {ultimas.map((s, i) => {
            const segs = [
              { k: "pendiente" as const, n: s.stats.abiertas },
              { k: "no" as const, n: s.stats.no },
              { k: "parcial" as const, n: s.stats.parcial },
              { k: "realizado" as const, n: s.stats.realizado },
            ];
            return (
              <div
                key={s.plan.id}
                role="listitem"
                tabIndex={0}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="relative flex-1 h-full flex flex-col justify-end items-center cursor-default outline-none"
                aria-label={`Semana del ${rango(s.plan)}: ${s.stats.realizado} hechas, ${s.stats.parcial} en parte, ${s.stats.no} no se hicieron, ${s.stats.abiertas} sin registrar`}
              >
                <div className={`w-full max-w-[34px] flex flex-col gap-[2px] transition-opacity ${hover !== null && hover !== i ? "opacity-45" : ""}`} style={{ height: `${(s.stats.total / max) * 100}%` }}>
                  {segs
                    .filter((g) => g.n > 0)
                    .map((g, gi, arr) => (
                      <span
                        key={g.k}
                        style={{ flexGrow: g.n, background: estadoMeta[g.k].color }}
                        className={`${gi === 0 ? "rounded-t-[4px]" : ""} ${gi === arr.length - 1 ? "" : ""}`}
                      />
                    ))}
                </div>
                {s.plan.week_mood && (
                  <span className="absolute -top-5 text-[12px] text-tinta-suave" aria-hidden="true" title={moodMeta[s.plan.week_mood]?.label}>
                    {moodMeta[s.plan.week_mood]?.icon}
                  </span>
                )}
                {hover === i && (
                  <div className="absolute bottom-full mb-6 z-10 w-48 rounded-xl bg-tinta text-white p-3 text-[12px] leading-relaxed shadow-elevada pointer-events-none">
                    <p className="m-0 font-semibold mb-1">{rango(s.plan)}</p>
                    <p className="m-0">Hechas: {s.stats.realizado}</p>
                    <p className="m-0">En parte: {s.stats.parcial}</p>
                    <p className="m-0">No se hicieron: {s.stats.no}</p>
                    <p className="m-0">Sin registrar: {s.stats.abiertas}</p>
                    {s.plan.week_mood && <p className="m-0 mt-1">Ánimo: {moodMeta[s.plan.week_mood]?.short.toLowerCase()}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex gap-2 sm:gap-3 mt-1.5">
          {ultimas.map((s) => (
            <span key={s.plan.id} className="flex-1 text-center text-[14px] text-tinta-tenue truncate">
              {new Date(s.plan.publish_at).toLocaleDateString("es-CR", { day: "numeric", month: "short" })}
            </span>
          ))}
        </div>
      </div>
      <p className="m-0 mt-3 text-nota text-tinta-suave">↗ → ↘ = ánimo según la familia. Pasá el cursor por una semana, o tocala, para ver el detalle.</p>
    </div>
  );
}

// ─── Historial ──────────────────────────────────────────────────────────
function Historial({ semanas, patientId, patientNombre }: { semanas: SemanaInfo[]; patientId: string; patientNombre: string }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  return (
    <div>
      {semanas.map((s) => {
        const open = abierta === s.plan.id;
        const pct = porcentaje(s.stats);
        const mood = s.plan.week_mood ? moodMeta[s.plan.week_mood] : null;
        return (
          <div key={s.plan.id} className="border-t border-borde-suave">
            <button
              type="button"
              onClick={() => setAbierta(open ? null : s.plan.id)}
              aria-expanded={open}
              className="w-full grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1fr)_260px_auto] items-center gap-3 sm:gap-5 min-h-14 py-3 text-left bg-transparent border-none cursor-pointer font-sans rounded-campo"
            >
              <span>
                <span className="block text-base font-semibold text-tinta">{rangoLargo(s.plan)}</span>
                {!s.plan.reviewed_at && <span className="text-nota font-semibold text-aviso-texto">Sin revisar</span>}
              </span>
              <span className="hidden sm:flex items-center gap-3 min-w-0">
                <span className="flex-1 max-w-[220px]">
                  <BarraEstados stats={s.stats} alto="h-2" />
                </span>
                <span className="text-nota text-tinta w-11">{`${pct} %`}</span>
                <span className="flex gap-1.5 text-nota">
                  {mood && <span title={mood.label}>{mood.icon}</span>}
                  {s.plan.review_preocupacion && <span title="La familia reportó una preocupación" className="text-riesgo-texto font-bold">!</span>}
                  {s.plan.reviewed_at && <span title="Revisada" className="text-[#22663f]">✓</span>}
                </span>
              </span>
              <Flecha abierta={open} />
            </button>
            {open && (
              <div className="pt-1 pb-5">
                <SemanaDetalle plan={s.plan} tasks={s.tasks} patientId={patientId} patientNombre={patientNombre} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Notas de la clínica ────────────────────────────────────────────────
function NotasClinicas({ patientId, planActualId, semanas }: { patientId: string; planActualId: string | null; semanas: PlanSummary[] }) {
  const session = useSession();
  const myId = session.status === "authed" ? session.session.user.id : null;
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [asociar, setAsociar] = useState(true);
  const [saving, setSaving] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);

  const { data: notas } = useQuery({
    queryKey: ["notas-clinicas", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notas_clinicas")
        .select("id, texto, autor_id, created_at, plan_id")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Nota[];
    },
  });
  const semanaDe = new Map(semanas.map((p) => [p.id, rango(p)]));

  async function guardar() {
    if (!texto.trim() || !myId) return;
    setSaving(true);
    const { error } = await supabase
      .from("notas_clinicas")
      .insert({ patient_id: patientId, texto: texto.trim(), autor_id: myId, plan_id: asociar ? planActualId : null });
    setSaving(false);
    if (error) return;
    setTexto("");
    setEscribiendo(false);
    queryClient.invalidateQueries({ queryKey: ["notas-clinicas", patientId] });
  }

  async function borrar(id: string) {
    await supabase.from("notas_clinicas").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["notas-clinicas", patientId] });
  }

  return (
    <section aria-labelledby="notas-equipo" className="order-4 xl:order-none min-w-0 rounded-caja border border-borde bg-white p-5 sm:p-6">
      <h2 id="notas-equipo" className="m-0 text-tarjeta font-bold text-tinta">
        Notas del equipo
      </h2>
      <p className="m-0 mt-0.5 mb-3 text-nota leading-snug text-tinta-suave">La familia no las ve. También alimentan el resumen con IA.</p>
      {escribiendo ? (
        <div className="grid gap-2 mb-4">
          <textarea
            aria-label="Nueva nota del equipo"
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={4}
            placeholder="Ej.: Llamé a la familia, el cansancio del jueves coincidió con una mala noche…"
            className="w-full rounded-campo border border-borde-control bg-white px-3.5 py-3 font-sans text-base leading-relaxed text-tinta resize-y focus:border-verde-profundo"
          />
          {planActualId && (
            <label className="flex items-center gap-2 min-h-11 text-base text-tinta cursor-pointer">
              <input type="checkbox" checked={asociar} onChange={(e) => setAsociar(e.target.checked)} />
              Sobre esta semana
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button dense onClick={guardar} disabled={saving || !texto.trim()}>
              {saving ? "Guardando…" : "Guardar nota"}
            </Button>
            <Button variant="secondary" dense onClick={() => setEscribiendo(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" dense onClick={() => setEscribiendo(true)}>
          Agregar una nota
        </Button>
      )}
      {(notas ?? []).length > 0 && (
        <ul tabIndex={0} aria-label="Notas guardadas" className="m-0 mt-3 p-0 list-none max-h-[60vh] overflow-y-auto">
          {(notas ?? []).map((n) => (
            <li key={n.id} className="border-t border-borde-suave py-3">
              <p className="m-0 text-base leading-relaxed text-tinta whitespace-pre-wrap">{n.texto}</p>
              <div className="flex items-center justify-between gap-2">
                <span className="text-nota text-tinta-suave">
                  {new Date(n.created_at).toLocaleDateString("es-CR", { day: "numeric", month: "short" })}
                  {n.plan_id && semanaDe.get(n.plan_id) ? ` · semana ${semanaDe.get(n.plan_id)}` : ""}
                </span>
                {n.autor_id === myId && (
                  <button type="button" onClick={() => borrar(n.id)} className="min-h-11 px-1 text-nota text-tinta-suave underline underline-offset-4 cursor-pointer bg-transparent border-none">
                    Borrar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
