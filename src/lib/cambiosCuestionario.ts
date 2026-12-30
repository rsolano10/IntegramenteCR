// Qué cambió entre una versión del cuestionario y la siguiente, en palabras.
// Puro, con pruebas.
import { questions, resolveText, type Answers, type Option } from "./onboardingSchema";

export interface CambioGuardado {
  id: string;
  antes: unknown;
  despues: unknown;
}

export function textoRespuesta(id: string, v: unknown, answers: Answers = {}): string {
  const lista = (Array.isArray(v) ? v : [v]).filter((x) => typeof x === "string" && x.trim()) as string[];
  if (!lista.length) return "Sin respuesta";
  const q = questions.find((x) => x.id === id);
  const ops: Option[] = typeof q?.options === "function" ? q.options(answers) : (q?.options ?? []);
  return lista.map((x) => ops.find((o) => o.value === x)?.label ?? x).join(", ");
}

export function cambiosEnPalabras(cambios: CambioGuardado[], answers: Answers = {}) {
  return cambios.flatMap((c) => {
    const q = questions.find((x) => x.id === c.id);
    if (!q) return [];
    const antes = textoRespuesta(c.id, c.antes, answers);
    const despues = textoRespuesta(c.id, c.despues, answers);
    return antes === despues ? [] : [{ id: c.id, pregunta: resolveText(q.title, answers) ?? c.id, antes, despues }];
  });
}
