import { pendientesDeSemana, pendientesDeUso, POR_DIA } from "./momentosCuestionario";
import type { Answers, Question } from "./onboardingSchema";

// Las preguntas cortas de la primera semana: hasta tres por día, desde el
// día siguiente a la inscripción, y siempre se pueden dejar para después.
//   - «Ahora no» manda la pregunta al final de la fila; a la segunda vez ya
//     no se ofrece sola (queda en el perfil, por si quieren responderla).
//   - Lo respondido vive en el servidor; el cupo del día y lo saltado, en
//     este dispositivo.
export interface EstadoCortas {
  fecha: string;
  /** Respondidas o dejadas para después hoy. */
  vistas: number;
  saltadas: Record<string, number>;
}

/** Casa segura se ofrece también en una actividad de vida diaria. */
export type TemaCortas = "comida" | "casa" | "dia";
const ANIMO = ["estado_emocional_actual", "interes_iniciativa"];
const SALTOS_MAXIMOS = 2;

export const estadoInicial = (hoy: string): EstadoCortas => ({ fecha: hoy, vistas: 0, saltadas: {} });

/** El cupo empieza de cero cada día; lo saltado se recuerda. */
export function alDia(e: EstadoCortas | null, hoy: string): EstadoCortas {
  if (!e) return estadoInicial(hoy);
  return e.fecha === hoy ? e : { fecha: hoy, vistas: 0, saltadas: e.saltadas ?? {} };
}

/** Todo lo que falta contar, sin cupo (desde el perfil). */
export function todasLasPendientes(a: Answers): Question[] {
  return [...pendientesDeSemana(a), ...pendientesDeUso(a)];
}

export function delTema(a: Answers, tema: "comida" | "casa"): Question[] {
  return tema === "comida" ? pendientesDeUso(a) : pendientesDeSemana(a).filter((q) => q.id === "seguridad_casa");
}

/** Las que se ofrecen hoy. Al cerrar el día (tema «dia»), primero el ánimo. */
export function lasDeHoy(a: Answers, estado: EstadoCortas, alCierre = false): Question[] {
  const cupo = Math.max(0, POR_DIA - estado.vistas);
  const veces = (q: Question) => estado.saltadas[q.id] ?? 0;
  const peso = (q: Question) => veces(q) * 2 - (alCierre && ANIMO.includes(q.id) ? 1 : 0);
  return pendientesDeSemana(a)
    .filter((q) => veces(q) < SALTOS_MAXIMOS)
    .sort((x, y) => peso(x) - peso(y))
    .slice(0, cupo);
}

export function trasResponder(e: EstadoCortas): EstadoCortas {
  return { ...e, vistas: e.vistas + 1 };
}
export function trasSaltar(e: EstadoCortas, id: string): EstadoCortas {
  return { ...e, vistas: e.vistas + 1, saltadas: { ...e.saltadas, [id]: (e.saltadas[id] ?? 0) + 1 } };
}

const EVENTO = "im-preguntas-cortas";
const clave = (patientId: string) => `im-preguntas-cortas:${patientId}`;
export function leerEstado(patientId: string, hoy: string): EstadoCortas {
  try {
    const v = JSON.parse(localStorage.getItem(clave(patientId)) ?? "null") as EstadoCortas | null;
    return alDia(v && typeof v.fecha === "string" ? v : null, hoy);
  } catch {
    return estadoInicial(hoy);
  }
}
export function guardarEstado(patientId: string, e: EstadoCortas) {
  try {
    localStorage.setItem(clave(patientId), JSON.stringify(e));
  } catch {
    // Sin almacenamiento: el cupo vale hasta recargar.
  }
  window.dispatchEvent(new Event(EVENTO));
}
export function escucharEstado(f: () => void): () => void {
  window.addEventListener(EVENTO, f);
  return () => window.removeEventListener(EVENTO, f);
}
