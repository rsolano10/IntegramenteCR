// Los días de Mi semana (components/semana/SemanaActividades.tsx): cuáles
// son, el título y qué muestra la tarjeta de un día.
import type { PlanDay, PlanTask } from "./mockData";
import { agruparRepetidas } from "./agruparRepetidas";
import { contarHechas, estaRegistrada } from "./estadoActividad";
import { weekDays } from "./planWeek";

export interface Parada {
  dia: string;
  // Día del mes; null si no se conoce el inicio del plan.
  numero: number | null;
  tiempo: "paso" | "hoy" | "falta";
  tasks: PlanTask[];
}

// Los días reales que cubre el plan, en orden y también los que no tienen
// actividades. Sin fecha de inicio, los días que trae el plan, como vienen.
export function paradasDeLaSemana(plan: PlanDay[], publishAt: string | null, hoy: Date): Parada[] {
  if (!publishAt) {
    const con = plan.filter((d) => d.tasks.length > 0);
    return con.map((d) => ({ dia: d.dia, numero: null, tiempo: d.isToday ? "hoy" : "falta", tasks: d.tasks }));
  }
  return weekDays(new Date(publishAt)).map(({ dia, date }) => ({
    dia,
    numero: date.getDate(),
    tiempo: date.getTime() < hoy.getTime() ? "paso" : date.getTime() > hoy.getTime() ? "falta" : "hoy",
    tasks: plan.find((d) => d.dia === dia)?.tasks ?? [],
  }));
}

// Con más de cuatro, la tarjeta no crece: junta las ya registradas y muestra
// las dos que siguen; en un día sin pendientes, las tres primeras.
const MAXIMO = 4;
export function resumirDia(tasks: PlanTask[]): { juntas: PlanTask[]; grupos: PlanTask[][]; recortado: boolean } {
  const grupos = agruparRepetidas(tasks);
  if (grupos.length <= MAXIMO) return { juntas: [], grupos, recortado: false };
  const listas = grupos.filter((g) => g.every(estaRegistrada));
  const faltan = grupos.filter((g) => !g.every(estaRegistrada));
  if (faltan.length === 0) return { juntas: [], grupos: grupos.slice(0, 3), recortado: true };
  if (listas.length < 2) return { juntas: [], grupos: [...listas, ...faltan.slice(0, 3 - listas.length)], recortado: true };
  return { juntas: listas.flat(), grupos: faltan.slice(0, 2), recortado: true };
}

// «Del domingo 27 al sábado 2».
export function tituloDeLaSemana(paradas: Parada[]): string {
  const tareas = paradas.flatMap((p) => p.tasks);
  if (tareas.length > 0 && contarHechas(tareas) === tareas.length) return "¡Semana completa!";
  const [a, z] = [paradas[0], paradas[paradas.length - 1]];
  if (!a?.numero || !z?.numero || a === z) return "Esta semana";
  return `Del ${a.dia.toLowerCase()} ${a.numero} al ${z.dia.toLowerCase()} ${z.numero}`;
}
