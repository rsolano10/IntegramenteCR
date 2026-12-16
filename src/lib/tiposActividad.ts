// Tipos de actividad: cómo se hace (el módulo dice qué entrena). La familia
// los ve con su nombre corto. Ver business/TIPOS_DE_ACTIVIDAD.md. Sin
// dependencias, para poder usarlo en pruebas.
export type ResourceTipo = "paso_a_paso" | "ejercicio" | "juego_mente" | "juego_movimiento" | "habito" | "conocer";

export const TIPOS: ResourceTipo[] = ["paso_a_paso", "ejercicio", "juego_mente", "juego_movimiento", "habito", "conocer"];

// Para el equipo: qué es.
export const tipoLabel: Record<ResourceTipo, string> = {
  paso_a_paso: "Actividad paso a paso",
  ejercicio: "Ejercicio acompañado",
  juego_mente: "Juego para la mente",
  juego_movimiento: "Juego en movimiento",
  habito: "Hábito de la semana",
  conocer: "Para conocer el programa",
};

// Para la familia: qué va a hacer.
export const tipoFamilia: Record<ResourceTipo, string> = {
  paso_a_paso: "Juntos",
  ejercicio: "Ejercicio",
  juego_mente: "Juego",
  juego_movimiento: "Juego en movimiento",
  habito: "Para la semana",
  conocer: "Para conocer",
};

// Los valores viejos del enum (antes del 16 de diciembre de 2026), por si
// alguno queda en un borrador guardado.
export function tipoDe(t: string | null | undefined): ResourceTipo {
  if (t && (TIPOS as string[]).includes(t)) return t as ResourceTipo;
  return t === "video" ? "conocer" : "paso_a_paso";
}

// Tiene un video cargado (archivo o enlace), no solo el tipo de medio.
export const tieneVideo = (r: { media_kind?: string | null; storage_path?: string | null; external_url?: string | null }) =>
  r.media_kind === "video" && !!(r.storage_path || r.external_url);
