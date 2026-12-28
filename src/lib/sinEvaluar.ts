import type { Answers } from "./onboardingSchema";

// Una respuesta vacía o «No lo sé» no es una buena noticia. Antes contaba
// como verde; ahora, si falta una respuesta clave de un eje, el eje no puede
// ser verde: queda al menos en amarillo hasta saberlo. Misma regla que
// compute_clinical_tiers (migración 20270102010000_cuestionario_dos_tiempos).
export type EjeClinico = "cognitivo" | "fisico" | "funcional" | "nutricional";

export const CLAVES_EJE: Record<EjeClinico, string[]> = {
  cognitivo: ["memoria_reciente_funcional", "atencion_funcional", "comprension_consignas", "organizacion_decisiones", "comunicacion_expresiva"],
  fisico: ["movilidad_dentro_casa", "levantarse_silla", "equilibrio_de_pie", "caidas_ultimos_6_meses"],
  funcional: ["avdi_finanzas", "avdi_compras_organizacion", "avdi_preparacion_alimentos", "avdi_telefono", "avdi_agenda_responsabilidades"],
  // Tragar bien: lo único de la comida que se pregunta siempre al inicio.
  nutricional: ["dificultades_alimentacion"],
};

// Se preguntan en la primera semana. No cambian el color (un amarillo de
// nutrición le dice al equipo «tiene riesgo nutricional», y sería falso):
// se muestran como «sin evaluar» en la ficha.
const COMIDA_POR_CONTAR = ["regularidad_alimentacion", "cambio_apetito", "patron_hidratacion"];

const falta = (a: Answers, k: string) => {
  const v = a[k];
  if (Array.isArray(v)) return v.length === 0 || v.includes("no_se");
  return typeof v !== "string" || v === "" || v === "no_se";
};

/** Las respuestas clave que faltan para que el eje pueda ser verde. */
export function clavesSinRespuesta(a: Answers, eje: EjeClinico): string[] {
  // En silla de ruedas o en cama no se pregunta el equilibrio de pie.
  const sinPie = a.movilidad_dentro_casa === "silla_ruedas" || a.movilidad_dentro_casa === "cama";
  return CLAVES_EJE[eje].filter((k) => falta(a, k) && !(k === "equilibrio_de_pie" && sinPie));
}

const NOMBRE: Record<EjeClinico, string> = { cognitivo: "Memoria y comunicación", fisico: "Movimiento", funcional: "Actividades cotidianas", nutricional: "Alimentación" };

/** Para el equipo: qué no se sabe todavía, por eje. */
export function sinEvaluar(a: Answers): { eje: EjeClinico; nombre: string; claves: string[] }[] {
  return (Object.keys(CLAVES_EJE) as EjeClinico[])
    .map((eje) => ({ eje, nombre: NOMBRE[eje], claves: [...clavesSinRespuesta(a, eje), ...(eje === "nutricional" ? COMIDA_POR_CONTAR.filter((k) => falta(a, k)) : [])] }))
    .filter((x) => x.claves.length > 0);
}
