import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { mensajePrimeraSemana, mensajeSemana, tareasParaPublicar } from "../../../lib/publicarSemana";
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
import { usePendientesClinicos } from "../../../lib/valoracionesClinicas";
import type { CambioVisible } from "../../../lib/plantillas";
import { PanelRevision } from "../../revision/PanelRevision";
import { EstadoRevisionChip } from "../../revision/EstadoRevision";
import { NuevaTareaModal } from "../tareas/NuevaTareaModal";
import { agregadosEn, areasDeModulos, claveAct, describirCambio, marcasPorActividad, useDecidirItem, useEstadoRevision, useItemsRevision, type ItemRevision } from "../../../lib/revisiones";
import { aplicarEnBorrador } from "../../../lib/aplicarRevision";
import { usePerfilRecursos } from "../../../lib/usePerfilRecursos";
import { evaluarAsignacion, gruposDeLaSemana } from "../../../lib/reglasRecursos";
import { useBorradorDe, useSemanaPreparada } from "../../../lib/useSemanaPreparada";
import type { SemanaPreparada } from "../../../lib/prepararSemana";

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

// Los tres pasos: se puede ir a cualquiera, en cualquier orden.
type Paso = 1 | 2 | 3;
const PASOS: { n: Paso; titulo: string; corto: string }[] = [
  { n: 1, titulo: "Qué semana", corto: "Semana" },
  { n: 2, titulo: "Actividades", corto: "Actividades" },
  { n: 3, titulo: "Mensaje y publicar", corto: "Mensaje" },
];

// Cómo ver la semana: se recuerda en este equipo.
type Vista = "dia" | "calendario";
const CLAVE_VISTA = "planificador-vista";
function vistaGuardada(): Vista {
  try {
    return localStorage.getItem(CLAVE_VISTA) === "calendario" ? "calendario" : "dia";
  } catch {
    return "dia";
  }
}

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
  const [mensaje, setMensaje] = useState(isFirstAssignment ? mensajePrimeraSemana(nombre) : mensajeSemana(nombre));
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
  const [paso, setPaso] = useState<Paso>(1);
  const [inicio, setInicio] = useState<"ia" | "plantilla" | null>(null);
  const [otraFecha, setOtraFecha] = useState(false);
  const [vista, setVista] = useState<Vista>(vistaGuardada);
  const cuerpoRef = useRef<HTMLElement>(null);
  function irA(p: Paso) {
    setPaso(p);
    setError("");
    // El paso nuevo se lee desde su título, no desde donde quedó la pantalla.
    window.requestAnimationFrame(() => {
      cuerpoRef.current?.scrollIntoView({ block: "start" });
      cuerpoRef.current?.querySelector<HTMLElement>("[data-paso]")?.focus({ preventScroll: true });
    });
  }
  function cambiarVista(v: Vista) {
    setVista(v);
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      // sin almacenamiento: vale para esta visita
    }
  }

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
    // Lo que estaba a medias se retoma donde quedó: en las actividades.
    if ((borradorGuardado.tareas ?? []).length > 0) setPaso(2);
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
    irA(2);
  }
  // La próxima semana ya preparada, o la anterior repetida.
  const preparada = useSemanaPreparada(patientId, plans, days);
  const borradorDe = useBorradorDe();
  function cargarPreparada(s: SemanaPreparada) {
    cargarPlantilla({
      drafts: borradorDe(s),
      cambios: s.cambios.map((c) => ({ tipo: "reemplazar" as const, quitado: c.quitado, puesto: c.puesto, diaDe: -1, diaA: -1, justificacion: c.motivo, obligatorio: false })),
      aviso: null,
      plantillaId: null,
      iaId: null,
    });
  }
  async function descartarBorrador() {
    if (!window.confirm("Se borran las actividades nuevas que todavía no publicaste. ¿Seguimos?")) return;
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
    if (draftsInWeek.length > 0 && !window.confirm("Al cambiar de semana se borran las actividades nuevas que todavía no publicaste. ¿Seguimos?")) return;
    setOtraFecha(false);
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
          nota: data.motivo === "sin_consentimiento" ? "La familia no autorizó la IA: queda el mensaje de siempre." : "Sin respuesta de la IA: queda el mensaje de siempre.",
        });
      }
    } catch {
      setIa({ estado: "error", nota: "Sin respuesta de la IA: queda el mensaje de siempre." });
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
      setError("Primero aprobá la cuenta.");
      return;
    }
    if (draftsInWeek.length === 0) {
      setError("Agregá al menos una actividad.");
      return;
    }
    const conMensaje = target.kind === "nueva" || avisar;
    if (conMensaje && !mensaje.trim()) {
      setError("Escribí el mensaje para la familia.");
      return;
    }
    setSaving(true);
    const payload = tareasParaPublicar(draftsInWeek.map(conNivel), days);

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

  const nombreDia = (i: number) => DIAS[i] ?? `Día ${i + 1}`;
  const total = existentes.length + draftsInWeek.length;
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  const publicada = target.kind === "plan";
  const hayRevision = !!borrador || (itemsRev ?? []).length > 0 || (!!estadoRev && estadoRev.estado !== "sin_revisar");
  const textoPublicar = saving ? "Publicando…" : isFirstAssignment ? "Aprobar y publicar plan" : publicada ? "Agregar a esta semana" : "Publicar semana";
  const agregarHoy = () => {
    const hoyDia = days.find((d) => toDateInputValue(d.date) === toDateInputValue(new Date()))?.dia;
    setEditor({ mode: "new", dia: hoyDia ?? days[0].dia, hora: "" });
  };

  // Las mismas tarjetas en las dos vistas de la semana.
  const tarjetaSugerida = (i: ItemRevision) => (
    <span key={i.id} className="block rounded-lg border-[1.5px] border-dashed border-[#c99a45] bg-mostaza-vital/20 px-2 py-1.5 text-nota leading-tight text-[#6e521c]">
      <span className="block font-bold">Sugerencia</span>
      <span className="font-semibold">+ {i.cambio?.op === "agregar" ? i.cambio.hacia.titulo : ""}</span>
    </span>
  );
  const tarjetaPublicada = (t: ExistingTask) => {
    const editable = t.estado === "pendiente" || t.estado === "futuro";
    return (
      <div key={t.id} className="relative rounded-lg bg-beige-serenidad border border-borde px-2 py-1.5 pr-7 text-nota leading-tight text-tinta-suave">
        {t.hora && <span className="block text-nota text-tinta-tenue">{formatHora(t.hora)}</span>}
        {t.media_resource_id && interactivos.has(t.media_resource_id) && <IconoInteractivo className="mr-1 -mt-0.5 text-verde-profundo" />}
        {t.titulo}
        {!editable && <span className="block text-nota text-[#22663f] mt-0.5">✓ registrada</span>}
        {editable && (
          <button
            type="button"
            onClick={() => quitar(t.id)}
            disabled={quitando === t.id}
            aria-label={`Quitar ${t.titulo}`}
            title="Quitar del plan"
            className="absolute top-0.5 right-0.5 w-7 h-7 rounded-full text-tinta-tenue hover:bg-white hover:text-alerta-texto cursor-pointer border-none bg-transparent text-[13px] leading-none disabled:opacity-50"
          >
            ×
          </button>
        )}
      </div>
    );
  };
  const tarjetaNueva = (t: DraftTask, clara: boolean) => {
    const juego = !!t.mediaResourceId && interactivos.has(t.mediaResourceId);
    const m = marcasRev.get(claveAct(DIAS.indexOf(t.dia), t.hora, t.mediaResourceId));
    const d = m?.cambio ? describirCambio(m.cambio) : null;
    return (
      <div key={t.key} className={`relative rounded-lg overflow-visible ${m?.sug ? "bg-[#8a6a2a] text-white outline-[1.5px] outline-dashed outline-[#c99a45] outline-offset-1" : clara ? "bg-seccion-fria text-tinta" : "bg-verde-profundo text-white"}`}>
        {m && m.sug + m.com > 0 && (
          <span title={d ? `Sugerencia: ${d.despues}` : "Comentarios"} className="absolute -top-1.5 -right-1.5 z-[1] min-w-[18px] h-[18px] px-1 rounded-full bg-mostaza-vital text-tinta text-nota font-bold inline-flex items-center justify-center">
            {m.sug + m.com}
          </span>
        )}
        <button
          type="button"
          onClick={() => setEditor({ mode: "edit", task: t })}
          className={`w-full min-h-11 text-left rounded-lg cursor-pointer border-none bg-transparent font-sans text-inherit ${clara ? "px-2 py-2 text-base leading-snug break-words" : "px-2 py-1.5 text-nota leading-tight"}`}
        >
          {t.hora && <span className="block text-nota">{formatHora(t.hora)}</span>}
          <span className="font-semibold">{t.titulo}</span>
          {d && <span className="block text-nota font-semibold text-mostaza-vital">→ {d.despues}</span>}
          {!juego && t.modulo && <span className="block text-nota break-words hyphens-auto">{moduloLabel[t.modulo]}</span>}
        </button>
        {juego && t.nivelInteractivo && (
          <button
            type="button"
            onClick={() => cambiarNivelDraft(t.key, NIVELES[(NIVELES.indexOf(t.nivelInteractivo!) + 1) % NIVELES.length])}
            title="Tocá para cambiar el nivel"
            aria-label={`Nivel ${nivelLabel[t.nivelInteractivo]}. Tocá para cambiarlo`}
            className={`w-full min-h-8 flex items-center gap-1 px-2 py-1 border-0 border-t text-inherit text-nota font-semibold cursor-pointer font-sans ${clara && !m?.sug ? "border-white bg-white/50 hover:bg-white" : "border-white/20 bg-black/10 hover:bg-black/20"}`}
          >
            <IconoInteractivo /> {nivelLabel[t.nivelInteractivo]}
            <span aria-hidden="true" className="ml-auto opacity-75">↻</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="grid gap-5">
      {!aprobada && (
        <section className="rounded-3xl border-[1.5px] border-mostaza-vital bg-fila-calida p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <p className="m-0 text-[16px] font-bold text-tinta">Cuenta sin aprobar</p>
            <p className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
              Aprobala para poder publicar. Ahí empieza su semana gratis.
            </p>
          </div>
          <Button dense onClick={aprobar} disabled={aprobando}>
            {aprobando ? "Aprobando…" : "Aprobar cuenta"}
          </Button>
        </section>
      )}

      <section ref={cuerpoRef} aria-label="Armar la semana" className="scroll-mt-24 min-w-0 rounded-caja border border-borde bg-white">
        <nav aria-label="Pasos para armar la semana" className="flex gap-2 sm:gap-4 px-4 pt-3 sm:px-7">
          {PASOS.map((p) => (
            <button
              key={p.n}
              type="button"
              aria-current={paso === p.n ? "step" : undefined}
              onClick={() => irA(p.n)}
              className={`flex-auto sm:flex-1 min-h-13 border-0 border-b-4 bg-transparent px-0 text-left font-sans text-[15px] sm:text-base whitespace-nowrap cursor-pointer ${
                paso === p.n ? "border-verde-profundo font-bold text-tinta" : "border-borde font-semibold text-tinta-suave hover:text-tinta"
              }`}
            >
              {p.n}. <span className="sm:hidden">{p.corto}</span>
              <span className="hidden sm:inline">{p.titulo}</span>
            </button>
          ))}
        </nav>

        {/* 1 · Qué semana y cómo empezar */}
        {paso === 1 && (
          <div className="grid gap-7 px-4 py-6 sm:px-7">
            {sinSemanaHoy && (
              <p className="m-0 rounded-fila bg-alerta border border-alerta-borde px-4 py-3 text-base leading-relaxed text-alerta-texto">
                <strong>{nombre} no tiene actividades hoy.</strong> Conviene publicar desde hoy.
              </p>
            )}
            <div>
              <TituloPaso>{isFirstAssignment ? "Su primera semana" : "¿Qué semana vas a armar?"}</TituloPaso>
              {opciones.length > 1 ? (
                <div role="group" aria-label="Semana" className="mt-3 grid gap-3 sm:grid-cols-2">
                  {opciones.map((o) => (
                    <Opcion key={o.key} titulo={o.label} detalle={o.detalle} nota={o.target.kind === "plan" ? "Publicada" : "Sin publicar"} elegida={activa === o.key} onClick={() => activa !== o.key && elegir(o.target)} />
                  ))}
                </div>
              ) : (
                <p className="m-0 mt-1 text-lectura text-tinta">{formatWeekRange(days)}</p>
              )}
              <p className="m-0 mt-3 text-base text-tinta-suave">
                {visibleDesde ? `La familia la ve desde el ${fechaLarga(visibleDesde)}.` : publicada ? "La familia ya la está viendo." : "La familia la ve apenas la publiqués."}
                {days.length < 7 && ` Cubre de ${days[0].dia.toLowerCase()} a ${days[days.length - 1].dia.toLowerCase()}.`}
              </p>
              {target.kind === "nueva" &&
                (otraFecha ? (
                  <label className="mt-2 grid gap-1.5 justify-items-start text-base font-semibold text-tinta">
                    Se publica el
                    <input
                      type="date"
                      value={toDateInputValue(target.date)}
                      min={toDateInputValue(new Date())}
                      onChange={(e) => e.target.value && setTarget({ kind: "nueva", date: fromDateInputValue(e.target.value) })}
                      className="min-h-12 px-3 rounded-campo border border-borde-control bg-white font-sans text-base text-tinta"
                    />
                  </label>
                ) : (
                  <Enlace onClick={() => setOtraFecha(true)}>Publicarla otro día</Enlace>
                ))}
            </div>
            <div>
              <h3 className="m-0 font-serif font-normal text-seccion text-tinta">¿Cómo querés empezar?</h3>
              {preparada && preparada.ajustada.tareas.length > 0 && target.kind === "nueva" && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-fila border-2 border-verde-profundo bg-verde-tenue px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="m-0 text-lectura font-bold text-tinta">Ya preparada</p>
                    <p className="m-0 text-base text-tinta">
                      {n(preparada.ajustada.tareas.length, "actividad", "actividades")}
                      {preparada.ajustada.cambios.length > 0 ? `, ${n(preparada.ajustada.cambios.length, "cambio", "cambios")} según cómo le fue.` : ", igual que la anterior."}
                      {preparada.ajustada.sinRegistrar > 0 && ` La anterior tiene ${preparada.ajustada.sinRegistrar} sin registrar.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <Button dense onClick={() => cargarPreparada(preparada.ajustada)}>
                      Usarla
                    </Button>
                    {preparada.ajustada.cambios.length > 0 && <Enlace onClick={() => cargarPreparada(preparada.repetir)}>Repetir la anterior</Enlace>}
                  </div>
                </div>
              )}
              <div className="mt-3 grid gap-3 lg:grid-cols-3">
                <Opcion titulo="Plantilla con IA" detalle={`La IA la ajusta a ${nombre}.`} elegida={inicio === "ia"} onClick={() => setInicio("ia")} />
                <Opcion titulo="Plantilla tal cual" detalle="Se copia completa." elegida={inicio === "plantilla"} onClick={() => setInicio("plantilla")} />
                <Opcion
                  titulo={draftsInWeek.length > 0 ? "Seguir con el borrador" : "Una por una"}
                  detalle={draftsInWeek.length > 0 ? `Ya tiene ${n(draftsInWeek.length, "actividad nueva", "actividades nuevas")}.` : "Elegís cada actividad."}
                  onClick={() => irA(2)}
                />
              </div>
              {inicio && (
                <div className="mt-3">
                  <DesdePlantilla patientId={patientId} days={days} conIA={inicio === "ia"} onCargar={cargarPlantilla} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2 · Las actividades */}
        {paso === 2 && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 py-6">
            <div className="grid gap-5 px-4 sm:px-7">
              <SugerenciasNivel
                sugerencias={historialJuegos.sugerencias.filter((sg) => preferidos[sg.resourceId] !== sg.nivel && juegoPorId.has(sg.resourceId))}
                titulo={(id) => juegoPorId.get(id)?.titulo ?? "Juego"}
                onAplicar={aplicarSugerencia}
              />
              <AjustesDeNivel patientId={patientId} />
              <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
                <div className="min-w-0">
                  <TituloPaso>Semana del {formatWeekRange(days).replace(" – ", " al ")}</TituloPaso>
                  <p className="m-0 text-base text-tinta-suave">
                    {publicada ? "Ya publicada: podés agregar o quitar." : "Tocá una actividad para cambiarla."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div role="group" aria-label="Cómo ver la semana" className="inline-flex rounded-full border border-borde-control bg-white p-0.5">
                    {(["dia", "calendario"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={vista === v}
                        onClick={() => cambiarVista(v)}
                        className={`min-h-11 px-4 rounded-full border-0 font-sans text-base font-semibold cursor-pointer ${vista === v ? "bg-verde-profundo text-white" : "bg-transparent text-tinta-suave hover:text-tinta"}`}
                      >
                        {v === "dia" ? "Por día" : "Calendario"}
                      </button>
                    ))}
                  </div>
                  <Button dense variant="secondary" onClick={agregarHoy}>
                    Agregar actividad
                  </Button>
                </div>
              </div>
              {borrador?.aviso && <p className="m-0 rounded-fila bg-aviso px-4 py-3 text-base text-aviso-texto">{borrador.aviso}</p>}
              {avisoRev && <p role="status" className="m-0 rounded-fila bg-verde-tenue px-4 py-3 text-base text-verde-profundo">{avisoRev}</p>}
              {choques.length > 0 && (
                <p className="m-0 text-base text-alerta-texto">
                  <strong>Dos actividades a la misma hora:</strong> {choques.join(" · ")}.
                </p>
              )}
            </div>

            {vista === "dia" ? (
              <div className="px-4 sm:px-7">
                <ul
                  style={{ "--dias": days.length } as CSSProperties}
                  className="m-0 p-0 list-none grid gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] xl:grid-cols-[repeat(var(--dias),minmax(0,1fr))]"
                >
                  {days.map((d) => {
                    const hoy = toDateInputValue(d.date) === toDateInputValue(new Date());
                    const items = [
                      ...existentes.filter((t) => t.dia === d.dia).map((t) => ({ hora: t.hora, tarjeta: tarjetaPublicada(t) })),
                      ...draftsInWeek.filter((t) => t.dia === d.dia).map((t) => ({ hora: t.hora, tarjeta: tarjetaNueva(t, true) })),
                      ...agregadosEn(itemsRev, DIAS.indexOf(d.dia), () => true).map((i) => ({ hora: i.cambio?.op === "agregar" ? i.cambio.a.hora : "", tarjeta: tarjetaSugerida(i) })),
                    ].sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
                    return (
                      <li key={d.dia} className="min-w-0 flex flex-col gap-2">
                        <h4 className={`m-0 text-base font-bold ${hoy ? "text-verde-profundo" : "text-tinta"}`}>
                          {d.dia} <span className="font-medium text-nota text-tinta-suave">{d.date.toLocaleDateString("es-CR", { day: "numeric", month: "short" })}{hoy && ", hoy"}</span>
                        </h4>
                        {items.map((x) => x.tarjeta)}
                        <button
                          type="button"
                          onClick={() => setEditor({ mode: "new", dia: d.dia, hora: "" })}
                          aria-label={`Agregar actividad el ${d.dia.toLowerCase()}`}
                          className="min-h-11 rounded-campo border-[1.5px] border-dashed border-borde-control bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer hover:bg-verde-tenue"
                        >
                          + Agregar
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <div className="border-y border-borde-suave">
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
                    const sugeridas = agregadosEn(itemsRev, DIAS.indexOf(dia), (h) => enFila(h, hour));
                    return {
                      vacia: items.existing.length + items.drafts.length + sugeridas.length === 0,
                      contenido: (
                        <>
                          {sugeridas.map(tarjetaSugerida)}
                          {items.existing.map(tarjetaPublicada)}
                          {items.drafts.map((t) => tarjetaNueva(t, false))}
                        </>
                      ),
                    };
                  }}
                />
              </div>
            )}

            <div className="grid gap-5 px-4 sm:px-7">
              {existentes.length > 0 && (
                <p className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-nota text-tinta-suave">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`w-3 h-3 rounded ${vista === "dia" ? "bg-seccion-fria border border-verde-serenidad" : "bg-verde-profundo"}`} /> Nueva, sin publicar
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-beige-serenidad border border-borde" /> Ya publicada
                  </span>
                </p>
              )}
              {hayRevision && (
                // Con algo por decidir se muestra abierto.
                <details key={abiertasRev > 0 ? "abierto" : "cerrado"} open={abiertasRev > 0} className="border-t border-borde-suave pt-2">
                  <summary className="min-h-11 py-2 cursor-pointer text-base font-bold text-tinta">
                    {borrador?.cambios.length ? `Cambios (${borrador.cambios.length}) y opiniones` : borrador?.iaId ? "La IA no propuso cambios" : "Opiniones del equipo"}
                    {abiertasRev > 0 && <span className="ml-2 rounded-full bg-aviso px-2.5 py-0.5 text-nota font-semibold text-aviso-texto">{n(abiertasRev, "sin decidir", "sin decidir")}</span>}
                  </summary>
                  <div className="grid gap-4 pt-2">
                    <EstadoRevisionChip estado={estadoRev} />
                    <PanelRevision
                      objeto="borrador"
                      objetoId={patientId}
                      modo="duena"
                      onAceptar={aceptarSugerencia}
            arriba={
              borrador && borrador.cambios.length > 0 ? (
                <div className="grid gap-2">
                  <p className="m-0 text-base font-bold text-tinta">{borrador.iaId ? "Cambios de la IA" : "Cambios desde la semana anterior"}</p>
                  <ul className="list-none m-0 p-0 grid gap-2">
                    {borrador.cambios.map((c, i) => (
                      <li key={i} className="rounded-2xl border border-borde bg-white px-3 py-2.5 text-[13.5px] leading-relaxed">
                        {c.obligatorio && <span className="mb-1.5 inline-block rounded-full bg-riesgo px-2 py-0.5 text-[14px] font-semibold text-riesgo-texto">por seguridad</span>}
                        <span className="grid gap-0.5 rounded-xl bg-campo px-2.5 py-2">
                          {c.tipo === "reemplazar" ? (
                            <>
                              <span className="text-tinta-tenue line-through">{c.quitado}</span>
                              <span className="font-semibold text-tinta">
                                {c.puesto ?? "Sin reemplazo"}
                                {c.diaA >= 0 && ` (${nombreDia(c.diaA)})`}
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
                  </div>
                </details>
              )}
            </div>
          </div>
        )}

        {/* 3 · Mensaje y publicar */}
        {paso === 3 && (
          <div className="grid gap-x-10 gap-y-7 px-4 py-6 sm:px-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <div className="grid gap-3">
              <TituloPaso>Mensaje para la familia</TituloPaso>
              {publicada && (
                <label className="flex items-center gap-2.5 min-h-11 text-base font-semibold text-tinta cursor-pointer">
                  <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
                  Avisar a la familia de los cambios
                </label>
              )}
              {(target.kind === "nueva" || avisar) && (
                <>
                  <p className="m-0 -mt-2 text-base text-tinta-suave">Sale por correo y WhatsApp al publicar.</p>
                  <textarea
                    id="mensaje-familia"
                    aria-label="Mensaje para la familia"
                    value={mensaje}
                    onChange={(e) => {
                      setMensaje(e.target.value);
                      setEditado(true);
                    }}
                    rows={6}
                    className="w-full rounded-campo border border-borde-control bg-white px-4 py-3 font-sans text-base leading-relaxed text-tinta resize-y"
                  />
                </>
              )}
              {target.kind === "nueva" && (
                <div>
                  <p role="status" className="m-0 text-nota leading-snug text-tinta-suave">
                    {ia.estado === "cargando"
                      ? "Redactando con IA…"
                      : ia.estado === "ok"
                        ? "Sugerido con IA. Revisalo antes de publicar."
                        : ia.estado === "sin_ia" || ia.estado === "error"
                          ? ia.nota
                          : draftsInWeek.length === 0
                            ? "Con actividades, la IA propone un mensaje."
                            : ""}
                  </p>
                  <Enlace onClick={() => sugerirMensaje(true)} disabled={ia.estado === "cargando" || draftsInWeek.length === 0}>
                    {ia.estado === "ok" ? "Sugerir otro con IA" : "Sugerir con IA"}
                  </Enlace>
                </div>
              )}
              {!hasFamiliar && (
                <label className="flex items-start gap-3 bg-fila-fria rounded-fila p-4 cursor-pointer">
                  <input type="checkbox" checked={vistaCompleta} onChange={(e) => setVistaCompleta(e.target.checked)} className="mt-1" />
                  <span className="text-base leading-relaxed text-tinta">
                    <strong>Sin familiar vinculado.</strong> Darle la vista completa, no solo «Hoy».
                  </span>
                </label>
              )}
            </div>
            <div className="grid gap-3">
              <h3 className="m-0 font-serif font-normal text-seccion text-tinta">Antes de publicar</h3>
              <ul className="m-0 p-0 list-none">
                <Control bien={draftsInWeek.length > 0}>{draftsInWeek.length > 0 ? n(draftsInWeek.length, "actividad nueva", "actividades nuevas") : "Todavía no agregaste actividades"}</Control>
                {diasVacios.length < 7 && <Control bien={diasVacios.length === 0}>{diasVacios.length === 0 ? "Todos los días tienen algo" : `Sin actividades: ${diasVacios.map((d) => d.dia.toLowerCase()).join(", ")}`}</Control>}
                <Control bien={choques.length === 0}>{choques.length === 0 ? "Ninguna a la misma hora" : `A la misma hora: ${choques.join(", ")}`}</Control>
              </ul>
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
              <Enlace
                onClick={async () => {
                  await asegurarBorrador();
                  setPedirRevision(true);
                }}
              >
                Pedir revisión al equipo
              </Enlace>
              {avisoRev && <p role="status" className="m-0 text-base text-verde-profundo">{avisoRev}</p>}
            </div>
          </div>
        )}
      </section>

      {/* Siempre a la vista desde el paso 2 (en el 1 taparía las opciones): cómo va la semana y el paso que sigue. */}
      <div className={`${paso === 1 ? "" : "sticky z-10 bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4 "}rounded-fila border border-borde-campo bg-white shadow-media px-4 py-3 sm:px-6 flex flex-wrap items-center gap-x-5 gap-y-2`}>
        <div className="flex-1 basis-[200px] min-w-0">
          <p className="m-0 text-base font-bold text-tinta">{total === 0 ? "Semana sin actividades" : `${n(total, "actividad", "actividades")} en ${days.length - diasVacios.length} de ${days.length} días`}</p>
          <p className={`m-0 text-nota text-tinta-suave ${paso === 2 ? "hidden sm:block" : ""}`}>
            {draftsInWeek.length === 0
              ? publicada
                ? "Sin cambios por publicar."
                : "Nada llega a la familia hasta que publiques."
              : `${existentes.length > 0 ? `${n(draftsInWeek.length, "nueva", "nuevas")}. ` : ""}${borrador ? "Borrador guardado. " : ""}La familia todavía no ${existentes.length > 0 ? (draftsInWeek.length === 1 ? "la ve" : "las ve") : "la ve"}.`}
          </p>
          {error && <p role="alert" className="m-0 mt-1 text-base text-alerta-texto">{error}</p>}
        </div>
        {paso === 2 && draftsInWeek.length > 0 && (
          <span className="hidden sm:block">
            <Enlace onClick={descartarBorrador}>Descartar borrador</Enlace>
          </span>
        )}
        {paso === 1 && <Button dense onClick={() => irA(2)}>Seguir a actividades</Button>}
        {paso === 2 && (
          <Button dense onClick={() => irA(3)} aria-label="Seguir: mensaje y publicar">
            Seguir<span className="hidden sm:inline">: mensaje y publicar</span>
          </Button>
        )}
        {paso === 3 && (
          <Button dense onClick={publish} disabled={saving || !aprobada || draftsInWeek.length === 0}>
            {textoPublicar}
          </Button>
        )}
      </div>
      {/* En el teléfono va debajo, para que la barra fija quede en un renglón. */}
      {paso === 2 && draftsInWeek.length > 0 && (
        <div className="sm:hidden text-center">
          <Enlace onClick={descartarBorrador}>Descartar borrador</Enlace>
        </div>
      )}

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

function TituloPaso({ children }: { children: ReactNode }) {
  return (
    <h3 data-paso tabIndex={-1} className="m-0 font-serif font-normal text-seccion text-tinta outline-none">
      {children}
    </h3>
  );
}

function Enlace({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="justify-self-start min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
      {children}
    </button>
  );
}

function Opcion({ titulo, detalle, nota, elegida, onClick }: { titulo: string; detalle: string; nota?: string; elegida?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={`flex flex-col justify-start text-left rounded-fila px-4 py-3.5 font-sans cursor-pointer ${elegida ? "border-2 border-verde-profundo bg-verde-tenue" : "border border-borde-control bg-white hover:border-verde-profundo"}`}
    >
      <span className="text-lectura font-bold text-tinta">{titulo}</span>
      <span className="text-base leading-snug text-tinta">{detalle}</span>
      {nota && <span className="mt-0.5 text-nota text-tinta-suave">{nota}</span>}
    </button>
  );
}

// Un punto de «Antes de publicar»: avisa, no bloquea.
function Control({ bien, children }: { bien: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 border-t border-borde-suave py-2.5 text-base leading-snug text-tinta">
      <svg viewBox="0 0 24 24" className={`w-5 h-5 mt-0.5 shrink-0 ${bien ? "text-semaforo-verde-texto" : "text-aviso-texto"}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={bien ? "Bien" : "Para revisar"}>
        <path d={bien ? "M5 12.5l4.5 4.5L19 7.5" : "M12 5v9M12 18.5v.1"} />
      </svg>
      <span>{children}</span>
    </li>
  );
}

// Actividades que le resultaron difíciles (o fáciles) las dos últimas veces,
// también las que no son juegos: para cambiarlas por otra o darle más apoyo.
function AjustesDeNivel({ patientId }: { patientId: string }) {
  const { data } = usePendientesClinicos();
  const textos = (data ?? []).find((p) => p.patient_id === patientId)?.motivos.filter((m) => m.tipo === "nivel").map((m) => m.texto) ?? [];
  if (textos.length === 0) return null;
  return (
    <section role="note" className="rounded-fila bg-campo px-4 py-3">
      <p className="m-0 text-base font-bold text-tinta">Según cómo le resultaron</p>
      {textos.map((t) => (
        <p key={t} className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
          {t}
        </p>
      ))}
    </section>
  );
}
