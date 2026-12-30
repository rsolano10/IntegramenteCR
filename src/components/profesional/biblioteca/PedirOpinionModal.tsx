import { useState } from "react";
import type { MediaResource } from "../../../lib/mediaResources";
import { ROL_ETIQUETA } from "../../../lib/areasSalud";
import { enDias, useCrearTareaRecursos, useEquipoClinico } from "../../../lib/tareasEquipo";
import { Button } from "../../ui/Button";
import { Modal } from "../../ui/Modal";

// Un solo pedido para varios recursos: quien revisa los recorre de corrido.
const campo = "w-full min-h-11 px-3.5 rounded-xl border-[1.5px] border-borde-control bg-white font-sans text-[15px] font-normal text-tinta";

export function PedirOpinionModal({ recursos, onClose, onListo }: { recursos: MediaResource[]; onClose: () => void; onListo: (m: string) => void }) {
  const { data: equipo } = useEquipoClinico();
  const crear = useCrearTareaRecursos();
  const [quien, setQuien] = useState("");
  const [vence, setVence] = useState(enDias(7));
  const [elegidos, setElegidos] = useState(() => new Set(recursos.map((r) => r.id)));
  const alternar = (id: string) =>
    setElegidos((p) => {
      const s = new Set(p);
      if (!s.delete(id)) s.add(id);
      return s;
    });
  return (
    <Modal onClose={onClose}>
      <h3 className="m-0 mb-4 pr-10 font-serif font-normal text-[24px] text-tinta">Pedir opinión</h3>
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          A quién
          <select value={quien} onChange={(e) => setQuien(e.target.value)} className={campo}>
            <option value="">Elegí…</option>
            {[...(equipo ?? [])]
              .sort((a, b) => a.pendientes - b.pendientes)
              .map((m) => (
                <option key={m.profile_id} value={m.profile_id}>
                  {m.nombre} · {m.especialidad ?? ROL_ETIQUETA[m.rol]}
                  {m.pendientes ? ` · ${m.pendientes} pendiente${m.pendientes === 1 ? "" : "s"}` : ""}
                </option>
              ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          Para cuándo
          <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} className={campo} />
        </label>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[14px] font-semibold text-tinta">Recursos ({elegidos.size})</legend>
          <ul className="m-0 max-h-[240px] list-none overflow-y-auto rounded-xl border border-borde p-0">
            {recursos.map((r) => (
              <li key={r.id} className="border-b border-borde-suave last:border-b-0">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-[14px] text-tinta">
                  <input type="checkbox" checked={elegidos.has(r.id)} onChange={() => alternar(r.id)} className="h-5 w-5 shrink-0 accent-[#3f6a70]" />
                  <span className="min-w-0 truncate">
                    {r.codigo ? `${r.codigo} · ` : ""}
                    {r.titulo}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        {crear.isError && <p className="m-0 text-[14px] text-alerta-texto">{(crear.error as Error).message}</p>}
        <Button
          disabled={!quien || !elegidos.size || crear.isPending}
          onClick={() =>
            crear.mutate(
              { asignadaA: quien, recursos: [...elegidos], vence },
              { onSuccess: () => onListo(`Pedido enviado a ${equipo?.find((m) => m.profile_id === quien)?.nombre.split(" ")[0] ?? "el equipo"}.`) },
            )
          }
        >
          {crear.isPending ? "Enviando…" : "Pedir opinión"}
        </Button>
      </div>
    </Modal>
  );
}
