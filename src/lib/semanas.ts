import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { contarHechas } from "./estadoActividad";
import { semanaTerminada } from "./planWeek";
import { planVigente } from "../../supabase/functions/_shared/planVigente.ts";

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
  origen: string | null;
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
        .select("id, publish_at, origen, family_reviewed_at, plan_tasks(estado)")
        .eq("patient_id", patientId!)
        .eq("status", "published")
        .lte("publish_at", new Date().toISOString())
        .order("publish_at", { ascending: false });
      if (error) throw error;
      const filas = (data ?? []) as Fila[];
      const vigente = planVigente(filas);
      const orden = vigente ? [vigente, ...filas.filter((p) => p !== vigente)] : filas;
      return orden.map((p) => {
        const tareas = p.plan_tasks ?? [];
        return {
          id: p.id,
          publish_at: p.publish_at,
          family_reviewed_at: p.family_reviewed_at,
          total: tareas.length,
          hechas: contarHechas(tareas),
          enCurso: p === vigente && !semanaTerminada(p.publish_at),
        } satisfies SemanaConAvance;
      });
    },
    enabled: !!patientId,
    // El avance de esta semana cambia con cada actividad registrada.
    refetchOnMount: "always",
  });
}
