import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { callAdminAccounts } from "../../../lib/adminAccounts";
import { avisarCambioSemana } from "../../../lib/avisosSync";
import { moduloLabel } from "../../../lib/mediaResources";
import {
  addDays,
  defaultPublishDate,
  formatHora,
  DIAS,
  enFila,
  formatWeekRange,
  fromDateInputValue,
  toDateInputValue,
  weekDays,
} from "../../../lib/planWeek";
import { CalendarioSemana } from "../CalendarioSemana";
import { Button } from "../../ui/Button";
import { TaskEditorModal, type DraftTask } from "./TaskEditorModal";
import { useCatalogo } from "../../../lib/plantillas";
import { esInteractivo } from "../../../lib/clasificarNumeros";
import { NIVELES, nivelDe, nivelLabel, type Nivel } from "../../../lib/actividades/contrato";
import { useHistorialJuegos } from "../../../lib/useHistorialJuegos";
import { SugerenciasNivel } from "./SugerenciasNivel";
import { IconoInteractivo } from "../NivelInteractivo";

import type { PlanSummary } from "./SemanaTab";
import { DesdePlantilla, type CargaPlantilla } from "./DesdePlantilla";
import { useChequeosClinica } from "../../../lib/useChequeoCuidador";
import { resumenChequeo } from "../../../lib/chequeoCuidador";
import { usePendientesClinicos } from "../../../lib/valoracionesClinicas";
import type { CambioVisible } from "../../../lib/plantillas";
import { PanelRevision } from "../../revision/PanelRevision";
import { EstadoRevisionChip } from "../../revision/EstadoRevision";
import { NuevaTareaModal } from "../tareas/NuevaTareaModal";
import { agregadosEn, areasDeModulos, claveAct, describirCambio, marcasPorActividad, useDecidirItem, useEstadoRevision, useItemsRevision, type ItemRevision } from "../../../lib/revisiones";
import { aplicarEnBorrador } from "../../../lib/aplicarRevision";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { evaluarAsignacion, gruposDeLaSemana } from "../../../lib/reglasRecursos";

interface ExistingTask {
  id: string;
  plan_id: string;
  dia: string;
  hora: string | null;
  titulo: string;
  estado: string;
  media_resource_id: string | null;
}

type Target = { kind: "plan"; plan: PlanSummary } | { kind: "nueva"; date: Date };

type EditorState = { mode: "new"; dia: string; hora: string } | { mode: "edit"; task: DraftTask } | null;

// El planificador: un calendario de la semana donde la clínica ve de un
// vistazo qué días y horas ya tienen actividades (ya publicadas o en este
// borrador) y cuáles quedan vacíos. Tocar una celda abre el editor con el
// día y la hora ya puestos. Publicar asigna el plan y avisa a la familia
// por correo y WhatsApp con el mensaje de abajo (la primera vez, además,
// como bienvenida al entrar a la app). No hay chat en la app.
export function PlanificadorTab({
  patientId,
  patientNombre,
  isFirstAssignment,
  hasFamiliar,
  plans,
  aprobada,
  onAprobada,
  onPublished,
}: {
  patientId: string;
  patientNombre: string;
  isFirstAssignment: boolean;
  hasFamiliar: boolean;
  plans: PlanSummary[];
  // Fase 4.3: solo las cuentas aprobadas reciben recursos de la clínica.
  aprobada: boolean;
  onAprobada: () => void;
  onPublished: (message: string) => void;
}) {
  const nombre = patientNombre.split(" ")[0];
  const queryClient = useQueryClient();
  const now = Date.now();

  // Semanas que todavía se pueden tocar: la que está en curso y las ya
  // publicadas a futuro. Agregar a una de ellas suma al MISMO plan (antes
  // se creaba un plan nuevo que tapaba al anterior en la vista familiar).
  const vigentes = useMemo(
    () =>
      plans
        .filter((p) => {
          const d = weekDays(new Date(p.publish_at));
          return addDays(d[d.length - 1].date, 1).getTime() > now;
        })
        .sort((x, y) => new Date(x.publish_at).getTime() - new Date(y.publish_at).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plans],
  );
  const latest = plans[0]?.publish_at ?? null;
  const hoy0 = fromDateInputValue(toDateInputValue(new Date()));
  // ¿Hay una semana que ya empezó y sigue vigente? Si no, la familia está sin
  // actividades hoy: lo primero que se propone es «esta semana, desde hoy»
  // (antes se proponía el domingo siguiente y quedaban días vacíos).
  const haySemanaEnCurso = vigentes.some((p) => new Date(p.publish_at).getTime() <= now);
  const proximoDomingo = defaultPublishDate(isFirstAssignment ? null : latest);
  const sinSemanaHoy = !isFirstAssignment && !haySemanaEnCurso;
  const nuevaDefault = sinSemanaHoy ? hoy0 : proximoDomingo;
  const [target, setTarget] = useState<Target>(() => {
    if (isFirstAssignment) return { kind: "nueva", date: nuevaDefault };
    // Lo último que se asignó a futuro — así, al volver, se ve lo publicado.
    const futura = [...vigentes].reverse().find((p) => new Date(p.publish_at).getTime() > now);
    return futura ? { kind: "plan", plan: futura } : { kind: "nueva", date: nuevaDefault };
  });
  const publishDate = target.kind === "plan" ? new Date(target.plan.publish_at) : target.date;
  const days = useMemo(() => weekDays(publishDate), [publishDate.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [drafts, setDrafts] = useState<DraftTask[]>([]);
  const [editor, setEditor] = useState<EditorState>(null);
  const [mensaje, setMensaje] = useState(
    isFirstAssignment
      ? `¡Hola! Ya revisamos con cuidado el perfil de ${nombre} y armamos su programa personalizado. Esta semana empezamos suave, con actividades pensadas para sus gustos. Cualquier duda, escribinos por WhatsApp. Estamos para acompañarles.`
      : `¡Hola! Ya está lista la semana de ${nombre}, con actividades pensadas para sus gustos. Cualquier duda, escribinos por WhatsApp.`,
  );
  // Mensaje sugerido con IA (mensaje-semana). Se pide solo mientras la
  // clínica no lo haya editado a mano; «Sugerir otro» lo pide de nuevo.
  const [editado, setEditado] = useState(false);
  const [ia, setIa] = useState<{ estado: "idle" | "cargando" | "ok" | "sin_ia" | "error"; nota?: string }>({ estado: "idle" });
  const [avisar, setAvisar] = useState(true);
  const [vistaCompleta, setVistaCompleta] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [quitando, setQuitando] = useState<string | null>(null);
  const [aprobando, setAprobando] = useState(false);

  // Semana en borrador (desde una plantilla, con o sin IA): se guarda en
  // semanas_borrador para no perderla al salir, con el diff de la IA.
  const [borrador, setBorrador] = useState<{ cambios: CambioVisible[]; aviso: string | null; plantillaId: string | null; iaId: string | null } | null>(null);
  const borradorRestaurado = useRef(false);
  const { data: borradorGuardado } = useQuery({
    queryKey: ["semana-borrador", patientId],
    queryFn: async () => {
      const { data, error: e } = await supabase.from("semanas_borrador").select("tareas, cambios, aviso, plantilla_id, ia_id").eq("patient_id", patientId).maybeSingle();
      if (e) throw e;
      return data as { tareas: DraftTask[]; cambios: CambioVisible[] | null; aviso: string | null; plantilla_id: string | null; ia_id: string | null } | null;
    },
  });
  useEffect(() => {
    if (borradorRestaurado.current || !borradorGuardado) return;
    borradorRestaurado.current = true;
    setDrafts(borradorGuardado.tareas ?? []);
    setBorrador({ cambios: borradorGuardado.cambios ?? [], aviso: borradorGuardado.aviso, plantillaId: borradorGuardado.plantilla_id, iaId: borradorGuardado.ia_id });
  }, [borradorGuardado]);
  useEffect(() => {
    if (!borrador) return;
    const t = window.setTimeout(() => {
      supabase
        .from("semanas_borrador")
        .upsert({ patient_id: patientId, tareas: drafts, cambios: borrador.cambios, aviso: borrador.aviso, plantilla_id: borrador.plantillaId, ia_id: borrador.iaId, updated_at: new Date().toISOString() })
        .then(() => {});
    }, 600);
    return () => window.clearTimeout(t);
  }, [drafts, borrador, patientId]);

  // Revisión del borrador por el equipo: estado, sugerencias y comentarios
  // (también los que quedaron «para la próxima semana» en el seguimiento).
  const { data: estadoRev } = useEstadoRevision("borrador", patientId);
  const { data: itemsRev } = useItemsRevision("borrador", patientId);
  const { data: estadoPlantilla } = useEstadoRevision("plantilla", borrador?.plantillaId ?? null);
  const decidirItem = useDecidirItem();
  const { data: perfilRec } = usePerfilRecursos(patientId);
  const [pedirRevision, setPedirRevision] = useState(false);
  const [avisoRev, setAvisoRev] = useState<string | null>(null);
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const marcasRev = marcasPorActividad(itemsRev);
  const abiertasRev = (itemsRev ?? []).filter((i) => i.clase === "sugerencia" && i.estado === "abierta").length;
  // El borrador se guarda en semanas_borrador: hace falta para que el equipo lo vea.
  async function asegurarBorrador() {
    const b = borrador ?? { cambios: [], aviso: null, plantillaId: null, iaId: null };
    if (!borrador) setBorrador(b);
    await supabase.from("semanas_borrador").upsert({ patient_id: patientId, tareas: draftsRef.current, cambios: b.cambios, aviso: b.aviso, plantilla_id: b.plantillaId, ia_id: b.iaId, updated_at: new Date().toISOString() });
  }
  async function aceptarSugerencia(i: ItemRevision): Promise<string | null> {
    if (!i.cambio) return "Esta sugerencia no tiene un cambio para aplicar.";
    const recursosSemana = draftsRef.current.map((d) => d.mediaResourceId).filter((x): x is string => !!x);
    const r = await aplicarEnBorrador(draftsRef.current, i.cambio, {
      diasSemana: days.map((d) => d.dia),
      flexible: i.para_proxima,
      validar: (rec) => {
        if (!perfilRec) return null;
        const ev = evaluarAsignacion(rec, perfilRec, { gruposSemana: gruposDeLaSemana((catalogo ?? []).filter((c) => recursosSemana.includes(c.id))) });
        return ev.permitido ? null : (ev.motivo ?? "no está permitido para esta persona.");
      },
      nivelPara: (rec) => (rec.extras?.modo === "interactiva" ? nivelPara(rec.id, nivelDe(rec.extras)).nivel : null),
    });
    if ("error" in r) return r.error;
    draftsRef.current = r.ok;
    setDrafts(r.ok);
    if (!borrador) setBorrador({ cambios: [], aviso: null, plantillaId: null, iaId: null });
    try {
      await decidirItem.mutateAsync({ id: i.id, estado: "aceptada" });
    } catch (e) {
      return (e as Error).message;
    }
    return null;
  }

  function cargarPlantilla(c: CargaPlantilla) {
    if (drafts.length > 0 && !window.confirm("Esto reemplaza las actividades nuevas que ya pusiste en el borrador. ¿Seguimos?")) return;
    setDrafts(c.drafts.map(conNivel));
    setBorrador({ cambios: c.cambios, aviso: c.aviso, plantillaId: c.plantillaId, iaId: c.iaId });
  }
  async function descartarBorrador() {
    setDrafts([]);
    setBorrador(null);
    await supabase.from("semanas_borrador").delete().eq("patient_id", patientId);
  }
  async function aprobar() {
    setAprobando(true);
    setError("");
    const { error: e } = await supabase.rpc("aprobar_cuenta", { p_patient_id: patientId });
    setAprobando(false);
    if (e) {
      setError(e.message);
      return;
    }
    // Avisarle a la familia (correo, WhatsApp o la app). Si falla, la
    // aprobación ya quedó: lo verá al entrar.
    void callAdminAccounts("notify_cuenta_aprobada", { patientId }).catch(() => {});
    onAprobada();
  }

  const planId = target.kind === "plan" ? target.plan.id : null;
  const { data: existing } = useQuery({
    queryKey: ["planner-plan-tasks", planId],
    queryFn: async () => {
      const { data, error: tasksError } = await supabase.from("plan_tasks").select("id, plan_id, dia, hora, titulo, estado, media_resource_id").eq("plan_id", planId!);
      if (tasksError) throw tasksError;
      return data as ExistingTask[];
    },
    enabled: !!planId,
  });
  const existentes = useMemo(() => (planId ? (existing ?? []) : []), [planId, existing]);

  function elegir(t: Target) {
    setTarget(t);
    setDrafts([]);
    setError("");
    setEditado(false);
    setIa({ estado: "idle" });
    setMensaje(
      t.kind === "plan" && new Date(t.plan.publish_at).getTime() <= now
        ? `¡Hola! Agregamos actividades a la semana de ${nombre}. Ya las pueden ver en la app.`
        : isFirstAssignment
          ? mensaje
          : `¡Hola! Ya está lista la semana de ${nombre}, con actividades pensadas para sus gustos. Cualquier duda, escribinos por WhatsApp.`,
    );
  }

  async function quitar(taskId: string) {
    // ¿La familia ya la veía? Semana en curso, sin hacer y de hoy en adelante.
    const tarea = existentes.find((t) => t.id === taskId);
    const fecha = days.find((d) => d.dia === tarea?.dia)?.date;
    const quitadaVisible =
      target.kind === "plan" &&
      new Date(target.plan.publish_at).getTime() <= Date.now() &&
      (tarea?.estado === "pendiente" || tarea?.estado === "futuro") &&
      !!fecha &&
      fecha.getTime() >= new Date().setHours(0, 0, 0, 0);
    setQuitando(taskId);
    const { error: rpcError } = await supabase.rpc("quitar_tarea_plan", { p_task_id: taskId });
    setQuitando(null);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["planner-plan-tasks", planId] });
    queryClient.invalidateQueries({ queryKey: ["seguimiento-tasks", patientId] });
    // Los teléfonos de la familia dejan de avisar esa actividad.
    avisarCambioSemana(patientId, { quitadas: [taskId], visibles: quitadaVisible ? 1 : 0 });
  }

  const validDias = new Set(days.map((d) => d.dia));
  const draftsInWeek = drafts.filter((d) => validDias.has(d.dia));
  const countByDia = new Map<string, number>();
  for (const t of [...existentes, ...draftsInWeek]) countByDia.set(t.dia, (countByDia.get(t.dia) ?? 0) + 1);
  const diasVacios = days.filter((d) => !countByDia.get(d.dia));

  const choques = useMemo(() => {
    const seen = new Map<string, number>();
    for (const t of [...existentes, ...draftsInWeek]) {
      if (!t.hora) continue;
      const k = `${t.dia} ${t.hora}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    return [...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k);
  }, [existentes, draftsInWeek]);

  // Recursos interactivos (para marcarlos en el calendario).
  const { data: catalogo } = useCatalogo();
  const interactivos = useMemo(() => new Set((catalogo ?? []).filter((r) => esInteractivo(r.extras)).map((r) => r.id)), [catalogo]);

  // Juegos: nivel propuesto para esta persona (lo que eligió la clínica en
  // esta sesión, la última vez que se le asignó, o su etapa) y sugerencias
  // de subir o bajar según cómo le resultó.
  const historialJuegos = useHistorialJuegos(patientId);
  const [preferidos, setPreferidos] = useState<Record<string, Nivel>>({});
  const juegoPorId = useMemo(() => new Map((catalogo ?? []).filter((r) => r.extras?.modo === "interactiva").map((r) => [r.id, r])), [catalogo]);
  function nivelPara(resourceId: string, delRecurso: Nivel) {
    const pref = preferidos[resourceId];
    return pref ? { nivel: pref, origen: "elegido" as const } : historialJuegos.nivelPara(resourceId, delRecurso);
  }
  // Juegos sin nivel (p. ej. de una plantilla «según el perfil»): el propuesto.
  function conNivel(d: DraftTask): DraftTask {
    if (!d.mediaResourceId || d.nivelInteractivo) return d;
    const r = juegoPorId.get(d.mediaResourceId);
    if (!r || r.extras?.modo !== "interactiva") return d;
    return { ...d, nivelInteractivo: nivelPara(r.id, nivelDe(r.extras)).nivel };
  }
  function cambiarNivelDraft(key: string, nivel: Nivel) {
    setDrafts((prev) => prev.map((p) => (p.key === key ? { ...p, nivelInteractivo: nivel } : p)));
  }
  function aplicarSugerencia(resourceId: string, nivel: Nivel) {
    setPreferidos((p) => ({ ...p, [resourceId]: nivel }));
    setDrafts((prev) => prev.map((p) => (p.mediaResourceId === resourceId ? { ...p, nivelInteractivo: nivel } : p)));
  }

  function cellItems(dia: string, hour: number | null) {
    return {
      existing: existentes.filter((t) => t.dia === dia && enFila(t.hora, hour)),
      drafts: draftsInWeek.filter((t) => t.dia === dia && enFila(t.hora, hour)),
    };
  }

  function upsertDraft(task: DraftTask) {
    setDrafts((prev) => (prev.some((p) => p.key === task.key) ? prev.map((p) => (p.key === task.key ? task : p)) : [...prev, task]));
    setEditor(null);
  }

  const visibleDesde = publishDate.getTime() > now ? publishDate : null;

  // Pide a la IA el mensaje para la familia (solo semanas nuevas). `forzar`:
  // el botón «Sugerir otro», aunque el texto se haya editado.
  async function sugerirMensaje(forzar = false) {
    if (target.kind !== "nueva" || draftsInWeek.length === 0 || (editado && !forzar)) return;
    setIa({ estado: "cargando" });
    const mes = (d: Date) => d.toLocaleDateString("es-CR", { month: "long" });
    const a = days[0].date;
    const b = days[days.length - 1].date;
    const semana = mes(a) === mes(b) ? `${a.getDate()} al ${b.getDate()} de ${mes(b)}` : `${a.getDate()} de ${mes(a)} al ${b.getDate()} de ${mes(b)}`;
    try {
      const { data, error: e } = await supabase.functions.invoke<{ mensaje: string | null; motivo: string | null }>("mensaje-semana", {
        body: {
          patientId,
          primeraVez: isFirstAssignment,
          semana,
          actividades: draftsInWeek.map((t) => ({ titulo: t.titulo, dia: t.dia, area: t.modulo ? moduloLabel[t.modulo] : null })),
        },
      });
      if (e || !data) throw e ?? new Error("sin respuesta");
      if (data.mensaje) {
        setMensaje(data.mensaje);
        setEditado(false);
        setIa({ estado: "ok" });
      } else {
        setIa({
          estado: "sin_ia",
          nota: data.motivo === "sin_consentimiento" ? "La familia no autorizó el uso de IA: el mensaje es el de siempre." : "La IA no pudo redactarlo esta vez: quedó el mensaje de siempre.",
        });
      }
    } catch {
      setIa({ estado: "error", nota: "La IA no respondió: quedó el mensaje de siempre." });
    }
  }

  // Automático: al cambiar las actividades de una semana nueva (con una
  // pausa, para no pedirlo por cada actividad que se agrega).
  const firmaSemana = draftsInWeek.map((t) => `${t.dia}|${t.titulo}`).join(";");
  useEffect(() => {
    if (target.kind !== "nueva" || !firmaSemana || editado) return;
    const t = window.setTimeout(() => sugerirMensaje(), 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmaSemana, target.kind]);
  const fechaLarga = (d: Date) => d.toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" });

  async function publish() {
    setError("");
    if (!aprobada) {
      setError("Primero aprobá la cuenta: solo las cuentas aprobadas reciben recursos de la clínica.");
      return;
    }
    if (draftsInWeek.length === 0) {
      setError("Agregá al menos una actividad al calendario.");
      return;
    }
    const conMensaje = target.kind === "nueva" || avisar;
    if (conMensaje && !mensaje.trim()) {
      setError("Escribí el mensaje para la familia: es lo que reciben por correo y WhatsApp.");
      return;
    }
    setSaving(true);
    const payload = draftsInWeek.map(conNivel).map((t) => {
      const task: Record<string, unknown> = {
        dia: t.dia,
        is_today: t.dia === days[0].dia,
        hora: t.hora || null,
        titulo: t.titulo,
        tipo: t.tipo,
        duracion: t.duracion || null,
        detalle: t.detalle || null,
        precaucion: t.precaucion || null,
      };
      if (t.pasos.trim()) task.pasos = t.pasos.split("\n").map((p) => p.trim()).filter(Boolean);
      if (t.porQue.trim()) task.por_que = t.porQue.trim();
      if (t.notaClinica.trim()) task.nota_clinica = t.notaClinica.trim();
      if (t.mediaResourceId) task.media_resource_id = t.mediaResourceId;
      if (t.indicacionIndividual?.trim()) task.indicacion_individual = t.indicacionIndividual.trim();
      if (t.dobleTarea) task.doble_tarea = true;
      if (t.nivelInteractivo) task.nivel_interactivo = t.nivelInteractivo;
      return task;
    });

    // Semana existente → se suma a ese plan. Semana nueva → plan nuevo; en
    // la primera asignación el mensaje también es la tarjeta de bienvenida.
    const { error: rpcError } =
      target.kind === "plan"
        ? await supabase.rpc("agregar_tareas_plan", { p_plan_id: target.plan.id, p_tasks: payload })
        : await supabase.rpc("assign_initial_plan", {
            p_patient_id: patientId,
            p_tasks: payload,
            p_vista_completa: hasFamiliar ? null : vistaCompleta,
            p_publish_at: target.date.toISOString(),
            p_mensaje_bienvenida: isFirstAssignment ? mensaje.trim() : null,
          });
    if (rpcError) {
      setSaving(false);
      setError("No pudimos publicar. Probá de nuevo.");
      return;
    }
    let canales = "";
    // Semana en curso sin mensaje: los teléfonos se enteran igual («Cambió
    // la semana») y reprograman sus avisos. Una semana que todavía no
    // empezó llega con su aviso de semana nueva.
    if (target.kind === "plan" && !conMensaje && new Date(target.plan.publish_at).getTime() <= Date.now()) avisarCambioSemana(patientId, { agregadas: draftsInWeek.length });
    if (conMensaje) {
      if (isFirstAssignment) canales = "la app";
      try {
        const res = (await callAdminAccounts("notify_plan_assigned", { patientId, mensaje: mensaje.trim(), primeraVez: isFirstAssignment })) as {
          canales?: string[];
        };
        if (res.canales?.length) canales = res.canales.join(", ");
      } catch {
        // already published; the welcome card in the app is the fallback
      }
    }
    queryClient.invalidateQueries({ queryKey: ["patient-plans", patientId] });
    queryClient.invalidateQueries({ queryKey: ["planner-plan-tasks", planId] });
    await supabase.from("semanas_borrador").delete().eq("patient_id", patientId);
    queryClient.setQueryData(["semana-borrador", patientId], null);
    setBorrador(null);
    setSaving(false);
    const cuando = visibleDesde ? ` La familia lo verá desde el ${fechaLarga(visibleDesde)}.` : " La familia ya lo puede ver.";
    const aviso = canales ? ` Se le avisó por ${canales}.` : "";
    onPublished(
      isFirstAssignment
        ? `${patientNombre} fue aceptado y su plan está publicado.${cuando}${aviso}`
        : target.kind === "plan"
          ? `Se agregaron ${draftsInWeek.length} ${draftsInWeek.length === 1 ? "actividad" : "actividades"} a la semana de ${patientNombre}.${cuando}${aviso}`
          : `Semana publicada para ${patientNombre}.${cuando}${aviso}`,
    );
  }

  const opciones: { key: string; label: string; detalle: string; target: Target }[] = [
    ...vigentes.map((p) => {
      const enCurso = new Date(p.publish_at).getTime() <= now;
      return { key: p.id, label: enCurso ? "Esta semana" : "Próxima", detalle: formatWeekRange(weekDays(new Date(p.publish_at))), target: { kind: "plan", plan: p } as Target };
    }),
    ...(isFirstAssignment
      ? []
      : [
          ...(sinSemanaHoy
            ? [{ key: "hoy", label: "Esta semana, desde hoy", detalle: formatWeekRange(weekDays(hoy0)), target: { kind: "nueva", date: hoy0 } as Target }]
            : []),
          { key: "nueva", label: "+ Próxima semana", detalle: formatWeekRange(weekDays(proximoDomingo)), target: { kind: "nueva", date: proximoDomingo } as Target },
        ]),
  ];
  const activa =
    target.kind === "plan" ? target.plan.id : sinSemanaHoy && toDateInputValue(target.date) === toDateInputValue(hoy0) ? "hoy" : "nueva";

  // Las plantillas van de domingo (0) a sábado (6).
  const nombreDia = (i: number) => DIAS[i] ?? `Día ${i + 1}`;
  return (
    <div className="grid gap-5">
      {!aprobada && (
        <section className="rounded-3xl border-[1.5px] border-mostaza-vital bg-fila-calida p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="m-0 text-[16px] font-bold text-tinta">Esta cuenta todavía no está aprobada</p>
            <p className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
              Podés armar el borrador, pero para publicar hay que aprobarla. Al aprobar empieza su semana gratis.
            </p>
          </div>
          <Button dense onClick={aprobar} disabled={aprobando}>
            {aprobando ? "Aprobando…" : "Aprobar cuenta"}
          </Button>
        </section>
      )}

      <CuidadorCargado patientId={patientId} />

      <DesdePlantilla patientId={patientId} days={days} onCargar={cargarPlantilla} />

      <SugerenciasNivel
        sugerencias={historialJuegos.sugerencias.filter((sg) => preferidos[sg.resourceId] !== sg.nivel && juegoPorId.has(sg.resourceId))}
        titulo={(id) => juegoPorId.get(id)?.titulo ?? "Juego"}
        onAplicar={aplicarSugerencia}
      />

      <AjustesDeNivel patientId={patientId} />

      {(borrador || (itemsRev ?? []).length > 0 || (estadoRev && estadoRev.estado !== "sin_revisar")) && (
        <section className="rounded-3xl bg-white border-[1.5px] border-verde-serenidad p-5 sm:p-6 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="m-0 text-[12px] tracking-[0.14em] uppercase font-semibold text-verde-profundo">Borrador · sin publicar</p>
              <h3 className="m-0 mt-0.5 text-[17px] font-bold">
                {borrador?.iaId
                  ? borrador.cambios.length
                    ? `La IA propuso ${borrador.cambios.length} ${borrador.cambios.length === 1 ? "cambio" : "cambios"}`
                    : "La IA no propuso cambios"
                  : borrador?.plantillaId
                    ? "Copiado de la plantilla"
                    : "Semana en preparación"}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <EstadoRevisionChip estado={estadoRev} />
              <Button
                dense
                variant="secondary"
                onClick={async () => {
                  await asegurarBorrador();
                  setPedirRevision(true);
                }}
              >
                Pedir revisión
              </Button>
              {borrador && (
                <button type="button" onClick={descartarBorrador} className="min-h-9 px-3 bg-transparent border-0 text-[13.5px] text-alerta-texto cursor-pointer">
                  Descartar borrador
                </button>
              )}
            </div>
          </div>
          {borrador?.aviso && <p className="m-0 rounded-2xl bg-aviso/70 px-4 py-2.5 text-[14px] text-aviso-texto">{borrador.aviso}</p>}
          {avisoRev && <p className="m-0 rounded-2xl bg-verde-tenue px-4 py-2.5 text-[14px] text-verde-profundo">{avisoRev}</p>}
          <PanelRevision
            objeto="borrador"
            objetoId={patientId}
            modo="duena"
            onAceptar={aceptarSugerencia}
            arriba={
              borrador && borrador.cambios.length > 0 ? (
                <div className="grid gap-2">
                  <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.12em] text-tinta-tenue">Cambios de la IA · ya aplicados</p>
                  <ul className="list-none m-0 p-0 grid gap-2">
                    {borrador.cambios.map((c, i) => (
                      <li key={i} className="rounded-2xl border border-borde bg-white px-3 py-2.5 text-[13.5px] leading-relaxed">
                        <span className="flex items-center gap-2 text-[12.5px] text-tinta-tenue">
                          <span aria-hidden="true" className="w-6 h-6 rounded-full bg-verde-serenidad text-white text-[14px] font-bold inline-flex items-center justify-center">IA</span>
                          Sugerencia de la IA
                          {c.obligatorio && <span className="rounded-full bg-riesgo px-2 py-0.5 text-[14px] font-semibold text-riesgo-texto">por seguridad</span>}
                        </span>
                        <span className="mt-1.5 grid gap-0.5 rounded-xl bg-campo px-2.5 py-2">
                          {c.tipo === "reemplazar" ? (
                            <>
                              <span className="text-tinta-tenue line-through">{c.quitado}</span>
                              <span className="font-semibold text-tinta">
                                {c.puesto} ({nombreDia(c.diaA)})
                              </span>
                            </>
                          ) : (
                            <span className="font-semibold text-tinta">
                              {c.quitado}: {nombreDia(c.diaDe)} → {nombreDia(c.diaA)}
                            </span>
                          )}
                        </span>
                        <span className="block mt-1 text-tinta-suave">{c.justificacion}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : undefined
            }
          />
          <p className="m-0 text-[13px] text-tinta-tenue">Revisá y ajustá en el calendario. Nada llega a la familia hasta que publiques.</p>
        </section>
      )}

      {/* Semana */}
      <section className="bg-white border border-borde rounded-3xl p-5 sm:p-6 grid gap-4">
        {sinSemanaHoy && (
          <p className="m-0 rounded-2xl bg-alerta border border-alerta-borde px-4 py-3 text-[14px] leading-relaxed text-alerta-texto">
            <strong>{patientNombre.split(" ")[0]} no tiene semana en curso:</strong> hoy no tiene actividades. Conviene publicar desde hoy.
          </p>
        )}
        {opciones.length > 1 && (
          <div role="tablist" aria-label="Semana" className="flex flex-wrap gap-2">
            {opciones.map((o) => (
              <button
                key={o.key}
                type="button"
                role="tab"
                aria-selected={activa === o.key}
                onClick={() => elegir(o.target)}
                className={`text-left rounded-2xl border-[1.5px] px-4 py-2.5 cursor-pointer font-sans ${
                  activa === o.key ? "border-verde-serenidad bg-verde-tenue" : "border-borde bg-white hover:border-verde-serenidad"
                }`}
              >
                <span className="block text-[13.5px] font-semibold text-tinta">{o.label}</span>
                <span className="block text-[12px] text-tinta-tenue">{o.detalle}</span>
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 mb-1 text-[12px] tracking-[0.14em] uppercase text-tinta-tenue font-semibold">
              {isFirstAssignment ? "Primera semana" : target.kind === "plan" ? "Semana publicada: agregá o quitá actividades" : "Semana nueva"}
            </p>
            <h3 className="font-serif font-normal text-[24px] m-0">{formatWeekRange(days)}</h3>
            <p className="m-0 mt-1 text-[13.5px] text-tinta-tenue">
              {visibleDesde ? `La familia la ve desde el ${fechaLarga(visibleDesde)}.` : target.kind === "plan" ? "La familia ya la está viendo." : "La familia la ve apenas la publiqués."}
              {days.length < 7 && ` Cubre de ${days[0].dia.toLowerCase()} a ${days[days.length - 1].dia.toLowerCase()} (los planes van de domingo a domingo).`}
            </p>
          </div>
          {target.kind === "nueva" && (
            <label className="grid gap-1.5 text-[13px] font-semibold text-tinta-suave">
              Se publica el
              <input
                type="date"
                value={toDateInputValue(target.date)}
                min={toDateInputValue(new Date())}
                onChange={(e) => e.target.value && setTarget({ kind: "nueva", date: fromDateInputValue(e.target.value) })}
                className="min-h-11 px-3 rounded-xl border-[1.5px] border-borde-campo bg-white font-sans text-[14.5px] text-tinta"
              />
            </label>
          )}
        </div>
      </section>

      {/* Calendario */}
      <section className="bg-white border border-borde rounded-3xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-borde-suave">
          <p className="m-0 text-[14px] text-tinta-suave">
            {existentes.length > 0 && (
              <>
                <strong className="text-tinta">{existentes.length}</strong> publicadas ·{" "}
              </>
            )}
            <strong className="text-tinta">{draftsInWeek.length}</strong> nuevas ·{" "}
            <strong className="text-tinta">{days.length - diasVacios.length}</strong> de {days.length} días con actividades
          </p>
          <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-tinta-tenue">
            {/* Agregar, visible (en el calendario el «+» aparece al pasar el
                mouse por una celda, y en tablet no hay mouse). */}
            <button
              type="button"
              onClick={() => {
                const hoyDia = days.find((d) => toDateInputValue(d.date) === toDateInputValue(new Date()))?.dia;
                setEditor({ mode: "new", dia: hoyDia ?? days[0].dia, hora: "" });
              }}
              className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full border-0 bg-verde-profundo text-white text-[14px] font-semibold cursor-pointer hover:bg-tinta"
            >
              + Agregar actividad
            </button>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-verde-serenidad" /> En este plan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-beige-serenidad border border-borde" /> Ya publicada
            </span>
          </div>
        </div>

        {existentes.length === 0 && draftsInWeek.length === 0 && (
          <p className="m-0 px-5 sm:px-6 py-3 bg-fila-fria border-b border-borde-suave text-[14px] text-tinta">
            Semana vacía: elegí una plantilla arriba, usá <strong>+ Agregar actividad</strong> o tocá una celda del calendario.
          </p>
        )}
        <CalendarioSemana
          columnas={days.map((d) => {
            const hoy = toDateInputValue(d.date) === toDateInputValue(new Date());
            return {
              key: d.dia,
              titulo: `${d.dia}${hoy ? " · hoy" : ""}`,
              detalle: d.date.toLocaleDateString("es-CR", { day: "numeric", month: "short" }),
              resaltado: hoy,
              cantidad: countByDia.get(d.dia) ?? 0,
            };
          })}
          onAgregar={(dia, hour) => setEditor({ mode: "new", dia, hora: hour === null ? "" : `${String(hour).padStart(2, "0")}:00` })}
          celda={(dia, hour) => {
            const items = cellItems(dia, hour);
            const fantasmas = agregadosEn(itemsRev, DIAS.indexOf(dia), (h) => enFila(h, hour));
            return {
              vacia: items.existing.length + items.drafts.length + fantasmas.length === 0,
              contenido: (
                <>
                  {fantasmas.map((i) => (
                    <span key={i.id} className="rounded-lg border-[1.5px] border-dashed border-[#c99a45] bg-mostaza-vital/20 px-2 py-1.5 text-[12px] leading-tight text-[#6e521c]">
                      <span className="block text-[14px] font-bold uppercase tracking-wide">Sugerencia</span>
                      <span className="font-semibold">+ {i.cambio?.op === "agregar" ? i.cambio.hacia.titulo : ""}</span>
                    </span>
                  ))}
                  {items.existing.map((t) => {
                    const editable = t.estado === "pendiente" || t.estado === "futuro";
                    return (
                      <div key={t.id} className="relative rounded-lg bg-beige-serenidad border border-borde px-2 py-1.5 pr-6 text-[12px] leading-tight text-tinta-suave">
                        {t.hora && <span className="block text-[14px] text-tinta-tenue">{formatHora(t.hora)}</span>}
                        {t.media_resource_id && interactivos.has(t.media_resource_id) && <IconoInteractivo className="mr-1 -mt-0.5 text-verde-profundo" />}
                        {t.titulo}
                        {!editable && <span className="block text-[14px] text-[#22663f] mt-0.5">✓ registrada</span>}
                        {editable && (
                          <button
                            type="button"
                            onClick={() => quitar(t.id)}
                            disabled={quitando === t.id}
                            aria-label={`Quitar ${t.titulo}`}
                            title="Quitar del plan"
                            className="absolute top-1 right-1 w-5 h-5 rounded-full text-tinta-tenue hover:bg-white hover:text-alerta-texto cursor-pointer border-none bg-transparent text-[13px] leading-none disabled:opacity-50"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {items.drafts.map((t) => {
                    const juego = !!t.mediaResourceId && interactivos.has(t.mediaResourceId);
                    const m = marcasRev.get(claveAct(DIAS.indexOf(t.dia), t.hora, t.mediaResourceId));
                    const d = m?.cambio ? describirCambio(m.cambio) : null;
                    return (
                      <div key={t.key} className={`relative rounded-lg overflow-visible ${m?.sug ? "bg-[#8a6a2a] text-white outline-[1.5px] outline-dashed outline-[#c99a45] outline-offset-1" : "bg-verde-profundo text-white"}`}>
                        {m && m.sug + m.com > 0 && (
                          <span title={d ? `Sugerencia: ${d.despues}` : "Comentarios"} className="absolute -top-1.5 -right-1.5 z-[1] min-w-[18px] h-[18px] px-1 rounded-full bg-mostaza-vital text-tinta text-[14px] font-bold inline-flex items-center justify-center">
                            {m.sug + m.com}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditor({ mode: "edit", task: t })}
                          className="w-full text-left px-2 py-1.5 text-[12px] leading-tight cursor-pointer border-none bg-transparent text-white hover:bg-verde-profundo font-sans"
                        >
                          {t.hora && <span className="block text-[14px] opacity-80">{formatHora(t.hora)}</span>}
                          <span className="font-semibold">{t.titulo}</span>
                          {d && <span className="block text-[14px] font-semibold text-mostaza-vital">→ {d.despues}</span>}
                          {!juego && t.modulo && <span className="block text-[14px] opacity-80">{moduloLabel[t.modulo]}</span>}
                        </button>
                        {juego && t.nivelInteractivo && (
                          <button
                            type="button"
                            onClick={() => cambiarNivelDraft(t.key, NIVELES[(NIVELES.indexOf(t.nivelInteractivo!) + 1) % NIVELES.length])}
                            title="Tocá para cambiar el nivel"
                            aria-label={`Nivel ${nivelLabel[t.nivelInteractivo]}. Tocá para cambiarlo`}
                            className="w-full flex items-center gap-1 px-2 py-1 border-0 border-t border-white/20 bg-black/10 text-white text-[14px] font-semibold cursor-pointer hover:bg-black/20 font-sans"
                          >
                            <IconoInteractivo /> {nivelLabel[t.nivelInteractivo]}
                            <span aria-hidden="true" className="ml-auto opacity-75">↻</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              ),
            };
          }}
        />

        {(diasVacios.length > 0 || choques.length > 0) && (
          <div className="px-5 sm:px-6 py-4 border-t border-borde-suave grid gap-1.5 bg-campo/60">
            {diasVacios.length > 0 && (
              <p className="m-0 text-[13.5px] text-aviso-texto">
                <strong>Faltan actividades:</strong> {diasVacios.map((d) => d.dia).join(", ")}.
              </p>
            )}
            {choques.length > 0 && (
              <p className="m-0 text-[13.5px] text-alerta-texto">
                <strong>Dos actividades a la misma hora:</strong> {choques.join(" · ")}.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Mensaje + publicar */}
      <section className="bg-white border border-borde rounded-3xl p-5 sm:p-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="grid gap-2">
          {target.kind === "plan" ? (
            <label className="flex items-center gap-2 text-[14px] font-semibold text-tinta cursor-pointer">
              <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
              Avisar a la familia de los cambios
            </label>
          ) : (
            <label htmlFor="mensaje-familia" className="text-[14px] font-semibold text-tinta">
              Mensaje para la familia
            </label>
          )}
          {(target.kind === "nueva" || avisar) && (
          <textarea
            id="mensaje-familia"
            value={mensaje}
            onChange={(e) => {
              setMensaje(e.target.value);
              setEditado(true);
            }}
            rows={4}
            className="w-full rounded-2xl border-[1.5px] border-verde-serenidad bg-verde-tenue px-4 py-3 font-sans text-[14.5px] leading-relaxed text-tinta resize-y"
          />
          )}
          {target.kind === "nueva" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`m-0 text-[12.5px] leading-snug ${ia.estado === "sin_ia" || ia.estado === "error" ? "text-tinta-tenue" : "text-verde-profundo"}`}>
                {ia.estado === "cargando"
                  ? "✦ Redactando con IA…"
                  : ia.estado === "ok"
                    ? "✦ Sugerido con IA a partir de esta semana y de cómo les fue. Revisalo antes de publicar."
                    : ia.estado === "sin_ia" || ia.estado === "error"
                      ? ia.nota
                      : draftsInWeek.length === 0
                        ? "Al agregar actividades, la IA propone un mensaje personalizado."
                        : ""}
              </p>
              <button
                type="button"
                onClick={() => sugerirMensaje(true)}
                disabled={ia.estado === "cargando" || draftsInWeek.length === 0}
                className="min-h-9 px-3.5 rounded-full border-[1.5px] border-verde-profundo bg-white text-[13px] font-semibold text-verde-profundo cursor-pointer hover:bg-verde-tenue disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ✦ {ia.estado === "ok" ? "Sugerir otro" : "Sugerir con IA"}
              </button>
            </div>
          )}
          {(target.kind === "nueva" || avisar) && (
          <div className="flex flex-wrap gap-2">
            {[...(target.kind === "nueva" && isFirstAssignment ? ["Bienvenida en la app"] : []), "Correo", "WhatsApp"].map((c) => (
              <span key={c} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-verde-profundo bg-fila-fria rounded-full px-2.5 py-1">
                ✓ {c}
              </span>
            ))}
          </div>
          )}
          {!hasFamiliar && (
            <label className="flex items-start gap-2.5 mt-2 bg-fila-fria rounded-2xl p-3.5 cursor-pointer">
              <input type="checkbox" checked={vistaCompleta} onChange={(e) => setVistaCompleta(e.target.checked)} className="mt-1" />
              <span className="text-[13.5px] leading-relaxed text-tinta">
                <strong>{patientNombre} no tiene familiar vinculado.</strong> Darle vista completa (ve todo lo que vería un familiar, no solo
                "Hoy").
              </span>
            </label>
          )}
        </div>
        <div className="grid gap-2.5">
          {(estadoRev?.tareas.length || estadoPlantilla?.estado === "revisada" || abiertasRev > 0) ? (
            <div className="rounded-2xl bg-campo border border-borde-suave px-3.5 py-3 grid gap-1.5 text-[13px]">
              <p className="m-0 text-[14px] font-semibold uppercase tracking-[0.12em] text-tinta-tenue">Revisión</p>
              {estadoPlantilla?.estado === "revisada" && <p className="m-0 text-tinta">✓ Plantilla revisada</p>}
              {(estadoRev?.tareas ?? []).map((t) => (
                <p key={t.id} className="m-0 flex justify-between gap-2 text-tinta">
                  <span className="min-w-0 truncate">{t.area ?? t.revisor}</span>
                  <span className={t.resultado === "aprobado" && !t.desactualizada ? "font-semibold text-verde-profundo" : "text-tinta-tenue"}>
                    {t.estado === "resuelta" ? (t.resultado === "aprobado" ? (t.desactualizada ? "aprobó antes de cambios" : "✓ aprobó") : "respondió") : "pendiente"}
                  </span>
                </p>
              ))}
              {abiertasRev > 0 && <p className="m-0 font-semibold text-[#6e521c]">{abiertasRev} {abiertasRev === 1 ? "sugerencia sin decidir" : "sugerencias sin decidir"}</p>}
              <p className="m-0 text-[12px] text-tinta-tenue">Podés publicar igual.</p>
            </div>
          ) : null}
          {error && <p className="m-0 text-[14px] text-alerta-texto">{error}</p>}
          <Button variant="ink" fullWidth onClick={publish} disabled={saving || !aprobada || draftsInWeek.length === 0}>
            {saving ? "Publicando…" : isFirstAssignment ? "Aprobar y publicar plan" : target.kind === "plan" ? "Agregar a esta semana" : "Publicar semana"}
          </Button>
          <p className="m-0 text-[12.5px] leading-relaxed text-tinta-tenue text-center">
            {visibleDesde ? `La familia lo ve desde el ${fechaLarga(visibleDesde)}.` : "La familia lo ve de inmediato."}
          </p>
        </div>
      </section>

      {pedirRevision && (
        <NuevaTareaModal
          contexto={{ tipo: "revisar_borrador", patientId, patientNombre, areas: areasDeModulos(drafts.map((d) => d.modulo)) }}
          onClose={() => setPedirRevision(false)}
          onCreada={(m) => {
            setPedirRevision(false);
            setAvisoRev(m);
            queryClient.invalidateQueries({ queryKey: ["estado-revision"] });
          }}
        />
      )}
      {editor && (
        <TaskEditorModal
          days={days}
          patientId={patientId}
          // Recursos ya en la semana (para la rotación), sin la tarea que se edita.
          recursosSemana={[
            ...existentes.map((t) => t.media_resource_id),
            ...draftsInWeek.filter((d) => editor.mode !== "edit" || d.key !== editor.task.key).map((d) => d.mediaResourceId),
          ].filter((x): x is string => !!x)}
          initial={editor.mode === "edit" ? editor.task : { dia: editor.dia, hora: editor.hora }}
          nivelPara={nivelPara}
          onSave={upsertDraft}
          onDelete={
            editor.mode === "edit"
              ? () => {
                  setDrafts((prev) => prev.filter((p) => p.key !== editor.task.key));
                  setEditor(null);
                }
              : undefined
          }
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}

// «¿Cómo estás vos?» con carga alta este mes: pedir una semana más liviana.
function CuidadorCargado({ patientId }: { patientId: string }) {
  const { data } = useChequeosClinica();
  const c = (data ?? []).find((x) => x.patient_id === patientId && x.carga === "alta");
  if (!c) return null;
  const resumen = resumenChequeo(c.respuestas);
  return (
    <section role="note" className="rounded-3xl border-[1.5px] border-mostaza-vital bg-fila-calida p-5 sm:p-6">
      <p className="m-0 text-[16px] font-bold text-tinta">{c.cuidador ? `${c.cuidador.split(" ")[0]} está` : "Quien cuida está"} con mucha carga este mes</p>
      <p className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
        {resumen ? `Contó: ${resumen}. ` : ""}Conviene una semana más liviana: menos actividades por día y más de las que se hacen sin ayuda. Si usás la IA con una plantilla, ya lo tiene en cuenta.
      </p>
    </section>
  );
}

// Actividades que le resultaron difíciles (o fáciles) las dos últimas veces,
// también las que no son juegos: para cambiarlas por otra o darle más apoyo.
function AjustesDeNivel({ patientId }: { patientId: string }) {
  const { data } = usePendientesClinicos();
  const textos = (data ?? []).find((p) => p.patient_id === patientId)?.motivos.filter((m) => m.tipo === "nivel").map((m) => m.texto) ?? [];
  if (textos.length === 0) return null;
  return (
    <section role="note" className="rounded-3xl border border-borde bg-white p-5 sm:p-6">
      <p className="m-0 text-[16px] font-bold text-tinta">Según cómo le resultaron</p>
      {textos.map((t) => (
        <p key={t} className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
          {t} Si no es un juego con niveles, cambiala por una más sencilla o con más apoyo (o más retadora).
        </p>
      ))}
    </section>
  );
}
