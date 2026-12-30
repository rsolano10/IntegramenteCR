import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { moduloLabel, type MediaResource, type ResourceModulo } from "../../../lib/mediaResources";
import { prerrevisarRecurso, type AvisoRecurso } from "../../../lib/iaClinica";
import { guionDe } from "../../../lib/sesiones";
import { Button } from "../../ui/Button";
import { FilterDropdown } from "../../ui/FilterDropdown";
import { RowMenu } from "../../ui/RowMenu";
import { NotasDelEquipo } from "../NotasDelEquipo";
import { FichaParaRevisar } from "./FichaParaRevisar";
import { PedirOpinionModal } from "./PedirOpinionModal";

// «Por aprobar»: un recurso a la vez, con todo lo que hace falta para
// decidir, y el siguiente entra solo.
interface Opinion {
  resource_id: string;
  opinion: "aprobar" | "cambios";
  nota: string | null;
  profiles: { nombre: string } | null;
}
interface Decision {
  resource_id: string;
  decision: string;
  nota: string | null;
  created_at: string;
}

const AVISO: Record<AvisoRecurso["tipo"], string> = { contraindicacion: "Contraindicación", ficha: "Ficha", lenguaje: "Redacción", fuente: "Fuente" };

export function MesaAprobacion({
  recursos,
  onAviso,
  onEditar,
  onProbar,
}: {
  recursos: MediaResource[];
  onAviso: (texto: string, error?: boolean) => void;
  onEditar: (r: MediaResource) => void;
  onProbar: (r: MediaResource) => void;
}) {
  const qc = useQueryClient();
  const [modulo, setModulo] = useState<ResourceModulo | "">("");
  const [i, setI] = useState(0);
  const [motivo, setMotivo] = useState<{ decision: "cambios" | "bloqueado"; texto: string } | null>(null);
  const [pedir, setPedir] = useState(false);

  const { data: extra } = useQuery({
    queryKey: ["recursos-por-aprobar"],
    queryFn: async () => {
      const [o, d, p] = await Promise.all([
        supabase.from("recurso_opiniones").select("resource_id, opinion, nota, profiles(nombre)"),
        supabase.from("recurso_decisiones").select("resource_id, decision, nota, created_at").order("created_at", { ascending: false }),
        supabase.from("recurso_prerevision").select("resource_id, avisos"),
      ]);
      const error = o.error ?? d.error ?? p.error;
      if (error) throw error;
      return { opiniones: (o.data ?? []) as unknown as Opinion[], decisiones: (d.data ?? []) as Decision[], previas: (p.data ?? []) as { resource_id: string; avisos: AvisoRecurso[] }[] };
    },
  });

  const enRevision = useMemo(() => recursos.filter((r) => r.estado_clinico === "en_revision").sort((a, b) => (a.codigo ?? "~").localeCompare(b.codigo ?? "~")), [recursos]);
  const modulos = [...new Set(enRevision.map((r) => r.modulo))];
  const cola = enRevision.filter((r) => !modulo || r.modulo === modulo);
  const actual = cola[Math.min(i, cola.length - 1)];

  const decidir = useMutation({
    mutationFn: async (x: { id: string; decision: "aprobado" | "cambios" | "bloqueado"; nota?: string }) => {
      const { error } = await supabase.rpc("decidir_recurso", { p_id: x.id, p_decision: x.decision, p_nota: x.nota ?? null });
      if (error) throw error;
      return x.decision;
    },
    onSuccess: (d) => {
      onAviso(d === "aprobado" ? `«${actual?.titulo}» aprobado.` : d === "bloqueado" ? `«${actual?.titulo}» bloqueado.` : "Cambios anotados.");
      setMotivo(null);
      // Aprobado o bloqueado sale de la cola y entra el siguiente; con cambios sigue en ella.
      if (d === "cambios") setI((n) => (n + 1 < cola.length ? n + 1 : 0));
      qc.invalidateQueries({ queryKey: ["media-resources"] });
      qc.invalidateQueries({ queryKey: ["recursos-por-aprobar"] });
    },
    onError: (e) => onAviso((e as Error).message, true),
  });
  const previa = useMutation({
    mutationFn: (id: string) => prerrevisarRecurso(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recursos-por-aprobar"] }),
    onError: (e) => onAviso((e as Error).message, true),
  });

  if (!actual) return <p className="m-0 text-[15px] text-tinta-suave">Nada por aprobar.</p>;
  const ir = (n: number) => {
    setMotivo(null);
    setI((n + cola.length) % cola.length);
  };
  const n = Math.min(i, cola.length - 1);
  const opiniones = (extra?.opiniones ?? []).filter((o) => o.resource_id === actual.id);
  const ultima = extra?.decisiones.find((d) => d.resource_id === actual.id);
  const avisos = extra?.previas.find((p) => p.resource_id === actual.id)?.avisos;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <FilterDropdown
          label="Módulo"
          options={modulos.map((m) => ({ value: m, label: `${moduloLabel[m]} (${enRevision.filter((r) => r.modulo === m).length})` }))}
          value={modulo}
          onChange={(v) => {
            setModulo(v as ResourceModulo | "");
            setI(0);
          }}
        />
        <Button dense variant="secondary" onClick={() => setPedir(true)}>
          Pedir opinión
        </Button>
        <div className="ml-auto flex items-center gap-2 text-[14px] text-tinta-suave">
          <button type="button" aria-label="Anterior" onClick={() => ir(n - 1)} className="h-11 w-11 rounded-full border-[1.5px] border-borde-control bg-white text-tinta cursor-pointer">
            ‹
          </button>
          <span className="tabular-nums">
            {n + 1} de {cola.length}
          </span>
          <button type="button" aria-label="Siguiente" onClick={() => ir(n + 1)} className="h-11 w-11 rounded-full border-[1.5px] border-borde-control bg-white text-tinta cursor-pointer">
            ›
          </button>
        </div>
      </div>

      <FichaParaRevisar key={actual.id} r={actual}>
        {(ultima?.decision === "cambios" || opiniones.length > 0) && (
          <ul className="m-0 grid list-none gap-1.5 p-0 text-[14px] text-tinta">
            {ultima?.decision === "cambios" && (
              <li className="rounded-xl bg-aviso px-3 py-2">
                <strong>Cambios pedidos:</strong> {ultima.nota}
              </li>
            )}
            {opiniones.map((o, k) => (
              <li key={k} className="rounded-xl bg-verde-tenue px-3 py-2">
                <strong>{o.profiles?.nombre ?? "Equipo"}:</strong> {o.opinion === "aprobar" ? "lo aprobaría" : "pide cambios"}
                {o.nota ? `. ${o.nota}` : ""}
              </li>
            ))}
          </ul>
        )}
        {avisos ? (
          <div className="rounded-2xl border border-borde px-4 py-3 text-[14px]">
            <p className="m-0 font-semibold text-tinta">Lectura previa (IA)</p>
            {avisos.length ? (
              <ul className="m-0 mt-1 grid gap-1 pl-4 text-tinta-suave">
                {avisos.map((a, k) => (
                  <li key={k}>
                    <strong className="text-tinta">{AVISO[a.tipo]}:</strong> {a.texto}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 mt-1 text-tinta-suave">Sin observaciones.</p>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => previa.mutate(actual.id)} disabled={previa.isPending} className="min-h-11 justify-self-start border-0 bg-transparent p-0 text-[14px] font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer">
            {previa.isPending ? "Leyendo…" : "Lectura previa con IA"}
          </button>
        )}
        {guionDe(actual.codigo) && (
          <button type="button" onClick={() => onProbar(actual)} className="min-h-11 justify-self-start border-0 bg-transparent p-0 text-[14px] font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer">
            Probar la sesión guiada
          </button>
        )}
      </FichaParaRevisar>
      <NotasDelEquipo resourceId={actual.id} />

      <div className="sticky bottom-3 z-10 grid gap-3 rounded-[20px] border border-borde bg-white p-3 shadow-elevada">
        {motivo ? (
          <>
            <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
              {motivo.decision === "cambios" ? "Qué hay que cambiar" : "Por qué se bloquea"}
              <textarea autoFocus rows={2} value={motivo.texto} onChange={(e) => setMotivo({ ...motivo, texto: e.target.value })} className="w-full rounded-xl border-[1.5px] border-borde-control bg-white px-3 py-2 font-sans text-[15px] font-normal text-tinta" />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button dense disabled={!motivo.texto.trim() || decidir.isPending} onClick={() => decidir.mutate({ id: actual.id, decision: motivo.decision, nota: motivo.texto })}>
                Guardar
              </Button>
              <Button dense variant="secondary" onClick={() => setMotivo(null)}>
                Cancelar
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button dense disabled={decidir.isPending} onClick={() => decidir.mutate({ id: actual.id, decision: "aprobado" })}>
              Aprobar
            </Button>
            <Button dense variant="secondary" onClick={() => setMotivo({ decision: "cambios", texto: "" })}>
              Pedir cambios
            </Button>
            <Button dense variant="secondary" onClick={() => ir(n + 1)}>
              Siguiente
            </Button>
            <span className="ml-auto">
              <RowMenu
                items={[
                  { label: "Editar", onClick: () => onEditar(actual) },
                  { label: "Bloquear", danger: true, onClick: () => setMotivo({ decision: "bloqueado", texto: "" }) },
                ]}
              />
            </span>
          </div>
        )}
      </div>

      {pedir && (
        <PedirOpinionModal
          recursos={cola}
          onClose={() => setPedir(false)}
          onListo={(m) => {
            setPedir(false);
            onAviso(m);
          }}
        />
      )}
    </div>
  );
}
