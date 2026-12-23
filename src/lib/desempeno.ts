// Cambios en la forma de hacer las actividades de todos los días (terapia
// ocupacional): alguien puede seguir haciéndolo todo sin ayuda y, aun así,
// tardar más, cansarse o hacerlo más simple. Se pregunta a todos en el
// cuestionario. No cambia ningún semáforo: le avisa al equipo, porque la
// causa puede ser dolor, ánimo, vista o memoria. Puro, sin Supabase.

type Respuestas = Record<string, unknown>;
interface Opcion {
  value: string;
  label: string;
}

export const ACTIVIDADES_CON_CAMBIO: Opcion[] = [
  { value: "cocinar", label: "Cocinar" },
  { value: "banarse", label: "Bañarse" },
  { value: "vestirse", label: "Vestirse" },
  { value: "casa", label: "Las tareas de la casa" },
  { value: "dinero", label: "Manejar el dinero" },
  { value: "mandados", label: "Hacer mandados o salir" },
  { value: "rutina", label: "Organizar la rutina" },
  { value: "otra", label: "Otra actividad" },
];

export const TIPOS_CAMBIO: Opcion[] = [
  { value: "tarda_mas", label: "Tarda más" },
  { value: "se_cansa", label: "Se cansa más" },
  { value: "mas_simple", label: "Lo hace de forma más simple que antes" },
  { value: "queda_peor", label: "No le queda igual que antes" },
  { value: "cuesta_empezar", label: "Le cuesta empezar u organizarse" },
  { value: "recordatorios", label: "Hay que recordarle algunos pasos" },
  { value: "otro", label: "Otro cambio" },
];

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const etiquetas = (ops: Opcion[], v: unknown) => ops.filter((o) => lista(v).includes(o.value)).map((o) => o.label);
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export interface CambiosDesempeno {
  actividades: string[];
  tipos: string[];
  /** Hay un cambio aunque el semáforo funcional todavía esté en verde. */
  temprano: boolean;
}

export function cambiosDesempeno(a: Respuestas | null | undefined, funcional?: string | null): CambiosDesempeno | null {
  if (!a || a.cambio_desempeno !== "si") return null;
  return {
    actividades: etiquetas(ACTIVIDADES_CON_CAMBIO, a.actividades_con_cambio),
    tipos: etiquetas(TIPOS_CAMBIO, a.tipos_cambio_desempeno),
    temprano: funcional === "verde",
  };
}

// «En cocinar, vestirse: tarda más, se cansa más.»
export function textoCambios(c: CambiosDesempeno): string {
  const que = c.tipos.length ? c.tipos.map(minuscula).join(", ") : "sin detalle de qué cambió";
  return c.actividades.length ? `En ${c.actividades.map(minuscula).join(", ")}: ${que}.` : `Cambió la forma de hacer sus actividades: ${que}.`;
}

// ─── Cuánta ayuda necesitó (al cerrar una actividad de Vida diaria) ───
export type Ayuda = "sin_ayuda" | "recordatorios" | "ayuda_parcial" | "otra_persona";
export const NIVELES_AYUDA: { valor: Ayuda; familia: string; deVos: string; clinica: string }[] = [
  { valor: "sin_ayuda", familia: "Ninguna", deVos: "Ninguna", clinica: "sin ayuda" },
  { valor: "recordatorios", familia: "Recordarle pasos", deVos: "Recordarme pasos", clinica: "con recordatorios" },
  { valor: "ayuda_parcial", familia: "Ayudarle en partes", deVos: "Ayudarme en partes", clinica: "con ayuda en partes" },
  { valor: "otra_persona", familia: "Casi todo", deVos: "Casi todo", clinica: "la hizo casi toda otra persona" },
];

export const esAyuda = (v: unknown): v is Ayuda => NIVELES_AYUDA.some((n) => n.valor === v);
export const textoAyuda = (v: unknown): string | null => NIVELES_AYUDA.find((n) => n.valor === v)?.clinica ?? null;
