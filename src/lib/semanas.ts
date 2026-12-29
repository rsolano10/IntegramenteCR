import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { contarHechas } from "./estadoActividad";
import { semanaTerminada } from "./planWeek";

export interface SemanaConAvance {
  id: string;
  publish_at: string;
  family_reviewed_at: string | null;
  hechas: number;
  total: number;
  /** La semana de ahora: todavía no terminó. */
  enCurso: boolean;
}

interface Fila {
  id: string;
  publish_at: string;
  family_reviewed_at: string | null;
  plan_tasks: { estado: string }[] | null;
}

// Las semanas publicadas, de la más reciente a la más vieja, con la que está
// en curso primero (si no terminó).
export function useSemanas(patientId: string | undefined) {
  return useQuery({
    queryKey: ["semanas", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("id, publish_at, family_reviewed_at, plan_tasks(estado)")
        .eq("patient_id", patientId!)
        .eq("status", "published")
        .lte("publish_at", new Date().toISOString())
        .order("publish_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as Fila[]).map((p, i) => {
        const tareas = p.plan_tasks ?? [];
        return {
          id: p.id,
          publish_at: p.publish_at,
          family_reviewed_at: p.family_reviewed_at,
          total: tareas.length,
          hechas: contarHechas(tareas),
          enCurso: i === 0 && !semanaTerminada(p.publish_at),
        } satisfies SemanaConAvance;
      });
    },
    enabled: !!patientId,
    // El avance de esta semana cambia con cada actividad registrada.
    refetchOnMount: "always",
  });
}
