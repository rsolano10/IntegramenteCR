import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { draftDesdeRecurso, useCatalogo } from "./plantillas";
import { prepararSemana, type SemanaPreparada, type TareaPrevia } from "./prepararSemana";
import { usePerfilRecursos } from "./usePerfilRecursos";
import type { DraftTask } from "../components/profesional/paciente/TaskEditorModal";

// La semana que sigue, armada a partir de la última que ya empezó. Se calcula
// al abrir el planificador: no se guarda ni se publica hasta que alguien la
// elige.
const SEMANAS_ATRAS = 6;

export function useSemanaPreparada(patientId: string, plans: { id: string; publish_at: string }[], dias: { dia: string }[]) {
  const { data: catalogo } = useCatalogo();
  const { data: perfil } = usePerfilRecursos(patientId);
  // De la más nueva a la más vieja.
  const ids = plans.filter((p) => new Date(p.publish_at).getTime() <= Date.now()).slice(0, SEMANAS_ATRAS).map((p) => p.id);
  const { data: filas } = useQuery({
    queryKey: ["semana-preparada", patientId, ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_tasks")
        .select("plan_id, dia, hora, titulo, estado, media_resource_id, dificultad_percibida, nivel_interactivo, indicacion_individual, doble_tarea")
        .in("plan_id", ids)
        .order("sort_order");
      if (error) throw error;
      return data as (TareaPrevia & { plan_id: string })[];
    },
  });
  const claveDias = dias.map((d) => d.dia).join();
  return useMemo(() => {
    if (!catalogo || !perfil || !filas) return null;
    const previas = filas.filter((t) => t.plan_id === ids[0]);
    if (!previas.some((t) => t.media_resource_id)) return null;
    const usados = [...new Set(filas.map((t) => t.media_resource_id).filter((x): x is string => !!x))];
    const armar = (modo: "ajustada" | "repetir") => prepararSemana({ previas, catalogo, perfil, dias, modo, usados });
    return { ajustada: armar("ajustada"), repetir: armar("repetir") };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogo, perfil, filas, claveDias]);
}

export function useBorradorDe() {
  const { data: catalogo } = useCatalogo();
  return (s: SemanaPreparada): DraftTask[] =>
    s.tareas.flatMap((t) => {
      const r = (catalogo ?? []).find((c) => c.id === t.recursoId);
      return r ? [{ ...draftDesdeRecurso(r, t.dia, t.hora, t.nivel), indicacionIndividual: t.indicacion, dobleTarea: t.dobleTarea }] : [];
    });
}
