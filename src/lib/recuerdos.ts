import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";

// El álbum de la familia: lo que la persona contó en una actividad, escrito
// o como nota de voz. Solo lo ven las cuentas vinculadas a esa persona.

export interface Recuerdo {
  id: string;
  patient_id: string;
  plan_task_id: string | null;
  codigo: string | null;
  titulo: string;
  texto: string | null;
  salieron: string[];
  audio_path: string | null;
  audio_segundos: number | null;
  created_at: string;
}

export interface NuevoRecuerdo {
  patientId: string;
  planTaskId: string | null;
  codigo: string | null;
  titulo: string;
  texto: string;
  salieron: string[];
  audio: { blob: Blob; segundos: number } | null;
}

const BUCKET = "recuerdos";

function extension(tipo: string): string {
  if (tipo.includes("mp4") || tipo.includes("aac")) return "m4a";
  if (tipo.includes("ogg")) return "ogg";
  if (tipo.includes("mpeg")) return "mp3";
  if (tipo.includes("wav")) return "wav";
  return "webm";
}

// ¿Hay algo que guardar? (Un texto o una nota de voz.)
export const hayRecuerdo = (texto: string, audio: Blob | null) => texto.trim().length > 0 || !!audio;

export async function guardarRecuerdo(r: NuevoRecuerdo): Promise<void> {
  if (!hayRecuerdo(r.texto, r.audio?.blob ?? null)) return;
  let audio_path: string | null = null;
  if (r.audio) {
    const tipo = r.audio.blob.type.split(";")[0] || "audio/webm";
    audio_path = `${r.patientId}/${crypto.randomUUID()}.${extension(tipo)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(audio_path, r.audio.blob, { contentType: tipo, upsert: false });
    if (error) throw error;
  }
  const fila = {
    patient_id: r.patientId,
    plan_task_id: r.planTaskId,
    codigo: r.codigo,
    titulo: r.titulo,
    texto: r.texto.trim() || null,
    salieron: r.salieron,
    audio_path,
    audio_segundos: r.audio ? Math.round(r.audio.segundos) : null,
  };
  // Si repiten la actividad del plan, el recuerdo nuevo reemplaza al anterior.
  if (r.planTaskId) {
    const { data: previo } = await supabase.from("recuerdos").select("id, audio_path").eq("plan_task_id", r.planTaskId).maybeSingle();
    if (previo) {
      const { error } = await supabase.from("recuerdos").update(fila).eq("id", previo.id);
      if (error) throw error;
      if (previo.audio_path && previo.audio_path !== audio_path) await supabase.storage.from(BUCKET).remove([previo.audio_path]);
      return;
    }
  }
  const { error } = await supabase.from("recuerdos").insert(fila);
  if (error) throw error;
}

export function useRecuerdos(patientId: string | undefined) {
  return useQuery({
    queryKey: ["recuerdos", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recuerdos")
        .select("id, patient_id, plan_task_id, codigo, titulo, texto, salieron, audio_path, audio_segundos, created_at")
        .eq("patient_id", patientId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Recuerdo[];
    },
    staleTime: 60 * 1000,
  });
}

// Enlace temporal para escuchar una nota de voz (el bucket es privado).
export function useAudioRecuerdo(path: string | null) {
  return useQuery({
    queryKey: ["recuerdo-audio", path],
    enabled: !!path,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 50 * 60 * 1000,
  });
}

export function useBorrarRecuerdo(patientId: string | undefined) {
  const qc = useQueryClient();
  return async (r: Recuerdo) => {
    const { error } = await supabase.from("recuerdos").delete().eq("id", r.id);
    if (error) throw error;
    if (r.audio_path) await supabase.storage.from(BUCKET).remove([r.audio_path]);
    await qc.invalidateQueries({ queryKey: ["recuerdos", patientId] });
  };
}

export function useInvalidarRecuerdos(patientId: string | undefined) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["recuerdos", patientId] });
}
