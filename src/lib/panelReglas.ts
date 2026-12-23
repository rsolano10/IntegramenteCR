import type { TareaEquipo } from "./tareasEquipo";

// Reglas puras del Panel de la clínica (con pruebas): qué se dice de cada
// familia en «Cómo va la semana» y qué tareas del equipo mira la coordinación.

export interface SenalFamilia {
  patient_id: string;
  nombre: string;
  es_prueba: boolean;
  semana_activa: boolean;
  ultimo_registro: string | null;
  // Con una semana en curso: días desde el último registro (null sin semana).
  dias_sin_registrar: number | null;
  no_seguidos: number;
  dificiles_7d: number;
  comentarios_7d: number;
  ultimo_comentario: string | null;
  pedidos_sin_ver: number;
  ultimo_pedido: string | null;
}

// Lo que se dice de una familia en «Cómo va la semana» (sin los pedidos de
// ayuda, que van a la cola). Vacío: nada que mirar.
export const DIAS_SIN_REGISTRAR = 3;
export function senalesDeLaSemana(s: SenalFamilia): string[] {
  const out: string[] = [];
  if (s.dias_sin_registrar !== null && s.dias_sin_registrar >= DIAS_SIN_REGISTRAR) out.push(`${s.dias_sin_registrar} días sin registrar`);
  if (s.no_seguidos >= 2) out.push(`${s.no_seguidos} «Hoy no» seguidos`);
  if (s.dificiles_7d > 0) out.push(s.dificiles_7d === 1 ? "Una actividad le resultó difícil" : `${s.dificiles_7d} actividades le resultaron difíciles`);
  if (s.comentarios_7d > 0) out.push(s.comentarios_7d === 1 ? "Dejó un comentario" : `Dejó ${s.comentarios_7d} comentarios`);
  return out;
}

// Respuestas del equipo que la coordinación todavía no miró («Visto») o que
// tienen propuestas sin decidir.
export function paraDecidir(t: TareaEquipo): boolean {
  return t.estado === "resuelta" && !t.archivada && ((t.por_decidir ?? 0) > 0 || (!t.vista_en && t.resultado !== null));
}

// Del equipo, lo que le toca mirar a la coordinación: tareas abiertas que ya
// vencieron y respuestas sin mirar o sin decidir.
export function tareasParaCoordinar(tareas: TareaEquipo[], ahora = Date.now()): { t: TareaEquipo; motivo: "vencida" | "respuesta" }[] {
  const hoy = new Date(ahora);
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const out: { t: TareaEquipo; motivo: "vencida" | "respuesta" }[] = [];
  for (const t of tareas) {
    if (t.archivada) continue;
    const abierta = t.estado === "pendiente" || t.estado === "en_curso";
    if (abierta && t.vence && t.vence.slice(0, 10) < hoyIso) out.push({ t, motivo: "vencida" });
    else if (paraDecidir(t)) out.push({ t, motivo: "respuesta" });
  }
  return out;
}
