import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useSession } from "./useSession";
import { useRespuestasGuardadas } from "./useParaMi";
import { hoyLocal } from "./nutricion";
import type { Answers } from "./onboardingSchema";
import type { MyPatient } from "./useMyPatient";
import { delTema, escucharEstado, lasDeHoy, leerEstado } from "./preguntasCortas";

const ESTADOS = ["pendiente_aprobacion", "en_demo", "activa"];

// Las respuestas, si esta cuenta puede verlas y sumar otras (quien administra
// la cuenta de la persona). A los demás no se les ofrece nada.
export function useRespuestasEditables(patient: MyPatient | null | undefined): Answers | null {
  const session = useSession();
  const familiar = session.status === "authed" && session.profile.role === "familiar";
  const { data } = useRespuestasGuardadas(familiar ? patient?.id : null);
  return data && Object.keys(data).length > 0 ? data : null;
}

/** Cuándo se inscribió o revisó las respuestas por última vez (misma clave que la campana). */
export function useInscritaEn(patientId: string | undefined): string | null {
  const session = useSession();
  const { data } = useQuery({
    queryKey: ["cuestionario-revisado", patientId],
    enabled: !!patientId && session.status === "authed" && session.profile.role === "familiar",
    queryFn: async () => {
      const { data, error } = await supabase.from("onboarding_answers").select("revisado_en").eq("patient_id", patientId!).maybeSingle();
      if (error) throw error;
      return (data?.revisado_en as string | null) ?? null;
    },
  });
  return data ?? null;
}

/** Cuántas preguntas cortas se ofrecen hoy (0: ninguna). */
export function usePreguntasDeHoy(patient: MyPatient | null | undefined, inscritaEn: string | null | undefined): number {
  const answers = useRespuestasEditables(patient);
  const [, refrescar] = useState(0);
  useEffect(() => escucharEstado(() => refrescar((n) => n + 1)), []);
  if (!patient || !answers || !inscritaEn || !ESTADOS.includes(patient.estado_cuenta ?? "")) return 0;
  const hoy = hoyLocal();
  // El día de la inscripción ya respondieron bastante.
  if (hoyLocal(new Date(inscritaEn)) >= hoy) return 0;
  return lasDeHoy(answers, leerEstado(patient.id, hoy)).length;
}

/** Si falta algo de un tema (la comida, la casa), para ofrecerlo en su lugar. */
export function useFaltaTema(patient: MyPatient | null | undefined, tema: "comida" | "casa"): boolean {
  const answers = useRespuestasEditables(patient);
  return !!answers && delTema(answers, tema).length > 0;
}

export function useResponder(patientId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (respuestas: Answers) => {
      const { data, error } = await supabase.rpc("responder_cuestionario", { p_patient: patientId!, p_respuestas: respuestas });
      if (error) throw error;
      return data as Answers;
    },
    onSuccess: (answers) => {
      qc.setQueryData(["onboarding-answers", patientId], answers);
      qc.invalidateQueries({ queryKey: ["perfil-recursos"] });
    },
  });
}
