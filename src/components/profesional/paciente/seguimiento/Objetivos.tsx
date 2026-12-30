import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../../lib/supabase";
import { moduloLabel, type ResourceModulo } from "../../../../lib/modulos";
import { Button } from "../../../ui/Button";
import { Pliegue } from "./Pliegue";

// Qué se busca con esta persona y para cuándo. El avance sale solo: las
// actividades hechas de las áreas elegidas desde que empezó el objetivo.
interface Objetivo {
  id: string;
  texto: string;
  modulos: ResourceModulo[];
  meta_fecha: string | null;
  estado: "activo" | "logrado" | "dejado";
  hechas: number;
  total: number;
}
const MODULOS = (Object.keys(moduloLabel) as ResourceModulo[]).filter((m) => m !== "bienvenida");
const hoy = () => new Date().toLocaleDateString("en-CA");
const fecha = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" });
const enlace = "min-h-11 border-0 bg-transparent p-0 font-sans text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer disabled:opacity-60";
const campo = "w-full min-h-11 px-3.5 rounded-campo border border-borde-control bg-white font-sans text-base font-normal text-tinta";

export function Objetivos({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const [nuevo, setNuevo] = useState(false);
  const { data } = useQuery({
    queryKey: ["objetivos", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("objetivos_de", { p_patient: patientId });
      if (error) throw error;
      return (data ?? []) as Objetivo[];
    },
  });
  const cambio = () => {
    qc.invalidateQueries({ queryKey: ["objetivos", patientId] });
    qc.invalidateQueries({ queryKey: ["linea-tiempo", patientId] });
  };
  const cerrar = useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: "logrado" | "dejado" }) => {
      const { error } = await supabase.from("objetivos_persona").update({ estado, cerrado_en: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: cambio,
  });
  if (!data) return null;
  const activos = data.filter((o) => o.estado === "activo");
  const vencidos = activos.filter((o) => o.meta_fecha && o.meta_fecha < hoy()).length;
  const cerrados = data.filter((o) => o.estado !== "activo");
  const resumen = vencidos ? `${vencidos} con la fecha pasada` : activos.length ? `${activos.length} en curso` : "Ninguno en curso";
  return (
    <Pliegue titulo="Objetivos" resumen={resumen}>
      {activos.length > 0 && (
        <ul className="m-0 mb-2 list-none p-0">
          {activos.map((o) => (
            <li key={o.id} className="border-t border-borde-suave py-3">
              <p className="m-0 text-base font-semibold text-tinta">{o.texto}</p>
              <p className="m-0 text-base text-tinta-suave">
                {o.modulos.length > 0 && (o.total > 0 ? `${o.hechas} de ${o.total} actividades hechas (${o.modulos.map((m) => moduloLabel[m].toLowerCase()).join(", ")})` : `Sin actividades de ${o.modulos.map((m) => moduloLabel[m].toLowerCase()).join(", ")} todavía`)}
                {o.modulos.length > 0 && o.meta_fecha && " · "}
                {o.meta_fecha && <span className={o.meta_fecha < hoy() ? "font-semibold text-aviso-texto" : ""}>{`${o.meta_fecha < hoy() ? "Venció el" : "Para el"} ${fecha(o.meta_fecha)}`}</span>}
              </p>
              <div className="flex flex-wrap gap-x-5">
                <button type="button" disabled={cerrar.isPending} onClick={() => cerrar.mutate({ id: o.id, estado: "logrado" })} className={enlace} aria-label={`Marcar como logrado: ${o.texto}`}>
                  Lo logró
                </button>
                <button type="button" disabled={cerrar.isPending} onClick={() => cerrar.mutate({ id: o.id, estado: "dejado" })} className={enlace} aria-label={`Dejar el objetivo: ${o.texto}`}>
                  Dejarlo
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {cerrar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar.</p>}
      {nuevo ? (
        <Nuevo
          patientId={patientId}
          onCerrar={() => setNuevo(false)}
          onListo={() => {
            setNuevo(false);
            cambio();
          }}
        />
      ) : (
        <Button variant="secondary" dense onClick={() => setNuevo(true)}>
          Agregar objetivo
        </Button>
      )}
      {cerrados.length > 0 && (
        <p className="m-0 mt-3 text-nota text-tinta-suave">
          Antes: {cerrados.map((o) => `${o.texto} (${o.estado})`).join("; ")}.
        </p>
      )}
    </Pliegue>
  );
}

function Nuevo({ patientId, onCerrar, onListo }: { patientId: string; onCerrar: () => void; onListo: () => void }) {
  const [texto, setTexto] = useState("");
  const [modulos, setModulos] = useState<ResourceModulo[]>([]);
  const [meta, setMeta] = useState("");
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("objetivos_persona").insert({ patient_id: patientId, texto: texto.trim(), modulos, meta_fecha: meta || null });
      if (error) throw error;
    },
    onSuccess: onListo,
  });
  return (
    <div className="grid gap-4 rounded-fila bg-campo p-4">
      <label className="grid gap-1.5 text-base font-semibold text-tinta">
        Qué se busca
        <input autoFocus value={texto} maxLength={300} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: caminar hasta la pulpería" className={campo} />
      </label>
      <div role="group" aria-label="Áreas que lo trabajan" className="grid gap-1.5">
        <span className="text-base font-semibold text-tinta">Áreas que lo trabajan</span>
        <div className="flex flex-wrap gap-2">
          {MODULOS.map((m) => {
            const si = modulos.includes(m);
            return (
              <button
                key={m}
                type="button"
                aria-pressed={si}
                onClick={() => setModulos(si ? modulos.filter((x) => x !== m) : [...modulos, m])}
                className={`min-h-11 rounded-full border px-4 font-sans text-base font-semibold cursor-pointer ${si ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde-control bg-white text-tinta"}`}
              >
                {moduloLabel[m]}
              </button>
            );
          })}
        </div>
      </div>
      <label className="grid max-w-[220px] gap-1.5 text-base font-semibold text-tinta">
        Para cuándo (opcional)
        <input type="date" min={hoy()} value={meta} onChange={(e) => setMeta(e.target.value)} className={campo} />
      </label>
      {guardar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar.</p>}
      <div className="flex flex-wrap gap-2">
        <Button dense disabled={texto.trim().length < 3 || guardar.isPending} onClick={() => guardar.mutate()}>
          Guardar
        </Button>
        <Button dense variant="secondary" onClick={onCerrar}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
