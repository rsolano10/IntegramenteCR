import type { Ayuda } from "./desempeno";
import type { Esfuerzo } from "./esfuerzo";
import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { estadoDeCarga } from "./estadoCarga";
import { supabase } from "./supabase";
import { avisarRegistro } from "./avisosSync";
import { pedirReprogramarAvisos } from "./avisosLocales";
import { vibrarHecho, vibrarToque } from "./nativo";
import { useSession } from "./useSession";
import type { PlanDay, PlanTask, PlanDayStatus } from "./mockData";
import { tipoDe, type AdaptacionPorEtapa, type MediaResource, type ResourceExtras } from "./mediaResources";
import type { ResourceModulo } from "./modulos";
import type { Progreso } from "./sesiones/tipos";
import { useMyPatient } from "./useMyPatient";
import { planVigente } from "../../supabase/functions/_shared/planVigente.ts";
import { elegirPacienteActivo } from "./pacienteActivo";
import { hoyEnCostaRica, semanaTerminada, weekDays } from "./planWeek";

const DIAS_BY_WEEKDAY = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const DIAS_ORDER = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

// The plan_tasks.is_today column is set once by the clinic at assignment time
// and never advances on its own, so "today" is derived from the real weekday
// instead — otherwise a plan only shows the right day on the day it was assigned.
function currentDia(): string {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Costa_Rica" }));
  return DIAS_BY_WEEKDAY[now.getDay()];
}

interface PlanTaskRow {
  id: string;
  dia: string;
  hora: string | null;
  titulo: string;
  tipo: PlanTask["tipo"];
  estado: PlanDayStatus;
  duracion: string | null;
  detalle: string | null;
  precaucion: string | null;
  pasos: string[] | null;
  por_que: string | null;
  comentario: string | null;
  nota_clinica: string | null;
  media_resource_id: string | null;
  indicacion_individual: string | null;
  doble_tarea?: boolean | null;
  progreso: Progreso | null;
  nivel_interactivo?: "suave" | "medio" | "retador" | null;
  // PostgREST embeds a to-one FK as a single object at runtime, but
  // supabase-js's generic (non-codegen'd) types infer embeds as arrays —
  // accept both shapes here and normalize in toPlanTask().
  media_resources: MediaResourceJoin | MediaResourceJoin[] | null;
}

interface MediaResourceJoin {
  modulo?: ResourceModulo | null;
  media_kind: "video" | "imagen" | "audio" | "documento" | "enlace" | null;
  storage_path: string | null;
  external_url: string | null;
  materiales: string | null;
  adaptacion: string | null;
  ciencia: { gancho: string; evidencia: string; cierre: string; url?: string } | null;
  extras: ResourceExtras | null;
  codigo: string | null;
  poster_path: string | null;
  detalle: string | null;
  perfil: string | null;
  sabias_que: string | null;
  actividad: string | null;
  dosis: string | null;
  requiere_plan_individual: boolean | null;
  adaptacion_por_etapa: AdaptacionPorEtapa | null;
  ayuda: string | null;
  ten_en_cuenta: string | null;
  para_cerrar: string | null;
  reto_cognitivo: string | null;
}

function joinedResource(value: PlanTaskRow["media_resources"]): MediaResourceJoin | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

// The clinic planner (PlanificadorTab) writes hora as a real "HH:MM" (24h) value via
// <input type="time"> — needed so the calendar-sync feature (see
// supabase/functions/calendar-feed) has a reliable time to schedule a
// notification for, not just a display string. Older plans (assigned
// before this change) still have free-text values like "9:00 a.m." —
// those are left exactly as they were typed, since they were never
// meant to be machine-readable and don't need to become one.
function formatHora(hora: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hora);
  if (!match) return hora;
  const h = parseInt(match[1], 10);
  const suffix = h < 12 ? "a.m." : "p.m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${match[2]} ${suffix}`;
}

function toPlanTask(row: PlanTaskRow): PlanTask {
  const resource = joinedResource(row.media_resources);
  return {
    id: row.id,
    hora: row.hora ? formatHora(row.hora) : "",
    titulo: row.titulo,
    tipo: tipoDe(row.tipo),
    estado: row.estado,
    duracion: row.duracion ?? undefined,
    detalle: row.detalle ?? undefined,
    precaucion: row.precaucion ?? undefined,
    pasos: row.pasos ?? undefined,
    porQue: row.por_que ?? undefined,
    comentario: row.comentario ?? undefined,
    notaClinica: row.nota_clinica ?? undefined,
    mediaKind: resource?.media_kind ?? null,
    storagePath: resource?.storage_path ?? null,
    externalUrl: resource?.external_url ?? null,
    materiales: resource?.materiales ?? null,
    adaptacion: resource?.adaptacion ?? null,
    ciencia: resource?.ciencia ?? null,
    // La dificultad elegida al asignar pisa el nivel del recurso.
    extras: resource?.extras && resource.extras.modo === "interactiva" && row.nivel_interactivo ? { ...resource.extras, nivel: row.nivel_interactivo } : (resource?.extras ?? null),
    codigo: resource?.codigo ?? null,
    posterPath: resource?.poster_path ?? null,
    intro: resource?.detalle ?? null,
    perfil: resource?.perfil ?? null,
    sabiasQue: resource?.sabias_que ?? null,
    actividad: resource?.actividad ?? null,
    dosis: resource?.dosis ?? null,
    indicacionIndividual: row.indicacion_individual ?? null,
    dobleTarea: !!row.doble_tarea,
    progreso: row.progreso ?? null,
    requierePlanIndividual: resource?.requiere_plan_individual ?? null,
    adaptacionPorEtapa: resource?.adaptacion_por_etapa ?? null,
    ayuda: resource?.ayuda ?? null,
    tenEnCuenta: resource?.ten_en_cuenta ?? null,
    paraCerrar: resource?.para_cerrar ?? null,
    retoCognitivo: resource?.reto_cognitivo ?? null,
    modulo: resource?.modulo ?? null,
  };
}

// Una actividad sugerida (fuera del plan) como tarea, para abrirla con el
// mismo tablero y la misma sesión guiada. Nunca se registra: es práctica.
export function tareaDeRecurso(r: MediaResource): PlanTask {
  return toPlanTask({
    id: `sugerida-${r.id}`,
    dia: currentDia(),
    hora: null,
    titulo: r.titulo,
    tipo: tipoDe(r.tipo),
    estado: "futuro",
    duracion: r.duracion,
    detalle: r.detalle,
    precaucion: r.precaucion,
    pasos: r.pasos,
    por_que: r.por_que,
    comentario: null,
    nota_clinica: null,
    media_resource_id: r.id,
    indicacion_individual: null,
    progreso: null,
    media_resources: {
      modulo: r.modulo,
      media_kind: r.media_kind as MediaResourceJoin["media_kind"],
      storage_path: r.storage_path,
      external_url: r.external_url,
      materiales: r.materiales,
      adaptacion: r.adaptacion,
      ciencia: r.ciencia as MediaResourceJoin["ciencia"],
      extras: r.extras,
      codigo: r.codigo,
      poster_path: r.poster_path,
      detalle: r.detalle,
      perfil: r.perfil,
      sabias_que: r.sabias_que,
      actividad: r.actividad,
      dosis: r.dosis,
      requiere_plan_individual: r.requiere_plan_individual,
      adaptacion_por_etapa: r.adaptacion_por_etapa,
      ayuda: r.ayuda,
      ten_en_cuenta: r.ten_en_cuenta,
      para_cerrar: r.para_cerrar,
      reto_cognitivo: r.reto_cognitivo ?? null,
    },
  });
}

// Dónde viven las actividades extra (las sugeridas): bajo Hoy.
export const RUTA_EXTRAS = "/app/hoy/extras";

// Las actividades sugeridas según el perfil (fuera del plan). La misma
// consulta que la lista de Mi semana, así no se pide dos veces.
export function useActividadesSugeridas() {
  const { data: myPatient } = useMyPatient();
  return useQuery({
    // Las del familiar activo.
    queryKey: ["actividades-sugeridas", myPatient?.id ?? null],
    enabled: !!myPatient,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("actividades_sugeridas", { p_patient: myPatient!.id });
      if (error) throw error;
      return data as MediaResource[];
    },
  });
}

// «Hoy» por la FECHA real (inicio del plan + día de la semana), no solo por
// el nombre del día: si la semana del plan ya terminó y la clínica no
// publicó la siguiente, ningún día es hoy (antes el martes de la semana
// pasada aparecía como «hoy»).
function groupIntoDays(rows: PlanTaskRow[], publishAt: string | null): PlanDay[] {
  const byDia = new Map<string, PlanTask[]>();
  for (const row of rows) {
    if (!byDia.has(row.dia)) byDia.set(row.dia, []);
    byDia.get(row.dia)!.push(toPlanTask(row));
  }
  const hoy = hoyEnCostaRica().getTime();
  const fechas = new Map((publishAt ? weekDays(new Date(publishAt)) : []).map((d) => [d.dia, d.date.getTime()]));
  const today = currentDia();
  return DIAS_ORDER.filter((dia) => byDia.has(dia)).map((dia) => ({
    dia,
    isToday: publishAt ? fechas.get(dia) === hoy && !semanaTerminada(publishAt) : dia === today,
    tasks: byDia.get(dia)!,
  }));
}

// Real Supabase-backed replacement for the local Zustand demo plan — reads
// the patient's published plan/plan_tasks so familiar/participante Hoy,
// Actividad, and Plan pages (and the clinic's review of what help was
// needed) all see the same real data.
// Lo que se guarda (también en el teléfono, ver src/main.tsx) son las filas
// tal como llegan; los días, con cuál es «hoy», se arman al leerlas. Antes se
// guardaba el «hoy» del momento de la consulta: al abrir la app al día
// siguiente, hasta que llegaba lo nuevo, hoy aparecía sin actividades.
interface PlanCrudo {
  rows: PlanTaskRow[];
  publishAt: string | null;
}
const armarDias = (crudo: PlanCrudo) => groupIntoDays(crudo.rows, crudo.publishAt);

// La semana que ve la familia: la misma regla que usan WhatsApp, los avisos y
// el calendario (planVigente.ts). Se piden varias porque el orden por hora de
// publicación solo no alcanza.
async function pedirPlanVigente(patientId: string): Promise<PlanMeta | null> {
  const { data, error } = await supabase
    .from("plans")
    .select(`${PLAN_META_COLUMNS}, origen`)
    .eq("patient_id", patientId)
    .eq("status", "published")
    .lte("publish_at", new Date().toISOString())
    .order("publish_at", { ascending: false })
    .limit(6);
  if (error) throw error;
  return planVigente((data ?? []) as (PlanMeta & { origen: string | null })[]);
}

async function pedirTareas(planId: string): Promise<PlanTaskRow[]> {
  const { data, error } = await supabase
    .from("plan_tasks")
    .select(
      "id, dia, hora, titulo, tipo, estado, duracion, detalle, precaucion, pasos, por_que, comentario, nota_clinica, indicacion_individual, doble_tarea, nivel_interactivo, progreso, media_resource_id, sort_order, media_resources(media_kind, storage_path, external_url, materiales, adaptacion, ciencia, extras, modulo, codigo, poster_path, detalle, perfil, sabias_que, actividad, dosis, requiere_plan_individual, adaptacion_por_etapa, ayuda, ten_en_cuenta, para_cerrar, reto_cognitivo)",
    )
    .eq("plan_id", planId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as PlanTaskRow[];
}

export function usePlan(patientId: string | undefined) {
  return useQuery({
    queryKey: ["plan", patientId],
    select: armarDias,
    queryFn: async () => {
      const plan = await pedirPlanVigente(patientId!);
      if (!plan) return { rows: [], publishAt: null } as PlanCrudo;
      return { rows: await pedirTareas(plan.id), publishAt: plan.publish_at } as PlanCrudo;
    },
    enabled: !!patientId,
    // supabase-js ya reintenta los cortes de red: un reintento más basta, y
    // así «No pudimos cargar · Reintentar» no tarda medio minuto en llegar.
    retry: 1,
  });
}

export interface PlanMeta {
  id: string;
  publish_at: string;
  family_reviewed_at: string | null;
  week_mood: string | null;
  review_favorita: string | null;
  review_preocupacion: string | null;
  reviewed_at: string | null;
  feedback_mensaje: string | null;
}

const PLAN_META_COLUMNS = "id, publish_at, family_reviewed_at, week_mood, review_favorita, review_preocupacion, reviewed_at, feedback_mensaje";

// Same "current plan" selection as usePlan (latest published & already-
// published-by-date) — kept as a separate query instead of folded into
// usePlan's return shape so every existing `usePlan(...).data` caller (an
// array of PlanDay) doesn't need to change.
export function useCurrentPlanMeta(patientId: string | undefined) {
  return useQuery({
    queryKey: ["plan-meta", patientId],
    queryFn: async () => {
      return pedirPlanVigente(patientId!);
    },
    enabled: !!patientId,
    retry: 1,
  });
}

export function usePlanMeta(planId: string | undefined) {
  return useQuery({
    queryKey: ["plan-meta-by-id", planId],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select(PLAN_META_COLUMNS).eq("id", planId!).single();
      if (error) throw error;
      return data as PlanMeta;
    },
    enabled: !!planId,
  });
}

// Weeks where every task is registered (nothing pendiente/futuro left) but
// the family hasn't submitted their 3-question check-in yet — normally 0 or
// 1, but not assumed to be at most 1 (the clinic could fall behind on
// reassigning), so this is a real list, not just a boolean.
export function usePendingReviews(patientId: string | undefined) {
  return useQuery({
    queryKey: ["pending-reviews", patientId],
    queryFn: async () => {
      const { data: plans, error } = await supabase
        .from("plans")
        .select("id, publish_at")
        .eq("patient_id", patientId!)
        .eq("status", "published")
        .is("family_reviewed_at", null)
        .lte("publish_at", new Date().toISOString())
        .order("publish_at", { ascending: false });
      if (error) throw error;
      if (!plans || plans.length === 0) return [];

      const results: { id: string; publishAt: string }[] = [];
      for (const p of plans) {
        const { data: tasks, error: tasksError } = await supabase.from("plan_tasks").select("estado").eq("plan_id", p.id);
        if (tasksError) throw tasksError;
        const allDone = (tasks ?? []).length > 0 && tasks!.every((t) => t.estado !== "pendiente" && t.estado !== "futuro");
        // Se puede evaluar cuando todo está registrado o cuando la semana ya
        // terminó (lo mismo que ofrece «Evaluar» en Mi semana).
        if (allDone || semanaTerminada(p.publish_at)) results.push({ id: p.id, publishAt: p.publish_at });
      }
      return results;
    },
    enabled: !!patientId,
  });
}

const estadoByReg: Record<"done" | "partial" | "no", Exclude<PlanDayStatus, "pendiente" | "futuro">> = {
  done: "realizado",
  partial: "parcial",
  no: "no",
};

// Same call shape as the old local `markRegistro` action (taskId, v, comentario?)
// so Hoy/Actividad pages only need to swap the data source, not their logic.
// Omitting comentario preserves whatever was stored before, matching the old
// local behavior — re-marking "done" after a "parcial" doesn't erase the help note.
export function useMarkRegistro(patientId: string | undefined) {
  const queryClient = useQueryClient();
  const session = useSession();
  const userId = session.status === "authed" ? session.session.user.id : null;

  return async function markRegistro(taskId: string, v: "done" | "partial" | "no", comentario?: string, dificultad?: "facil" | "justo" | "dificil" | null, ayuda?: Ayuda, esfuerzo?: Esfuerzo) {
    const update: Record<string, unknown> = { estado: estadoByReg[v] };
    if (comentario && comentario.trim()) update.comentario = comentario.trim();
    // «¿Cómo le resultó?» al cerrar un juego (lo que perciben, no un puntaje).
    if (dificultad) update.dificultad_percibida = dificultad;
    // Vida diaria: cuánta ayuda hizo falta. «No se hizo» borra la de antes.
    if (ayuda) update.ayuda_recibida = ayuda;
    else if (v === "no") update.ayuda_recibida = null;
    // Ejercicio: si podía conversar mientras se movía (esfuerzo.ts).
    if (esfuerzo) update.esfuerzo_percibido = esfuerzo;
    else if (v === "no") update.esfuerzo_percibido = null;
    const { error } = await supabase.from("plan_tasks").update(update).eq("id", taskId);
    if (error) throw error;
    if (patientId && userId) {
      await supabase.from("audit_log").insert({
        patient_id: patientId,
        entidad: "Registro",
        accion: `marca actividad como "${v}"${comentario?.trim() ? ` — ${comentario.trim()}` : ""}`,
        autor_id: userId,
      });
    }
    // App instalable: una vibración confirma que quedó registrada («Sí», la
    // de logro; «En parte» o «No», un toque suave, sin castigo).
    if (v === "done") vibrarHecho();
    else vibrarToque();
    await queryClient.invalidateQueries({ queryKey: ["plan", patientId] });
    // App instalable: el aviso de esta actividad ya no hace falta, ni en
    // este teléfono ni en los de las otras personas de la familia.
    pedirReprogramarAvisos();
    avisarRegistro(taskId);
  };
}

// Lo que se arma en la sesión guiada y la misión de la semana.
export function useGuardarProgreso(patientId: string | undefined) {
  const queryClient = useQueryClient();
  return async function guardarProgreso(taskId: string, progreso: Progreso) {
    const { error } = await supabase.from("plan_tasks").update({ progreso }).eq("id", taskId);
    if (error) throw error;
    await queryClient.invalidateQueries({ queryKey: ["plan", patientId] });
  };
}

export function useSubmitWeekReview(patientId: string | undefined) {
  const queryClient = useQueryClient();
  return async function submitWeekReview(planId: string, mood: string, favorita: string, preocupacion: string) {
    const { error } = await supabase.rpc("submit_week_review", {
      p_plan_id: planId,
      p_mood: mood,
      p_favorita: favorita,
      p_preocupacion: preocupacion,
    });
    if (error) throw error;
    // The week just closed from the family's side — have the clinic's AI
    // case overview (seguimiento-ia) ready before they open the patient.
    // Fire-and-forget: the family never sees or waits on it.
    if (patientId) supabase.functions.invoke("seguimiento-ia", { body: { patientId } }).catch(() => {});
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["plan-meta", patientId] }),
      queryClient.invalidateQueries({ queryKey: ["plan-meta-by-id", planId] }),
      queryClient.invalidateQueries({ queryKey: ["pending-reviews", patientId] }),
    ]);
  };
}

// El plan publicado de la persona activa, con su estado de carga completo
// (ver estadoCarga.ts): «cargando» también mientras llega el paciente.
// También espera los datos de la semana (planMeta): sin ellos, Hoy saltaría
// de las actividades a «Estamos preparando la próxima semana».
// Con `taskId` (se abrió una actividad, quizás desde un aviso de hace días):
// si no está en la semana vigente, se busca en la suya, y si es de otra
// persona que acompaña la cuenta, la app pasa a esa persona. Un enlace
// enviado tiene que abrir mientras la actividad exista.
export function usePlanActual(taskId?: string) {
  const session = useSession();
  const uid = session.status === "authed" ? session.session.user.id : null;
  const paciente = useMyPatient();
  const plan = usePlan(paciente.data?.id);
  const meta = useCurrentPlanMeta(paciente.data?.id);
  // App instalable: lo guardado en el teléfono es de un día anterior y ya
  // se está pidiendo lo nuevo → cargando (podría haber otra semana). Sin
  // señal, la consulta queda en pausa y se muestra lo guardado.
  const inicioDeHoy = new Date().setHours(0, 0, 0, 0);
  const guardadoDeOtroDia = plan.isFetching && plan.dataUpdatedAt < inicioDeHoy;
  const estado = estadoDeCarga({
    pacientePendiente: paciente.isPending,
    pacienteError: paciente.isError,
    hayPaciente: !!paciente.data,
    datosPendientes: plan.isPending || meta.isPending || guardadoDeOtroDia,
    datosError: plan.isError || meta.isError,
    hayDatos: plan.data !== undefined && meta.data !== undefined && !guardadoDeOtroDia,
  });

  const falta = !!taskId && estado === "listo" && !!paciente.data && !plan.data?.some((d) => d.tasks.some((t) => t.id === taskId));
  const suya = useQuery({
    // Bajo la clave del plan: al registrar, también se actualiza.
    queryKey: ["plan", paciente.data?.id, "de-actividad", taskId],
    enabled: falta,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.from("plan_tasks").select(`plans!inner(${PLAN_META_COLUMNS}, patient_id)`).eq("id", taskId!).maybeSingle();
      if (error) throw error;
      const p = data?.plans as unknown as (PlanMeta & { patient_id: string }) | undefined;
      if (!p || new Date(p.publish_at) > new Date()) return null;
      return { meta: p, rows: await pedirTareas(p.id) };
    },
  });
  const deOtra = falta && suya.data && suya.data.meta.patient_id !== paciente.data?.id ? suya.data.meta.patient_id : null;
  const cambio = useRef<string | null>(null);
  useEffect(() => {
    if (!deOtra || !uid || cambio.current === deOtra) return;
    cambio.current = deOtra;
    elegirPacienteActivo(uid, deOtra);
  }, [deOtra, uid]);

  const reintentar = () => {
    if (paciente.isError) void paciente.refetch();
    else {
      void plan.refetch();
      void meta.refetch();
      if (falta) void suya.refetch();
    }
  };
  if (falta && (suya.isPending || (deOtra && cambio.current !== deOtra))) return { days: undefined, planMeta: undefined, estado: "cargando" as const, reintentar, paciente: paciente.data };
  if (falta && suya.isError) return { days: undefined, planMeta: undefined, estado: "error" as const, reintentar, paciente: paciente.data };
  if (falta && suya.data && !deOtra) return { days: armarDias({ rows: suya.data.rows, publishAt: suya.data.meta.publish_at }), planMeta: suya.data.meta as PlanMeta, estado, reintentar, paciente: paciente.data };
  return { days: plan.data, planMeta: meta.data, estado, reintentar, paciente: paciente.data };
}

// Las actividades extra («¿Con ganas de más?»), con el mismo estado de carga.
export function useSugeridasConCarga() {
  const paciente = useMyPatient();
  const sugeridas = useActividadesSugeridas();
  const estado = estadoDeCarga({
    pacientePendiente: paciente.isPending,
    pacienteError: paciente.isError,
    hayPaciente: !!paciente.data,
    datosPendientes: sugeridas.isPending,
    datosError: sugeridas.isError,
    hayDatos: sugeridas.data !== undefined,
  });
  const reintentar = () => {
    if (paciente.isError) void paciente.refetch();
    else void sugeridas.refetch();
  };
  return { data: sugeridas.data, estado, reintentar };
}
