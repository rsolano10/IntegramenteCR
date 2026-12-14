import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { usePendingReviews, useCurrentPlanMeta } from "./usePlan";
import { useEstadoAvisos } from "./useEstadoAvisos";
import { esNativa } from "./plataforma";
import { usePreferenciasAvisos } from "./usePreferenciasAvisos";
import type { FuentesAvisos } from "./avisosCuenta";
import type { MyPatient } from "./useMyPatient";

// Lo que alimenta la campana además del estado de la cuenta: semanas por
// evaluar, mensajes del equipo, la semana en curso y los avisos del teléfono.
export function useFuentesAvisos(patient: MyPatient | null | undefined): FuentesAvisos {
  const pid = patient?.id;
  const { data: porEvaluar } = usePendingReviews(pid);
  const { data: actual } = useCurrentPlanMeta(pid);
  const { data: mensajes } = useQuery({
    queryKey: ["mensajes-equipo", pid],
    enabled: !!pid,
    queryFn: async () => {
      const desde = new Date(Date.now() - 14 * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("plans")
        .select("id, publish_at")
        .eq("patient_id", pid!)
        .not("feedback_mensaje", "is", null)
        .gte("reviewed_at", desde)
        .order("publish_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((p) => ({ id: p.id as string, publishAt: p.publish_at as string }));
    },
  });
  // Los avisos del teléfono solo importan en la app y si eligieron que avise la app.
  const { estado } = useEstadoAvisos();
  const { data: prefs } = usePreferenciasAvisos(esNativa);
  const canalApp = !prefs || prefs.prefs.canal === "app";
  const telefono = esNativa && canalApp && (estado === "sin-pedir" || estado === "bloqueados") ? estado : null;

  return {
    porEvaluar: porEvaluar ?? [],
    mensajes: mensajes ?? [],
    semanaActual: actual ? { id: actual.id, publishAt: actual.publish_at } : null,
    telefono,
  };
}
