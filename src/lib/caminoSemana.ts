// El camino de Mi semana (components/semana/CaminoSemana.tsx): qué paradas
// tiene, cómo se reparten y qué muestra la tarjeta de un día.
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

// Dos filas: la mitad de los días arriba (con siete, cuatro) y el resto abajo, con la
// casa al final. `columnas` es la misma en las dos, para que queden parejas.
export function filasDelCamino(n: number): { arriba: number; columnas: number } {
  const arriba = Math.ceil(n / 2);
  return { arriba, columnas: Math.max(arriba, n - arriba + 1) };
}

// La tarjeta no crece hasta tapar los días. Con más de las que entran, junta las
// ya registradas y muestra las dos que siguen (en un día sin pendientes, las
// primeras). En un teléfono bajo entra una sola: la que sigue; la cuenta de
// hechas ya está en el encabezado.
export type Alto = "bajo" | "medio" | "alto";
const MAXIMO: Record<Alto, number> = { bajo: 1, medio: 3, alto: 4 };
export function resumirDia(tasks: PlanTask[], alto: Alto = "alto"): { juntas: PlanTask[]; grupos: PlanTask[][]; recortado: boolean } {
  const grupos = agruparRepetidas(tasks);
  if (grupos.length <= MAXIMO[alto]) return { juntas: [], grupos, recortado: false };
  const listas = grupos.filter((g) => g.every(estaRegistrada));
  const faltan = grupos.filter((g) => !g.every(estaRegistrada));
  if (alto === "bajo") return { juntas: [], grupos: (faltan.length ? faltan : grupos).slice(0, 1), recortado: true };
  if (faltan.length === 0) return { juntas: [], grupos: grupos.slice(0, 3), recortado: true };
  if (listas.length < 2) return { juntas: [], grupos: [...listas, ...faltan.slice(0, 3 - listas.length)], recortado: true };
  return { juntas: listas.flat(), grupos: faltan.slice(0, 2), recortado: true };
}

export function tituloDelCamino(paradas: Parada[], deVos: boolean): string {
  const tareas = paradas.flatMap((p) => p.tasks);
  const hechas = contarHechas(tareas);
  if (tareas.length > 0 && hechas === tareas.length) return "¡Semana completa!";
  const i = paradas.findIndex((p) => p.tiempo === "hoy");
  if (paradas.length > 1 && i === 0) return "Empieza la semana";
  if (paradas.length > 1 && i === paradas.length - 1) return deVos ? "Llegaste al último día" : "Llegaron al último día";
  if (i > 0 && hechas > 0) return deVos ? "Vas avanzando" : "Van avanzando";
  return "Esta semana";
}
