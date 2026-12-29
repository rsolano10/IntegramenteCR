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
import { useAreaNutricion, useComposicion } from "./useNutricionArea";
import { useNutricionPersona } from "./useNutricion";
import { citaVigente } from "./cita";
import { useInscritaEn, usePreguntasDeHoy } from "./usePreguntasCortas";
import { useDiaMenu } from "./useDiaMenu";
import { sumarDias } from "./menuNutricion";
import { hoyLocal, tocaPesar } from "./nutricion";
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
  const revisadoEn = useInscritaEn(pid);
  const cuantasCortas = usePreguntasDeHoy(patient, revisadoEn);

  // El menú de hoy o de ayer completo, sin evaluar.
  const { data: area } = useAreaNutricion(pid);
  const diaMenu = useDiaMenu(pid, !!area?.activa);
  const hoy = hoyLocal();
  const diasDeComida = diaMenu ? [hoy, sumarDias(hoy, -1)].filter((d) => diaMenu(d).estado === "completo").map((fecha) => ({ fecha, hoy: fecha === hoy })) : [];

  // La cita con la nutricionista y el peso del mes (de casa o de la clínica).
  const conNutricion = area?.activa ? pid : null;
  const { data: persona } = useNutricionPersona(conNutricion);
  const { data: comps } = useComposicion(conNutricion);
  const cita = area?.activa ? citaVigente(area.proxima_consulta, area.proxima_hora, hoy) : null;
  const pesos = persona && comps ? [...persona.medidas.filter((m) => m.peso_kg != null), ...comps.filter((c) => c.estado === "confirmada" && c.valores.peso != null)].map((x) => x.fecha) : null;
  const pesoMes = conNutricion && pesos && tocaPesar(pesos, hoy) ? hoy.slice(0, 7) : null;

  return {
    paraMi,
    hoy,
    cita,
    pesoMes,
    preguntas: cuantasCortas > 0 ? { cuantas: cuantasCortas, fecha: hoy } : null,
    diasDeComida,
    cuestionarioRevisadoEn: revisadoEn,
    porEvaluar: porEvaluar ?? [],
    mensajes: mensajes ?? [],
    semanaActual: actual ? { id: actual.id, publishAt: actual.publish_at } : null,
    telefono,
    chequeoMes,
  };
}
