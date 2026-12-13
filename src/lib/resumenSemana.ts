// Cálculos del resumen semanal (pantalla Resumen). Funciones puras, con
// pruebas en resumenSemana.test.ts.

export interface TareaResumen {
  titulo: string;
  estado: string;
  dia: string;
  modulo: string | null;
}

// Los planes van de domingo a sábado.
export const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const registrada = (t: TareaResumen) => t.estado === "realizado" || t.estado === "parcial";

export function calcularResumen(tareas: TareaResumen[]) {
  const total = tareas.filter((t) => t.estado !== "futuro").length;
  const hechas = tareas.filter((t) => t.estado === "realizado").length;
  const conAyuda = tareas.filter((t) => t.estado === "parcial").length;
  const logradas = hechas + conAyuda;
  const pct = total ? logradas / total : 0;

  // Días con al menos una actividad hecha, en orden de la semana. Sin
  // rachas (días seguidos): a la familia no se le muestran (regla 2.2).
  const diasConPlan = DIAS_SEMANA.filter((d) => tareas.some((t) => t.dia === d));
  const activos = DIAS_SEMANA.map((d) => tareas.some((t) => t.dia === d && registrada(t)));

  const porArea = new Map<string, { hechas: number; total: number }>();
  for (const t of tareas) {
    if (!t.modulo || t.estado === "futuro") continue;
    const a = porArea.get(t.modulo) ?? { hechas: 0, total: 0 };
    a.total += 1;
    if (registrada(t)) a.hechas += 1;
    porArea.set(t.modulo, a);
  }

  return {
    total,
    hechas,
    conAyuda,
    logradas,
    pct,
    diasActivos: activos.filter(Boolean).length,
    diasConPlan: diasConPlan.length,
    activosPorDia: activos,
    porArea: [...porArea.entries()].map(([modulo, v]) => ({ modulo, ...v })).sort((a, b) => b.total - a.total),
  };
}

// Cuánto de la semana quedó hecho, en palabras, desde los números reales:
// «todas» solo si son todas; «casi todas» desde el 75 %; «la mitad o más»
// desde el 50 %; «algunas» si hay al menos una. Conteos de actividades, nunca
// puntajes.
export const UMBRAL_CASI_TODAS = 0.75;
export const UMBRAL_MITAD = 0.5;
export type CuantoSemana = "todas" | "casi-todas" | "mitad" | "algunas" | "ninguna";

export function cuantoSemana(logradas: number, total: number): CuantoSemana {
  if (total <= 0 || logradas <= 0) return "ninguna";
  if (logradas >= total) return "todas";
  const pct = logradas / total;
  if (pct >= UMBRAL_CASI_TODAS) return "casi-todas";
  if (pct >= UMBRAL_MITAD) return "mitad";
  return "algunas";
}

// El titular celebra lo logrado; nunca pinta una semana floja como fracaso.
// `enCurso`: la semana todavía no terminó (cuenta lo de los días que pasaron).
export function titularSemana(logradas: number, total: number, enCurso = false): { titulo: string; frase: string } {
  switch (cuantoSemana(logradas, total)) {
    case "todas":
      return enCurso
        ? { titulo: "¡Al día con todo!", frase: "Todo lo de estos días quedó hecho." }
        : { titulo: "¡Semana redonda!", frase: "Todo lo del plan quedó hecho. ¡Qué constancia!" };
    case "casi-todas":
      return { titulo: "¡Qué buena semana!", frase: "Quedaron hechas casi todas." };
    case "mitad":
      return { titulo: "Cada paso cuenta", frase: "Quedó hecha la mitad o más, y eso suma." };
    case "algunas":
      return { titulo: "Un buen comienzo", frase: "Toda rutina empieza así." };
    default:
      return enCurso
        ? { titulo: "La semana recién empieza", frase: "Hay tiempo para las actividades de los próximos días." }
        : { titulo: "Una semana para retomar", frase: "No pasa nada: la próxima semana es una nueva oportunidad." };
  }
}
