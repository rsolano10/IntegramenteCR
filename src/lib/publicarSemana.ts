// Publicar una semana, a una persona (planificador) o a varias a la vez
// (Usuarios). Puro, con pruebas: qué se manda a la base, a quién se le puede
// publicar y qué actividades de una plantilla no son para cada persona.
import type { DraftTask } from "../components/profesional/paciente/TaskEditorModal";
import { addDays, formatDayMonth, weekDays } from "./planWeek";
import { evaluarAsignacion, type PerfilRecursos, type RecursoAsignable } from "./reglasRecursos";

export const mensajePrimeraSemana = (nombre: string) =>
  `¡Hola! Ya revisamos con cuidado el perfil de ${nombre} y armamos su programa personalizado. Esta semana empezamos suave, con actividades pensadas para sus gustos. Cualquier duda, escribinos por WhatsApp. Estamos para acompañarles.`;
export const mensajeSemana = (nombre: string) =>
  `¡Hola! Ya está lista la semana de ${nombre}, con actividades pensadas para sus gustos. Cualquier duda, escribinos por WhatsApp.`;

// El mensaje para varias familias lleva {nombre} donde va cada persona.
export const conNombre = (mensaje: string, nombre: string) => mensaje.replace(/\{\s*nombre\s*\}/gi, () => nombre);

export function tareasParaPublicar(drafts: DraftTask[], days: { dia: string }[]): Record<string, unknown>[] {
  return drafts.map((t) => {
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
}

const dia0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// Por qué no se puede crear una semana nueva que empiece en `inicio` (null =
// se puede). Una semana nueva taparía a la que ya está publicada: esas se
// cambian desde el planificador de la persona.
export function choqueDeSemana(publicadas: string[], inicio: Date, ahora = new Date()): string | null {
  const desdeHoy = dia0(inicio) <= dia0(ahora);
  const choca = publicadas
    .map((x) => new Date(x))
    .sort((a, b) => a.getTime() - b.getTime())
    .find((d) => {
      if (dia0(d) >= dia0(inicio)) return !desdeHoy || dia0(d) === dia0(inicio);
      if (!desdeHoy) return false;
      // Empezó antes: ¿sigue en curso?
      const dias = weekDays(d);
      return addDays(dias[dias.length - 1].date, 1).getTime() > ahora.getTime();
    });
  if (!choca) return null;
  return dia0(choca) < dia0(inicio) || desdeHoy ? "Ya tiene una semana en curso." : `Ya tiene publicada la semana del ${formatDayMonth(choca)}.`;
}

export interface Quitada {
  titulo: string;
  motivo: string;
}

// Las actividades de la plantilla que esta persona puede hacer, con las
// mismas reglas de seguridad del planificador. Las que no, quedan afuera.
export function actividadesPermitidas<T extends { media_resource_id: string; titulo: string }>(
  tareas: T[],
  recursos: Map<string, RecursoAsignable>,
  perfil: PerfilRecursos,
): { tareas: T[]; quitadas: Quitada[] } {
  const quedan: T[] = [];
  const quitadas: Quitada[] = [];
  // Tema (rotación) → el recurso que ya lo ocupa. Repetir el mismo recurso
  // en la semana sí se puede; otro del mismo tema, no.
  const temas = new Map<string, string>();
  for (const t of tareas) {
    const r = recursos.get(t.media_resource_id);
    if (!r) {
      quitadas.push({ titulo: t.titulo, motivo: "Ya no está disponible." });
      continue;
    }
    const gruposSemana = [...temas].filter(([, id]) => id !== t.media_resource_id).map(([g]) => g);
    const ev = evaluarAsignacion(r, perfil, { gruposSemana });
    if (!ev.permitido) {
      quitadas.push({ titulo: t.titulo, motivo: ev.motivo });
      continue;
    }
    if (r.grupo_rotacion) temas.set(r.grupo_rotacion, t.media_resource_id);
    quedan.push(t);
  }
  return { tareas: quedan, quitadas };
}

export interface DatosSemana {
  aprobada: boolean;
  publicadas: string[];
  conBorrador: boolean;
  // null: no se pudo leer. Sin perfil no hay cómo revisar la seguridad.
  perfil: PerfilRecursos | null;
}

// ¿Se le puede publicar esta plantilla? El motivo, si no.
export function revisarPublicacion<T extends { media_resource_id: string; titulo: string }>(
  datos: DatosSemana,
  tareas: T[],
  recursos: Map<string, RecursoAsignable>,
  inicio: Date,
  ahora = new Date(),
): { motivo: string } | { motivo: null; tareas: T[]; quitadas: Quitada[] } {
  if (!datos.aprobada) return { motivo: "Falta aprobar la cuenta." };
  const choque = choqueDeSemana(datos.publicadas, inicio, ahora);
  if (choque) return { motivo: choque };
  if (datos.conBorrador) return { motivo: "Tiene una semana en borrador: revisala en su planificador." };
  if (!datos.perfil) return { motivo: "No pudimos leer su perfil para revisar la seguridad." };
  const r = actividadesPermitidas(tareas, recursos, datos.perfil);
  if (r.tareas.length * 2 < tareas.length || r.tareas.length === 0)
    return { motivo: `Esta plantilla no es para su perfil: ${r.quitadas.length} de ${tareas.length} actividades no corresponden.` };
  return { motivo: null, ...r };
}
