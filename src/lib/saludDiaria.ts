import type { Answers } from "./onboardingSchema";

// Orina, alcohol y manejo de vehículo (evaluación 2026-12-24): temas que las
// familias rara vez cuentan si nadie los pregunta. Informan al equipo; no
// cambian semáforos ni le muestran nada a la familia.
export const OPCIONES_ORINA = [
  { value: "no", label: "No" },
  { value: "a_veces", label: "A veces" },
  { value: "con_frecuencia", label: "Con frecuencia" },
  { value: "usa_proteccion", label: "Usa pañal o protección" },
  { value: "no_se", label: "No lo sé" },
];
export const OPCIONES_ALCOHOL = [
  { value: "no", label: "No toma" },
  { value: "ocasional", label: "De vez en cuando" },
  { value: "varias_semana", label: "Varias veces por semana" },
  { value: "todos_dias", label: "Todos los días" },
  { value: "prefiere_no_decir", label: "Prefiero no responder" },
  { value: "no_se", label: "No lo sé" },
];
export const OPCIONES_CONDUCE = [
  { value: "no_conduce", label: "No maneja" },
  { value: "dejo", label: "Dejó de manejar" },
  { value: "si_sin_cambios", label: "Sí, sin dificultades" },
  { value: "si_con_cambios", label: "Sí, pero hemos notado cambios (se pierde, golpes o sustos)" },
  { value: "no_se", label: "No lo sé" },
];

const ORINA: Record<string, string> = {
  a_veces: "A veces tiene escapes de orina o no llega a tiempo: dejar el baño cerca y a la mano antes de la actividad",
  con_frecuencia: "Tiene escapes de orina con frecuencia: conviene que lo valore su médico, y planear pausas para ir al baño",
  usa_proteccion: "Usa pañal o protección: planear pausas para ir al baño",
};
const ALCOHOL: Record<string, string> = {
  varias_semana: "Toma alcohol varias veces por semana: tenerlo en cuenta con sus medicamentos, el equilibrio y la memoria",
  todos_dias: "Toma alcohol todos los días: conviene hablarlo con su médico por los medicamentos, las caídas y la memoria",
};

/** Para la clínica: qué tener en cuenta, en pocas palabras. */
export function notasSaludDiaria(a: Answers): string[] {
  const de = (m: Record<string, string>, v: unknown) => (typeof v === "string" ? m[v] : undefined);
  const manejo = a.conduce_vehiculo === "si_con_cambios" ? "Maneja y han notado cambios al hacerlo: conviene una valoración médica para conducir" : undefined;
  return [de(ORINA, a.control_orina), de(ALCOHOL, a.consumo_alcohol), manejo].filter((x): x is string => !!x);
}
