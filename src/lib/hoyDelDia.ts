// Funciones del día para la pantalla "Hoy" (components/hoy/HoyDelDia.tsx).
import type { PlanTask } from "./mockData";

import { estaHecha, estaRegistrada } from "./estadoActividad";

export { estaRegistrada };

// "9:00 a.m." / "17:00" / texto libre → minutos desde medianoche.
export function minutosDe(hora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/i.exec(hora.trim());
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const sufijo = m[3]?.toLowerCase().replace(/[\s.]/g, "");
  if (sufijo === "pm" && h < 12) h += 12;
  if (sufijo === "am" && h === 12) h = 0;
  return h * 60 + parseInt(m[2], 10);
}

export function ordenarDelDia(tasks: PlanTask[]): PlanTask[] {
  return [...tasks].sort((a, b) => (minutosDe(a.hora) ?? 24 * 60) - (minutosDe(b.hora) ?? 24 * 60));
}

// El día en tres: lo ya registrado, la próxima (la primera sin registrar,
// por hora) y lo que sigue.
export function partesDelDia(tasks: PlanTask[]): { registradas: PlanTask[]; proxima: PlanTask | null; despues: PlanTask[] } {
  const orden = ordenarDelDia(tasks);
  const [proxima = null, ...despues] = orden.filter((t) => !estaRegistrada(t));
  return { registradas: orden.filter(estaRegistrada), proxima, despues };
}

// La línea que junta lo ya registrado. Si alguna no se hizo, no se dice «hicieron».
export function textoRegistradas(registradas: PlanTask[], deVos: boolean): string {
  const n = registradas.length;
  if (registradas.every(estaHecha)) return `Ya ${deVos ? "hiciste" : "hicieron"} ${n} actividades`;
  return `Ya ${deVos ? "contaste" : "contaron"} cómo ${deVos ? "te" : "les"} fue en ${n}`;
}

// Mi semana en tres: los días que ya pasaron, hoy y los que siguen. Sin la
// fecha de inicio del plan no se sabe qué pasó: va todo en «siguen».
export function partesDeLaSemana<T extends { dia: string; isToday?: boolean }>(dias: T[], fechas: Map<string, Date>, hoy: Date): { pasados: T[]; hoy: T | null; siguen: T[] } {
  const paso = (d: T) => (fechas.get(d.dia)?.getTime() ?? Infinity) < hoy.getTime();
  const otros = dias.filter((d) => !d.isToday);
  return { pasados: otros.filter(paso), hoy: dias.find((d) => d.isToday) ?? null, siguen: otros.filter((d) => !paso(d)) };
}

// Lo que dice la fila de un día cerrado: «2 de 3 hechas» si ya pasó o si
// adelantaron algo; si no, «3 actividades».
export function cuentaDelDia(tasks: PlanTask[], paso: boolean): string {
  const n = tasks.length;
  const hechas = tasks.filter(estaHecha).length;
  if (paso || hechas > 0) return n === 1 ? (hechas ? "Hecha" : "Sin hacer") : `${hechas} de ${n} hechas`;
  return n === 1 ? "1 actividad" : `${n} actividades`;
}
