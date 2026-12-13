import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useSession } from "./useSession";
import { useMyPatient } from "./useMyPatient";
import { esParaMi } from "./paraMi";
import type { Answers } from "./onboardingSchema";

// Las respuestas guardadas del cuestionario de una persona. Misma clave que
// usa FamiliarShell, así se pide una sola vez.
export function useRespuestasGuardadas(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["onboarding-answers", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("answers").eq("patient_id", patientId!).maybeSingle();
      if (error) throw error;
      return (data?.answers ?? {}) as Answers;
    },
    enabled: !!patientId,
  });
}

// true cuando quien usa la cuenta es la propia persona que hace las
// actividades: la app le habla de vos y nunca de «tu familiar».
export function useParaMi(): boolean {
  return useParaMiEstado().paraMi;
}

// Igual, con `cargando` mientras llegan las respuestas guardadas (para no
// mostrar un instante la pregunta equivocada).
export function useParaMiEstado(): { paraMi: boolean; cargando: boolean } {
  const session = useSession();
  const { data: paciente, isPending: cargandoPaciente } = useMyPatient();
  const { data: respuestas, isPending: cargandoRespuestas } = useRespuestasGuardadas(paciente?.id);
  if (session.status !== "authed") return { paraMi: false, cargando: session.status === "loading" };
  const paraMi = esParaMi({
    rolCuenta: session.profile.role,
    paraCuenta: session.session.user.user_metadata?.para,
    rolRespondente: respuestas?.rol_respondente,
  });
  return { paraMi, cargando: cargandoPaciente || (!!paciente && cargandoRespuestas) };
}
