// Cognición: lo que puede parecer deterioro sin serlo (evaluación
// neuropsicológica 2026-12-23, punto 3). Si la persona se comunica con
// palabras sueltas porque tuvo un derrame (afasia) o tiene Parkinson, o no
// sigue una consigna porque no oye o no ve bien, el cuestionario la marcaría
// en rojo cognitivo sin que lo sea. En ese caso el eje queda en amarillo
// hasta que el equipo lo revise (aparece en el Panel y en la valoración).
// Solo cuando TODOS los criterios rojos tienen otra explicación posible: si
// además hay olvidos constantes, el rojo se mantiene.
// Misma regla en SQL: public.revision_cognitiva (migración
// 20261224210000_confusores_cognitivos.sql). Puro; lo prueban
// confusores.test.ts y expedienteEje.test.ts.
import type { Answers } from "./onboardingSchema";

export type Confusor = "derrame" | "parkinson" | "oido" | "vista";
export const CONFUSOR_LABEL: Record<Confusor, string> = {
  derrame: "un derrame (puede afectar el lenguaje)",
  parkinson: "Parkinson (puede afectar la voz y el habla)",
  oido: "dificultades para oír",
  vista: "dificultades para ver",
};

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function confusoresDe(a: Answers): Confusor[] {
  const ant = lista(a.antecedentes_medicos);
  const ev = lista(a.eventos_salud_ultimo_anio);
  const vo = lista(a.vista_oido);
  const out: Confusor[] = [];
  if (ant.includes("derrame_microinfartos") || ev.includes("derrame")) out.push("derrame");
  if (ant.includes("parkinson")) out.push("parkinson");
  if (vo.includes("oye_poco") || ant.includes("audicion")) out.push("oido");
  if (vo.includes("ve_poco") || ant.includes("vision")) out.push("vista");
  return out;
}

// Qué criterio rojo puede explicarse por qué.
const EXPLICAN: Record<"comunicacion_expresiva" | "comprension_consignas", Confusor[]> = {
  comunicacion_expresiva: ["derrame", "parkinson", "oido"],
  comprension_consignas: ["oido", "vista"],
};
// Las preguntas de donde salen los confusores (para mostrarlas al revisar).
export const CLAVES_CONFUSORES = ["antecedentes_medicos", "eventos_salud_ultimo_anio", "vista_oido"];

export interface RevisionCognitiva {
  criterios: { clave: keyof typeof EXPLICAN; causas: Confusor[] }[];
}

export function revisionCognitiva(a: Answers): RevisionCognitiva | null {
  const rojoNoExplicable =
    a.memoria_reciente_funcional === "recordatorio_constante" || a.atencion_funcional === "periodos_muy_cortos" || a.organizacion_decisiones === "otra_decide";
  if (rojoNoExplicable) return null;
  const conf = confusoresDe(a);
  const criterios: RevisionCognitiva["criterios"] = [];
  const rojos: (keyof typeof EXPLICAN)[] = [];
  if (a.comunicacion_expresiva === "palabras_gestos" || a.comunicacion_expresiva === "muchas_dificultades") rojos.push("comunicacion_expresiva");
  if (a.comprension_consignas === "otra_guia_completa") rojos.push("comprension_consignas");
  for (const k of rojos) {
    const causas = EXPLICAN[k].filter((c) => conf.includes(c));
    if (!causas.length) return null;
    criterios.push({ clave: k, causas });
  }
  return criterios.length ? { criterios } : null;
}

const QUE: Record<keyof typeof EXPLICAN, string> = { comunicacion_expresiva: "La comunicación", comprension_consignas: "Necesitar guía en toda la actividad" };
const juntar = (l: string[]) => (l.length <= 1 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} o ${l[l.length - 1]}`);
export function textoRevision(r: RevisionCognitiva): string {
  return `${r.criterios.map((c) => `${QUE[c.clave]} puede deberse a ${juntar(c.causas.map((x) => CONFUSOR_LABEL[x]))}`).join(". ")}. Queda en amarillo hasta que el equipo lo revise.`;
}
