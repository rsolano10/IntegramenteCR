import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Etapa, InstrumentoId } from "./instrumentos";

// Valoraciones clínicas (IQCODE, Lawton, GDS-15, CDR, GDS/FAST), lo que la
// clínica tiene que mirar por persona y los cambios de perfil. Solo clínica
// y equipo: la familia nunca ve puntajes. Migración
// 20261224220000_valoraciones_clinicas.sql.

export interface ValoracionClinica {
  id: string;
  patient_id: string;
  instrumento: InstrumentoId;
  respuestas: Record<string, string>;
  puntaje: number;
  resultado: string | null;
  momento: "linea_base" | "control";
  etapa: Etapa | null;
  nota: string | null;
  aplicada_en: string;
  aplicada_por: string | null;
  autor: { nombre: string } | null;
}

export function useValoracionesClinicas(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["valoraciones-clinicas", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valoraciones_clinicas")
        .select("id, patient_id, instrumento, respuestas, puntaje, resultado, momento, etapa, nota, aplicada_en, aplicada_por, autor:profiles!valoraciones_clinicas_aplicada_por_fkey(nombre)")
        .eq("patient_id", patientId!)
        .order("aplicada_en", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ValoracionClinica[];
    },
  });
}

export function useGuardarValoracionClinica() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { patientId: string; instrumento: InstrumentoId; respuestas: Record<string, string>; puntaje: number; resultado: string; nota?: string; fecha?: string; etapa?: Etapa | null }) => {
      const { error } = await supabase.rpc("guardar_valoracion_clinica", {
        p_patient: x.patientId,
        p_instrumento: x.instrumento,
        p_respuestas: x.respuestas,
        p_puntaje: x.puntaje,
        p_resultado: x.resultado,
        p_nota: x.nota?.trim() || null,
        p_fecha: x.fecha || null,
        p_etapa: x.etapa ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      for (const k of ["valoraciones-clinicas", "pendientes-clinicos", "valoracion", "patients", "perfil-recursos"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}

export function useBorrarValoracionClinica() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("borrar_valoracion_clinica", { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["valoraciones-clinicas"] });
      qc.invalidateQueries({ queryKey: ["pendientes-clinicos"] });
    },
  });
}

export type TipoPendienteClinico =
  | "cognitivo_a_revisar" | "valoracion_inicial" | "valoracion_control" | "etapa_sin_confirmar" | "perfil_cambio" | "nivel"
  // Nutrición (pendientes_nutricion, migración 20261225000000_nutricion.sql).
  | "nutricion_indicacion" | "nutricion_peso" | "nutricion_ingesta" | "nutricion_medida" | "mna_sf" | "receta_ia" | "menu_ia"
  // El área de Nutrición (pendientes_nutricion_area, migración 20261230000000).
  | "composicion" | "resumen_nutricion" | "nutricion_musculo" | "menu_falta"
  // Lo físico (pendientes_fisicos, migración 20261227000000).
  | "silla30" | "esfuerzo_alto";
export interface PendienteClinico {
  patient_id: string;
  nombre: string;
  motivos: { tipo: TipoPendienteClinico; texto: string }[];
  desde: string | null;
}

export function usePendientesClinicos(enabled = true) {
  return useQuery({
    queryKey: ["pendientes-clinicos"],
    enabled,
    queryFn: async () => {
      // Los de nutrición y los físicos vienen de su propia función y se suman por persona.
      const [cl, nu, fi, ar] = await Promise.all([supabase.rpc("pendientes_clinicos"), supabase.rpc("pendientes_nutricion"), supabase.rpc("pendientes_fisicos"), supabase.rpc("pendientes_nutricion_area")]);
      if (cl.error) throw cl.error;
      const otros = [nu, fi, ar].flatMap((x) => (x.error ? [] : ((x.data ?? []) as PendienteClinico[])));
      return unirPendientes((cl.data ?? []) as PendienteClinico[], otros);
    },
  });
}

export interface CambioPerfil {
  id: number;
  antes: Record<string, string | null>;
  despues: Record<string, string | null>;
  created_at: string;
}
export function useHistorialPerfil(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["historial-perfil", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("historial_perfil").select("id, antes, despues, created_at").eq("patient_id", patientId!).order("id", { ascending: false }).limit(10);
      if (error) throw error;
      return (data ?? []) as CambioPerfil[];
    },
  });
}

// Une dos listas de pendientes por persona (la fecha más vieja manda).
export function unirPendientes(a: PendienteClinico[], b: PendienteClinico[]): PendienteClinico[] {
  const por = new Map<string, PendienteClinico>();
  for (const p of [...a, ...b]) {
    const prev = por.get(p.patient_id);
    if (!prev) {
      por.set(p.patient_id, { ...p, motivos: [...p.motivos] });
      continue;
    }
    prev.motivos.push(...p.motivos);
    if (p.desde && (!prev.desde || p.desde < prev.desde)) prev.desde = p.desde;
  }
  return [...por.values()];
}
