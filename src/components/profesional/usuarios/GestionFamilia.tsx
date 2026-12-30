import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { MOTIVOS_BAJA, asignarResponsable, useMotivosBaja, usePosponer, useResponsables, type MotivoBaja } from "../../../lib/panelEstado";
import { enDias, useEquipoClinico } from "../../../lib/tareasEquipo";
import { Button } from "../../ui/Button";
import { Modal } from "../../ui/Modal";

// Tres ventanas cortas sobre una familia: dejarla para otro día, quién se
// ocupa y por qué se fue.
type Listo = (m: string, error?: boolean) => void;
const campo = "w-full min-h-11 px-3.5 rounded-xl border-[1.5px] border-borde-control bg-white font-sans text-[15px] font-normal text-tinta";
const etiqueta = "grid gap-1.5 text-[14px] font-semibold text-tinta";

export function PosponerModal({ clave, patientId, nombre, que, onClose, onListo }: { clave: string; patientId: string; nombre: string; que: string; onClose: () => void; onListo: Listo }) {
  const [hasta, setHasta] = useState(enDias(3));
  const [motivo, setMotivo] = useState("");
  const posponer = usePosponer();
  return (
    <Modal onClose={onClose}>
      <h3 className="m-0 mb-1 pr-10 font-serif text-[24px] font-normal text-tinta">Posponer</h3>
      <p className="m-0 mb-4 text-[14.5px] text-tinta-suave">
        {nombre} · {que}
      </p>
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            [1, "Mañana"],
            [3, "3 días"],
            [7, "1 semana"],
          ].map(([n, t]) => (
            <button
              key={n}
              type="button"
              aria-pressed={hasta === enDias(n as number)}
              onClick={() => setHasta(enDias(n as number))}
              className={`min-h-11 rounded-full border-[1.5px] px-4 font-sans text-[14px] font-semibold cursor-pointer ${hasta === enDias(n as number) ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde-control bg-white text-tinta"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <label className={etiqueta}>
          Hasta
          <input type="date" min={enDias(1)} value={hasta} onChange={(e) => setHasta(e.target.value)} className={campo} />
        </label>
        <label className={etiqueta}>
          Motivo (opcional)
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} />
        </label>
        {posponer.isError && <p className="m-0 text-[14px] text-alerta-texto">{(posponer.error as Error).message}</p>}
        <Button
          disabled={hasta < enDias(1) || posponer.isPending}
          onClick={() => posponer.mutate({ clave, patientId, hasta, motivo }, { onSuccess: () => onListo(`Pospuesto hasta el ${new Date(`${hasta}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long" })}.`) })}
        >
          Posponer
        </Button>
      </div>
    </Modal>
  );
}

export function ResponsableModal({ patientIds, nombre, onClose, onListo }: { patientIds: string[]; nombre: string; onClose: () => void; onListo: Listo }) {
  const qc = useQueryClient();
  const { data: equipo } = useEquipoClinico();
  const actual = useResponsables().get(patientIds[0]) ?? "";
  const [elegida, setElegida] = useState<string | null>(null);
  const quien = elegida ?? (patientIds.length === 1 ? actual : "");
  const guardar = useMutation({
    mutationFn: async () => {
      for (const id of patientIds) await asignarResponsable(id, quien || null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["responsables-familia"] });
      const n = equipo?.find((m) => m.profile_id === quien)?.nombre.split(" ")[0];
      onListo(n ? `${n} se ocupa de ${nombre}.` : `${nombre}: sin responsable.`);
    },
  });
  return (
    <Modal onClose={onClose}>
      <h3 className="m-0 mb-1 pr-10 font-serif text-[24px] font-normal text-tinta">Responsable</h3>
      <p className="m-0 mb-4 text-[14.5px] text-tinta-suave">{nombre}</p>
      <div className="grid gap-4">
        <label className={etiqueta}>
          Quién se ocupa
          <select value={quien} onChange={(e) => setElegida(e.target.value)} className={campo}>
            <option value="">Nadie en particular</option>
            {(equipo ?? [])
              .filter((m) => m.rol === "profesional")
              .map((m) => (
                <option key={m.profile_id} value={m.profile_id}>
                  {m.nombre}
                </option>
              ))}
          </select>
        </label>
        {guardar.isError && <p className="m-0 text-[14px] text-alerta-texto">{(guardar.error as Error).message}</p>}
        <Button disabled={guardar.isPending} onClick={() => guardar.mutate()}>
          Guardar
        </Button>
      </div>
    </Modal>
  );
}

export function MotivoBajaModal({ patientId, nombre, onClose, onListo }: { patientId: string; nombre: string; onClose: () => void; onListo: Listo }) {
  const qc = useQueryClient();
  const { data } = useMotivosBaja();
  const previo = data?.find((m) => m.patient_id === patientId);
  const [motivo, setMotivo] = useState<MotivoBaja | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const elegido = motivo ?? previo?.motivo ?? null;
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("motivos_baja").upsert({ patient_id: patientId, motivo: elegido, nota: (nota ?? previo?.nota ?? "").trim() || null });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["motivos-baja"] });
      onListo("Motivo guardado.");
    },
  });
  return (
    <Modal onClose={onClose}>
      <h3 className="m-0 mb-1 pr-10 font-serif text-[24px] font-normal text-tinta">Por qué dejó el programa</h3>
      <p className="m-0 mb-4 text-[14.5px] text-tinta-suave">{nombre}</p>
      <div className="grid gap-4">
        <div role="radiogroup" aria-label="Motivo" className="flex flex-wrap gap-2">
          {(Object.keys(MOTIVOS_BAJA) as MotivoBaja[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={elegido === m}
              onClick={() => setMotivo(m)}
              className={`min-h-11 rounded-full border-[1.5px] px-4 font-sans text-[14px] font-semibold cursor-pointer ${elegido === m ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde-control bg-white text-tinta"}`}
            >
              {MOTIVOS_BAJA[m]}
            </button>
          ))}
        </div>
        <label className={etiqueta}>
          Nota (opcional)
          <input value={nota ?? previo?.nota ?? ""} onChange={(e) => setNota(e.target.value)} className={campo} />
        </label>
        {guardar.isError && <p className="m-0 text-[14px] text-alerta-texto">{(guardar.error as Error).message}</p>}
        <Button disabled={!elegido || guardar.isPending} onClick={() => guardar.mutate()}>
          Guardar
        </Button>
      </div>
    </Modal>
  );
}
