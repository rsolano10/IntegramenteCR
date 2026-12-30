import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { rangoSemana } from "./planWeek";
import { callAdminAccounts } from "./adminAccounts";
import { textoValor, type Eje } from "./revisiones";

// Tareas del equipo clínico: la clínica/coordinación pide revisiones (un
// paciente, una semana, una plantilla) a alguien del equipo, que responde
// desde su perfil. Así queda registrado que todo lo revisa el equipo.

export type TipoTarea = "revisar_paciente" | "revisar_semana" | "armar_semana" | "revisar_plantilla" | "revisar_borrador" | "valorar_paciente" | "sesion_movimiento" | "revisar_recursos" | "otra";
export type EstadoTarea = "pendiente" | "en_curso" | "resuelta" | "cancelada";
export type ResultadoTarea = "aprobado" | "con_cambios" | "comentario";

export const TIPO_TAREA: Record<TipoTarea, string> = {
  revisar_paciente: "Revisar un paciente",
  revisar_semana: "Revisar una semana publicada",
  armar_semana: "Proponer la próxima semana",
  revisar_plantilla: "Revisar una plantilla",
  revisar_borrador: "Revisar la semana antes de publicar",
  valorar_paciente: "Valorar un eje",
  sesion_movimiento: "Sesiones de movimiento con cámara",
  revisar_recursos: "Revisar recursos",
  otra: "Consulta",
};

// Lo que la clínica puede pedir, agrupado por intención (el tipo viejo
// «revisar_paciente» queda solo para los pedidos que ya existían).
export const INTENCIONES: { id: string; label: string; tipos: TipoTarea[] }[] = [
  { id: "valorar", label: "Valorar a la persona", tipos: ["valorar_paciente"] },
  { id: "plan", label: "Revisar el plan", tipos: ["revisar_borrador", "revisar_semana", "armar_semana", "revisar_plantilla"] },
  { id: "movimiento", label: "Sesiones de movimiento", tipos: ["sesion_movimiento"] },
  { id: "consulta", label: "Consulta", tipos: ["otra"] },
];
export const ESTADO_TAREA: Record<EstadoTarea, string> = { pendiente: "Pendiente", en_curso: "En curso", resuelta: "Resuelta", cancelada: "Cancelada" };
export const RESULTADO_TAREA: Record<ResultadoTarea, string> = { aprobado: "Aprobado", con_cambios: "Con cambios sugeridos", comentario: "Con comentarios" };

export interface TareaEquipo {
  id: string;
  tipo: TipoTarea;
  titulo: string;
  detalle: string | null;
  estado: EstadoTarea;
  resultado: ResultadoTarea | null;
  respuesta: string | null;
  vence: string | null;
  created_at: string;
  resuelta_en: string | null;
  patient_id: string | null;
  paciente: string | null;
  plan_id: string | null;
  plan_inicio: string | null;
  plantilla_id: string | null;
  plantilla: string | null;
  asignada_a: string;
  asignada_nombre: string;
  asignada_area: string | null;
  creada_por_nombre: string | null;
  eje: "etapa" | "cognitivo" | "fisico" | "funcional" | "nutricional" | null;
  archivada: boolean;
  // Comentarios y sugerencias que dejó quien revisa.
  aportes: number;
  // El área para la que se pidió (por defecto, la de quien revisa).
  area: string | null;
  // Valorar un eje: lo que decidió quien revisa.
  decision: DecisionValoracion | null;
  // Cuándo la coordinación miró la respuesta (null: respuesta nueva).
  vista_en: string | null;
  // Propuestas o comentarios de esta tarea que siguen abiertos.
  por_decidir: number;
  // Revisar recursos: cuáles.
  recursos: string[] | null;
}

export interface DecisionValoracion {
  tipo: "confirma" | "cambia" | "presencial";
  valor: string | null;
  actual: string | null;
  respaldo: string[];
}

export { paraDecidir } from "./panelReglas";

// La decisión de una valoración, en una frase.
export function resumenDecision(t: TareaEquipo): string | null {
  const d = t.decision;
  if (!d || !t.eje) return null;
  const v = (x: string | null) => (x ? x.split(",").map((y) => textoValor(t.eje as Eje, y)).join(", ") : "sin dato");
  if (d.tipo === "confirma") return `Confirmó: ${v(d.actual)}`;
  if (d.tipo === "cambia") return `Propone ${v(d.valor)} (hoy: ${v(d.actual)})`;
  return "Pide verla en persona antes de decidir";
}

export interface MiembroEquipo {
  profile_id: string;
  nombre: string;
  especialidad: string | null;
  rol: "equipo" | "profesional";
  pendientes: number;
}

export function useTareasEquipo() {
  return useQuery({
    queryKey: ["tareas-equipo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("tareas_equipo_lista");
      if (error) throw error;
      return (data ?? []) as TareaEquipo[];
    },
  });
}

export function useEquipoClinico(enabled = true) {
  return useQuery({
    queryKey: ["equipo-clinico"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("equipo_clinico");
      if (error) throw error;
      return (data ?? []) as MiembroEquipo[];
    },
  });
}

// Crear un pedido. Si ya había uno abierto igual a la misma persona, el
// servidor devuelve ese y no se manda otro correo.
export interface NuevaTarea {
  tipo: TipoTarea;
  titulo: string;
  detalle?: string | null;
  asignadaA: string;
  patientId?: string | null;
  planId?: string | null;
  plantillaId?: string | null;
  vence?: string | null;
  eje?: Eje | null;
  area?: string | null;
}
export function useCrearTarea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: NuevaTarea) => {
      const antes = qc.getQueryData<TareaEquipo[]>(["tareas-equipo"]);
      const { data, error } = await supabase.rpc("crear_tarea_equipo", {
        p_tipo: x.tipo,
        p_titulo: x.titulo.trim(),
        p_detalle: x.detalle?.trim() || null,
        p_asignada_a: x.asignadaA,
        p_patient: x.patientId ?? null,
        p_plan: x.planId ?? null,
        p_plantilla: x.plantillaId ?? null,
        p_vence: x.vence || null,
        p_eje: x.tipo === "valorar_paciente" ? (x.eje ?? null) : null,
        p_area: x.area?.trim() || null,
      });
      if (error) throw error;
      const id = data as string;
      const existia = !!antes?.some((t) => t.id === id);
      // Aviso por correo a quien revisa (si falla, la tarea igual quedó).
      if (!existia) callAdminAccounts("avisar_tarea_equipo", { asignadaA: x.asignadaA, titulo: x.titulo.trim(), vence: x.vence || null }).catch(() => {});
      return { id, existia };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tareas-equipo"] });
      qc.invalidateQueries({ queryKey: ["equipo-clinico"] });
    },
  });
}
// Pedir opinión sobre varios recursos de una vez.
export function useCrearTareaRecursos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { asignadaA: string; recursos: string[]; vence?: string | null; detalle?: string }) => {
      const { error } = await supabase.rpc("crear_tarea_recursos", { p_asignada_a: x.asignadaA, p_recursos: x.recursos, p_vence: x.vence || null, p_detalle: x.detalle?.trim() || null });
      if (error) throw error;
      callAdminAccounts("avisar_tarea_equipo", { asignadaA: x.asignadaA, titulo: x.recursos.length === 1 ? "Revisar 1 recurso" : `Revisar ${x.recursos.length} recursos`, vence: x.vence || null }).catch(() => {});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tareas-equipo"] });
      qc.invalidateQueries({ queryKey: ["equipo-clinico"] });
    },
  });
}
export const enDias = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Aviso por correo a quien pidió la revisión (si falla, la respuesta igual quedó).
export function avisarRespuesta(tareaId: string) {
  callAdminAccounts("avisar_respuesta_tarea", { tareaId }).catch(() => {});
}

export function useMarcarVistas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (!ids.length) return;
      const { error } = await supabase.rpc("marcar_tareas_vistas", { p_ids: ids });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tareas-equipo"] }),
  });
}

// ─── Valorar un eje: el expediente y la decisión ───
export interface ExpedienteEje {
  eje: Eje;
  persona: { nombre: string; edad: string | null } | null;
  valor: { motor?: string | null; ajuste: string | null; derivadas?: string[] };
  respuestas: Record<string, string | string[]>;
  respondido_en: string | null;
  cruce: Partial<Record<Eje, string | null>>;
  actividades: { total: number; hechas: number; parcial: number; no: number; dificiles: number; ayuda?: Record<string, number> | null; comentarios: { titulo: string; comentario: string; fecha: string | null }[] } | null;
  movimiento: { sesiones: number; casa: number; consultorio: number; ultima: string | null } | null;
  alertas: { tipo: string; fecha: string }[];
  historial: { clase: string; valor: string | null; texto: string | null; estado: string; autor: string | null; area: string | null; fecha: string }[];
}

export function useExpedienteEje(tareaId: string | null) {
  return useQuery({
    queryKey: ["expediente-eje", tareaId],
    enabled: !!tareaId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("expediente_eje", { p_tarea: tareaId });
      if (error) throw error;
      return data as ExpedienteEje;
    },
  });
}

export function useDecidirValoracion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { tareaId: string; decision: DecisionValoracion["tipo"]; valor?: string | null; motivo?: string; respaldo?: string[] }) => {
      const { error } = await supabase.rpc("decidir_valoracion", {
        p_tarea: x.tareaId,
        p_decision: x.decision,
        p_valor: x.valor ?? null,
        p_motivo: x.motivo?.trim() || null,
        p_respaldo: x.respaldo ?? [],
      });
      if (error) throw error;
      avisarRespuesta(x.tareaId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tareas-equipo"] });
      qc.invalidateQueries({ queryKey: ["valoracion"] });
      qc.invalidateQueries({ queryKey: ["revision-items"] });
      qc.invalidateQueries({ queryKey: ["estado-revision"] });
    },
  });
}

export function useResponderTarea() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { id: string; estado: EstadoTarea; resultado?: ResultadoTarea | null; respuesta?: string }) => {
      const { error } = await supabase.rpc("responder_tarea_equipo", { p_id: x.id, p_estado: x.estado, p_resultado: x.resultado ?? null, p_respuesta: x.respuesta ?? null });
      if (error) throw error;
      if (x.estado === "resuelta") avisarRespuesta(x.id);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tareas-equipo"] });
      qc.invalidateQueries({ queryKey: ["equipo-clinico"] });
    },
  });
}

// Sobre qué es la tarea, en una línea.
export function sobreQue(t: TareaEquipo): string {
  if (t.tipo === "revisar_recursos") {
    const n = t.recursos?.length ?? 0;
    return `${n} ${n === 1 ? "recurso" : "recursos"} de la biblioteca`;
  }
  if (t.plantilla) return `Plantilla «${t.plantilla}»`;
  if (t.tipo === "revisar_borrador" && t.paciente) return `${t.paciente} · semana en borrador`;
  if (t.tipo === "valorar_paciente" && t.paciente) return `${t.paciente} · ${t.eje ? { etapa: "etapa", cognitivo: "eje cognitivo", fisico: "eje físico", funcional: "eje funcional", nutricional: "eje nutricional" }[t.eje] : "valoración"}`;
  if (t.plan_inicio && t.paciente) return `${t.paciente} · semana del ${rangoSemana(t.plan_inicio)}`;
  return t.paciente ?? "";
}

// Dónde vive lo que se revisa (para abrirlo desde la lista de la clínica).
export function dondeVive(t: TareaEquipo): string | null {
  if (t.tipo === "revisar_plantilla" && t.plantilla_id) return `/app/profesional/plantillas?editar=${t.plantilla_id}`;
  if (t.tipo === "revisar_recursos") return "/app/profesional/biblioteca?ver=aprobar";
  if (!t.patient_id) return null;
  const base = `/app/profesional/paciente/${t.patient_id}`;
  if (t.tipo === "revisar_borrador" || t.tipo === "armar_semana") return `${base}?tab=planificar`;
  if (t.tipo === "revisar_semana") return `${base}?tab=semana`;
  if (t.tipo === "valorar_paciente" || t.tipo === "revisar_paciente") return `${base}?tab=evaluacion`;
  if (t.tipo === "sesion_movimiento") return `${base}?tab=movimiento`;
  return base;
}
