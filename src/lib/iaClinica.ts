import { supabase } from "./supabase";

// IA para el trabajo de la clínica (función `ia-clinica`). Siempre propone:
// nada se guarda ni se envía sin que una persona lo revise.

export interface BorradorRevision {
  que_paso: string;
  // Sin IA no hay mensaje: queda el sugerido de siempre.
  mensaje: string | null;
  cambios: string[];
}
export interface NotaOrdenada {
  observacion: string;
  acuerdo: string;
  proximo_paso: string;
}
export interface AvisoRecurso {
  tipo: "contraindicacion" | "ficha" | "lenguaje" | "fuente";
  texto: string;
}

interface Respuesta<T> {
  datos: T;
  // «reglas»: armado sin IA (sin permiso de la familia, IA apagada o sin respuesta).
  fuente: "ia" | "reglas";
}

async function llamar<T>(body: Record<string, unknown>): Promise<Respuesta<T>> {
  const { data, error } = await supabase.functions.invoke<Respuesta<T> & { error?: string }>("ia-clinica", { body });
  if (data?.error) throw new Error(data.error);
  if (error || !data) {
    const res = (error as { context?: Response } | null)?.context;
    const cuerpo = res ? await res.json().catch(() => null) : null;
    throw new Error((cuerpo as { error?: string } | null)?.error ?? "No se pudo. Probá de nuevo.");
  }
  return data;
}

export const borradorRevision = (planId: string) => llamar<BorradorRevision>({ accion: "revision_semana", planId });
export const preguntasIngreso = (patientId: string, contexto: unknown) => llamar<{ preguntas: string[] }>({ accion: "ingreso", patientId, contexto });
export const ordenarNota = (patientId: string, audio: string, mime: string) => llamar<NotaOrdenada>({ accion: "nota", patientId, audio, mime });
export const prerrevisarRecurso = (resourceId: string) => llamar<AvisoRecurso[]>({ accion: "recurso", resourceId });

export async function aBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
