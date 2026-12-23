import type { ResourceModulo } from "./modulos";

// Metas funcionales: lo que la persona quiere seguir pudiendo hacer. Las
// elige la familia (o la persona) en el cuestionario, hasta 3 (la voz
// propia de las opciones está en vozPropia.ts). Cada meta
// dice qué tipos de actividad la sostienen: así la pantalla de una actividad
// puede decir «Para seguir cocinando». Puro, sin Supabase.

export interface Meta {
  value: string;
  label: string;
  /** Para la pantalla de la actividad: «Para seguir …». */
  para: string;
  modulos: ResourceModulo[];
}

export const METAS: Meta[] = [
  { value: "cocinar", label: "Cocinar", para: "Para seguir cocinando", modulos: ["nutricion", "cognicion"] },
  { value: "mandados", label: "Salir a hacer mandados", para: "Para seguir saliendo a hacer mandados", modulos: ["cognicion", "gerontogimnasia", "movimiento"] },
  { value: "caminar", label: "Caminar y pasear", para: "Para seguir caminando y paseando", modulos: ["gerontogimnasia", "movimiento"] },
  { value: "reuniones", label: "Ir a la iglesia, a reuniones o a un grupo", para: "Para seguir yendo a reuniones y grupos", modulos: ["musica", "reminiscencia"] },
  { value: "familia", label: "Compartir con la familia y los nietos", para: "Para seguir compartiendo con la familia", modulos: ["reminiscencia", "musica", "sentidos"] },
  { value: "casa", label: "Las tareas de la casa o las plantas", para: "Para seguir con las tareas de la casa", modulos: ["movimiento", "gerontogimnasia", "sentidos"] },
  { value: "dinero", label: "Manejar el dinero y las cuentas", para: "Para seguir manejando el dinero", modulos: ["cognicion"] },
  { value: "aseo", label: "Bañarse y vestirse sin ayuda", para: "Para seguir con el baño y el vestido sin ayuda", modulos: ["gerontogimnasia", "movimiento"] },
  { value: "leer_conversar", label: "Leer, conversar y seguir el hilo", para: "Para seguir leyendo y conversando", modulos: ["cognicion", "reminiscencia"] },
];

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

// Las metas elegidas, en el orden de la lista (las desconocidas se ignoran).
export function metasDe(valores: unknown): Meta[] {
  const v = lista(valores);
  return METAS.filter((m) => v.includes(m.value));
}

// La primera meta elegida que esta actividad sostiene.
export function metaDeActividad(valores: unknown, modulo: string | null | undefined): Meta | null {
  if (!modulo) return null;
  return metasDe(valores).find((m) => m.modulos.includes(modulo as ResourceModulo)) ?? null;
}

// Para la ficha y el resumen médico: las etiquetas, más la que escribieron.
export function etiquetasMetas(valores: unknown, otra?: unknown): string[] {
  const out = metasDe(valores).map((m) => m.label);
  if (lista(valores).includes("otra") && typeof otra === "string" && otra.trim()) out.push(otra.trim());
  return out;
}
