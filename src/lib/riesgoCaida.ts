import type { Answers } from "./onboardingSchema";

// Riesgo de caída a partir del cuestionario: antecedentes, equilibrio y
// medicamentos. Puro (sin Supabase): lo usan el motor clínico (ruta física),
// la ficha de la clínica y el resumen para el médico.
//
// La regla que cambia la ruta, igual en SQL (compute_clinical_tiers,
// migración 20261224100000_geriatria.sql):
//   · alto → ruta roja (actividades sentadas) hasta que un profesional fije
//     la ruta a mano (tier_override_fisico): esa es la aprobación.
//   · un medicamento de riesgo o 5 o más medicamentos → ruta al menos amarilla.
// Las caídas con lesión siguen su propio camino (alerta y valoración): el
// manual de gerontogimnasia pide no pasarlas a sentado de forma automática.
//
// No es una escala validada: ordena lo que contó la familia para que el
// equipo decida. La valoración clínica queda en el backlog.

export type NivelRiesgo = "alto" | "moderado" | "bajo";

export interface RiesgoCaida {
  nivel: NivelRiesgo;
  motivos: string[];
  /** Algún medicamento suma al riesgo. */
  porMedicamentos: boolean;
}

// Opciones de la pregunta «medicamentos_riesgo_caida».
export const MEDICAMENTOS_RIESGO: { value: string; label: string }[] = [
  { value: "dormir_nervios", label: "Para dormir o para los nervios (por ejemplo clonazepam, alprazolam, diazepam o zolpidem)" },
  { value: "animo", label: "Para el ánimo o psiquiátricos (antidepresivos, antipsicóticos)" },
  { value: "dolor_fuerte", label: "Para el dolor fuerte (tramadol, codeína, morfina)" },
  { value: "presion", label: "Para la presión, el corazón o para orinar (diuréticos)" },
  { value: "azucar", label: "Insulina o pastillas para el azúcar" },
];

// Los que dan sueño, mareo o lentitud: pesan más.
export const MEDICAMENTOS_SEDANTES = ["dormir_nervios", "animo", "dolor_fuerte"];
const MEDICAMENTOS_PRESION_AZUCAR = ["presion", "azucar"];
export const POLIFARMACIA = ["5_9", "10_mas"];

const lista = (v: unknown): string[] => (Array.isArray(v) ? v : []);
const en = (v: unknown, valores: string[]) => typeof v === "string" && valores.includes(v);

export function riesgoCaida(a: Answers): RiesgoCaida {
  const motivos: string[] = [];
  const meds = lista(a.medicamentos_riesgo_caida);
  const sedantes = meds.some((m) => MEDICAMENTOS_SEDANTES.includes(m));
  const presionAzucar = meds.some((m) => MEDICAMENTOS_PRESION_AZUCAR.includes(m));
  const polifarmacia = en(a.cantidad_medicamentos, POLIFARMACIA);

  const variasCaidas = a.caidas_ultimos_6_meses === "varias_veces";
  if (variasCaidas) motivos.push("Varias caídas en los últimos seis meses");
  if (a.caidas_ultimos_6_meses === "una_vez") motivos.push("Una caída en los últimos seis meses");
  if (a.caidas_ultimos_6_meses === "casi_cae") motivos.push("Estuvo a punto de caerse en los últimos seis meses");
  const inestable = en(a.equilibrio_de_pie, ["pierde_a_veces", "necesita_sostenido", "no_puede_pie"]);
  if (inestable) motivos.push("Pierde el equilibrio de pie o necesita que le sostengan");
  const levantarse = en(a.levantarse_silla, ["supervision", "ayuda_fisica", "no_logra"]);
  if (levantarse) motivos.push("Necesita ayuda o supervisión para levantarse de una silla");
  const miedo = a.disposicion_movimiento === "temor_caerse";
  if (miedo) motivos.push("Tiene miedo de caerse");
  if (sedantes) motivos.push("Toma medicamentos que pueden dar sueño o mareo (para dormir, los nervios, el ánimo o el dolor fuerte)");
  if (presionAzucar) motivos.push("Toma medicamentos para la presión o el azúcar, que pueden bajarlos de más");
  if (polifarmacia) motivos.push(a.cantidad_medicamentos === "10_mas" ? "Toma 10 o más medicamentos distintos al día" : "Toma 5 o más medicamentos distintos al día");

  const antecedente = en(a.caidas_ultimos_6_meses, ["casi_cae", "una_vez"]) || inestable || levantarse || miedo;
  const alto = variasCaidas || (antecedente && (sedantes || polifarmacia));
  const nivel: NivelRiesgo = alto ? "alto" : motivos.length > 0 ? "moderado" : "bajo";
  return { nivel, motivos, porMedicamentos: sedantes || presionAzucar || polifarmacia };
}

// Para el motor clínico: ¿el riesgo obliga a una ruta mínima?
export function rutaMinimaPorRiesgo(a: Answers): "rojo" | "amarillo" | null {
  const r = riesgoCaida(a);
  if (r.nivel === "alto") return "rojo";
  if (r.porMedicamentos) return "amarillo";
  return null;
}
