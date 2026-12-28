import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useMyPatient } from "./useMyPatient";
import type { NivelCognitivo } from "./mediaResources";
import type { NutricionFlags, Ruta, Supervision } from "./reglasRecursos";

export interface PerfilRecursosRpc {
  etapas: NivelCognitivo[];
  // Solo para la clínica (la familia recibe solo la etapa).
  etapaOverride?: NivelCognitivo | null;
  ruta?: Ruta | null;
  rutaOverride?: Ruta | null;
  supervision?: Supervision | null;
  nutricion?: NutricionFlags | null;
  // Indicaciones de alimentación que contó la familia, sin confirmar (clínica).
  porConfirmar?: string[];
  // Lo que contó la familia (cuestionario): metas, vista y oído.
  metas?: string[];
  metasOtra?: string | null;
  vistaOido?: string[];
  antecedentes?: string[];
}

export async function cargarPerfilRecursos(id: string | null): Promise<PerfilRecursosRpc | null> {
  const { data, error } = await supabase.rpc("perfil_recursos", id ? { p_patient_id: id } : {});
  if (error) throw error;
  return (data ?? null) as PerfilRecursosRpc | null;
}

// Perfil para recursos (RPC perfil_recursos). Sin paciente: el de la cuenta
// que mira (familia o participante), que solo trae la etapa cognitiva.
export function usePerfilRecursos(patientId?: string | null) {
  // Sin paciente (familia o participante): el del familiar activo.
  const { data: myPatient } = useMyPatient();
  const id = patientId ?? myPatient?.id ?? null;
  return useQuery({
    queryKey: ["perfil-recursos", id ?? "propio"],
    queryFn: () => cargarPerfilRecursos(id),
    staleTime: 5 * 60 * 1000,
  });
}
