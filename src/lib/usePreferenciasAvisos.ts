import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { Preferencias } from "./avisosPlan";

// Las preferencias de avisos de la cuenta (Mi cuenta → Avisos y la campana).
export interface Participante {
  patient_id: string;
  nombre: string;
  activo: boolean;
}
export interface Respuesta extends Preferencias {
  participantes: Participante[];
}

export function usePreferenciasAvisos(habilitado: boolean) {
  return useQuery({
    queryKey: ["preferencias-avisos"],
    enabled: habilitado,
    queryFn: async () => {
      const [{ data, error }, { count }] = await Promise.all([
        supabase.rpc("preferencias_avisos"),
        supabase.from("push_tokens").select("token", { count: "exact", head: true }),
      ]);
      if (error) throw error;
      return { prefs: data as Respuesta, conTelefono: (count ?? 0) > 0 };
    },
  });
}

