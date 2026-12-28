import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { sumarDias } from "./menuNutricion";
import { calcularRacha } from "./racha";
import { supabase } from "./supabase";
import { hoyLocal, useNutricionPersona } from "./useNutricion";
import { useElecciones } from "./useNutricionArea";

// La racha de una persona. Las últimas cuatro semanas salen de lo que ya está
// en pantalla (cambia al instante con cada toque); de más atrás, solo las
// fechas. Si esas no llegan, la racha se cuenta con lo reciente.
export function useRacha(patientId: string | null | undefined) {
  const { data: persona } = useNutricionPersona(patientId);
  const { data: elecciones } = useElecciones(patientId);
  const { data: viejas, isPending } = useQuery({
    queryKey: ["nutricion-dias", patientId],
    enabled: !!patientId,
    staleTime: 60 * 60_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dias_nutricion", { p_patient: patientId! });
      if (error) throw error;
      return (data ?? []) as string[];
    },
  });
  const hoy = hoyLocal();
  return useMemo(() => {
    if (!persona || !elecciones || isPending) return null;
    const corte = sumarDias(hoy, -28);
    const recientes = [...persona.ingesta, ...persona.agua.filter((a) => a.vasos > 0), ...elecciones].map((x) => x.fecha).filter((f) => f >= corte);
    return calcularRacha([...(viejas ?? []).filter((f) => f < corte), ...recientes], hoy);
  }, [persona, elecciones, viejas, isPending, hoy]);
}
