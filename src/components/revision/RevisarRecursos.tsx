import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import type { MediaResource, ResourceInterno } from "../../lib/mediaResources";
import type { TareaEquipo } from "../../lib/tareasEquipo";
import { FichaParaRevisar } from "../profesional/biblioteca/FichaParaRevisar";
import { NotasDelEquipo } from "../profesional/NotasDelEquipo";
import { Button } from "../ui/Button";

// Quien revisa recorre los recursos de su tarea uno por uno y deja su
// opinión. Aprobar para las familias lo decide la coordinación.
interface Fila {
  recurso: MediaResource;
  interno: ResourceInterno | null;
  opinion: "aprobar" | "cambios" | null;
  nota: string | null;
}

export function RevisarRecursos({ t, onTerminar, terminando }: { t: TareaEquipo; onTerminar: (resultado: "aprobado" | "con_cambios") => void; terminando: boolean }) {
  const qc = useQueryClient();
  const abierta = t.estado === "pendiente" || t.estado === "en_curso";
  const { data: filas, isLoading } = useQuery({
    queryKey: ["recursos-de-tarea", t.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("recursos_de_tarea", { p_tarea: t.id });
      if (error) throw error;
      return (data ?? []) as Fila[];
    },
  });
  const [elegido, setElegido] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const opinar = useMutation({
    mutationFn: async (x: { id: string; opinion: "aprobar" | "cambios"; nota?: string }) => {
      const { error } = await supabase.rpc("opinar_recurso", { p_tarea: t.id, p_recurso: x.id, p_opinion: x.opinion, p_nota: x.nota ?? null });
      if (error) throw error;
    },
    onSuccess: async () => {
      setNota(null);
      await qc.invalidateQueries({ queryKey: ["recursos-de-tarea", t.id] });
      setElegido(null);
    },
  });
  if (isLoading) return <p className="m-0 text-[15px] text-tinta-tenue">Cargando…</p>;
  if (!filas?.length) return <p className="m-0 text-[15px] text-tinta-suave">Estos recursos ya no están en la biblioteca.</p>;
  const faltan = filas.filter((f) => !f.opinion);
  const actual = filas.find((f) => f.recurso.id === elegido) ?? (abierta ? faltan[0] : undefined);
  return (
    <div className="grid gap-4 min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Recurso</span>
          <select
            value={actual?.recurso.id ?? ""}
            onChange={(e) => {
              setElegido(e.target.value || null);
              setNota(null);
            }}
            className="min-h-11 w-full max-w-[460px] rounded-xl border-[1.5px] border-borde-control bg-white px-3 font-sans text-[15px] text-tinta"
          >
            {!actual && <option value="">Elegí uno para ver…</option>}
            {filas.map((f) => (
              <option key={f.recurso.id} value={f.recurso.id}>
                {f.opinion === "aprobar" ? "✓ " : f.opinion === "cambios" ? "✎ " : ""}
                {f.recurso.titulo}
              </option>
            ))}
          </select>
        </label>
        <span className="text-[14px] tabular-nums text-tinta-suave">
          {filas.length - faltan.length} de {filas.length}
        </span>
        {abierta && faltan.length === 0 && (
          <Button dense disabled={terminando} onClick={() => onTerminar(filas.some((f) => f.opinion === "cambios") ? "con_cambios" : "aprobado")}>
            Enviar mi revisión
          </Button>
        )}
      </div>
      {actual && (
        <div className="grid gap-4 rounded-[22px] border border-borde bg-white p-4 sm:p-5">
          <FichaParaRevisar key={actual.recurso.id} r={actual.recurso}>
            {actual.opinion && (
              <p className="m-0 rounded-xl bg-verde-tenue px-3 py-2 text-[14px] text-tinta">
                {actual.opinion === "aprobar" ? "Lo aprobarías." : `Pediste cambios: ${actual.nota}`}
              </p>
            )}
          </FichaParaRevisar>
          <NotasDelEquipo resourceId={actual.recurso.id} datos={actual.interno} />
          {abierta && (
            <div className="sticky bottom-3 z-10 grid gap-3 rounded-[20px] border border-borde bg-white p-3 shadow-elevada">
              {nota !== null && (
                <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
                  Qué cambiarías
                  <textarea autoFocus rows={2} value={nota} onChange={(e) => setNota(e.target.value)} className="w-full rounded-xl border-[1.5px] border-borde-control bg-white px-3 py-2 font-sans text-[15px] font-normal text-tinta" />
                </label>
              )}
              {opinar.isError && <p className="m-0 text-[14px] text-alerta-texto">{(opinar.error as Error).message}</p>}
              <div className="flex flex-wrap gap-2">
                {nota === null ? (
                  <>
                    <Button dense disabled={opinar.isPending} onClick={() => opinar.mutate({ id: actual.recurso.id, opinion: "aprobar" })}>
                      Lo aprobaría
                    </Button>
                    <Button dense variant="secondary" onClick={() => setNota(actual.nota ?? "")}>
                      Pedir cambios
                    </Button>
                  </>
                ) : (
                  <>
                    <Button dense disabled={!nota.trim() || opinar.isPending} onClick={() => opinar.mutate({ id: actual.recurso.id, opinion: "cambios", nota })}>
                      Guardar
                    </Button>
                    <Button dense variant="secondary" onClick={() => setNota(null)}>
                      Cancelar
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
