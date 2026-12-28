import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { usePendingReviews, useCurrentPlanMeta } from "./usePlan";
import { useEstadoAvisos } from "./useEstadoAvisos";
import { esNativa } from "./plataforma";
import { usePreferenciasAvisos } from "./usePreferenciasAvisos";
import type { FuentesAvisos } from "./avisosCuenta";
import type { MyPatient } from "./useMyPatient";
import { useSession } from "./useSession";
import { useParaMiEstado } from "./useParaMi";
import { useMisChequeos } from "./useChequeoCuidador";
import { useAreaNutricion } from "./useNutricionArea";
import { useDiaMenu } from "./useDiaMenu";
import { sumarDias } from "./menuNutricion";
import { hoyLocal } from "./nutricion";
import { mesDe, tocaChequeo } from "./chequeoCuidador";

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
  // «¿Cómo estás vos?»: solo a quien cuida (no a la propia persona).
  const session = useSession();
  const { paraMi, cargando: sinSaber } = useParaMiEstado();
  const cuida = session.status === "authed" && session.profile.role === "familiar" && !sinSaber && !paraMi && !!pid;
  const { data: chequeos, isSuccess: chequeosListos } = useMisChequeos(cuida);
  const chequeoMes = cuida && chequeosListos && tocaChequeo(chequeos?.[0]?.created_at) ? mesDe(new Date()) : null;

  // La revisión de los 6 meses del cuestionario.
  const { data: revisadoEn } = useQuery({
    queryKey: ["cuestionario-revisado", pid],
    enabled: !!pid && session.status === "authed" && session.profile.role === "familiar",
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("revisado_en").eq("patient_id", pid!).maybeSingle();
      if (error) throw error;
      return (data?.revisado_en as string | null) ?? null;
    },
  });

  // El menú de hoy o de ayer completo, sin evaluar.
  const { data: area } = useAreaNutricion(pid);
  const diaMenu = useDiaMenu(pid, !!area?.activa);
  const hoy = hoyLocal();
  const diasDeComida = diaMenu ? [hoy, sumarDias(hoy, -1)].filter((d) => diaMenu(d).estado === "completo").map((fecha) => ({ fecha, hoy: fecha === hoy })) : [];

  return {
    paraMi,
    diasDeComida,
    cuestionarioRevisadoEn: revisadoEn ?? null,
    porEvaluar: porEvaluar ?? [],
    mensajes: mensajes ?? [],
    semanaActual: actual ? { id: actual.id, publishAt: actual.publish_at } : null,
    telefono,
    chequeoMes,
  };
}
