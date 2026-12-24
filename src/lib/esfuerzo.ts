// Ejercicio: la «prueba de la conversación» al terminar (evaluación
// 2026-12-24). Es la forma más simple de saber si la intensidad fue la
// adecuada sin aparatos: moverse y poder conversar es moderado; no poder
// hablar es demasiado. La clínica ve la respuesta en la semana y un aviso si
// se repite (pendientes_fisicos). No cambia ningún semáforo.
export type Esfuerzo = "comodo" | "con_esfuerzo" | "no_podia";
export const NIVELES_ESFUERZO: { valor: Esfuerzo; texto: string; clinica: string }[] = [
  { valor: "comodo", texto: "Sí, sin problema", clinica: "podía conversar" },
  { valor: "con_esfuerzo", texto: "Sí, pero costaba", clinica: "le costaba conversar" },
  { valor: "no_podia", texto: "No podía", clinica: "no podía conversar" },
];
export const textoEsfuerzo = (v: unknown): string | null => NIVELES_ESFUERZO.find((n) => n.valor === v)?.clinica ?? null;
