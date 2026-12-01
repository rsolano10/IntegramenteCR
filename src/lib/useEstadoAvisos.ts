import { useQuery, useQueryClient } from "@tanstack/react-query";
import { esNativa } from "./plataforma";
import { activarAvisos, estadoAvisos, type EstadoAvisos } from "./avisosLocales";

// Si este teléfono avisa de las actividades (solo la app; en la web, null).
export function useEstadoAvisos() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["estado-avisos"],
    queryFn: estadoAvisos,
    enabled: esNativa,
    staleTime: 60_000,
  });
  async function activar(): Promise<EstadoAvisos | null> {
    const r = await activarAvisos();
    qc.setQueryData(["estado-avisos"], r);
    return r;
  }
  return { estado: esNativa ? (q.data ?? null) : null, cargando: esNativa && q.isPending, activar };
}
