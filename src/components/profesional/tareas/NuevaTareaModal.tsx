import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { usePatients } from "../../../lib/patients";
import { rangoSemana } from "../../../lib/planWeek";
import { AREAS_SALUD, ROL_ETIQUETA } from "../../../lib/areasSalud";
import { INTENCIONES, TIPO_TAREA, useCrearTarea, useEquipoClinico, type TipoTarea } from "../../../lib/tareasEquipo";
import { AREAS_MOVIMIENTO } from "../../../lib/areasSalud";
import { Modal } from "../../ui/Modal";
import { Button } from "../../ui/Button";
import { EJES, ejeLabel, type Eje } from "../../../lib/revisiones";

// «Pedir revisión al equipo»: la coordinación le asigna una tarea a alguien
// del equipo clínico. Desde un paciente, una semana o una plantilla, llega
// con eso ya elegido.
export interface ContextoTarea {
  tipo?: TipoTarea;
  patientId?: string | null;
  patientNombre?: string;
  planId?: string | null;
  plantillaId?: string | null;
  plantillaNombre?: string;
  eje?: Eje | null;
  // Áreas que conviene que revisen (se ordenan primero y se elige la primera).
  areas?: string[];
}

const tituloSugerido = (tipo: TipoTarea, c: ContextoTarea) => {
  const quien = c.patientNombre?.split(" ")[0];
  if (tipo === "revisar_paciente") return quien ? `Revisar el caso de ${quien}` : "Revisar un caso";
  if (tipo === "revisar_semana") return quien ? `Revisar la semana de ${quien}` : "Revisar una semana";
  if (tipo === "armar_semana") return quien ? `Proponer la próxima semana de ${quien}` : "Proponer una semana";
  if (tipo === "revisar_plantilla") return c.plantillaNombre ? `Revisar la plantilla «${c.plantillaNombre}»` : "Revisar una plantilla";
  if (tipo === "revisar_borrador") return quien ? `Revisar la semana de ${quien} antes de publicar` : "Revisar una semana antes de publicar";
  if (tipo === "sesion_movimiento") return quien ? `Sesiones de movimiento con ${quien}` : "Sesiones de movimiento";
  if (tipo === "valorar_paciente") return `${c.eje ? `Valorar ${c.eje === "etapa" ? "la etapa" : `el eje ${ejeLabel(c.eje).toLowerCase()}`}` : "Valorar"}${quien ? ` de ${quien}` : ""}`;
  return "Consulta al equipo";
};

const campo = "w-full min-h-11 px-3.5 rounded-xl border-[1.5px] border-borde-control bg-white font-sans text-[15px] text-tinta focus:border-verde-profundo";

export function NuevaTareaModal({ contexto = {}, onClose, onCreada }: { contexto?: ContextoTarea; onClose: () => void; onCreada: (msg: string) => void }) {
  const [tipo, setTipo] = useState<TipoTarea>(contexto.tipo ?? (contexto.plantillaId ? "revisar_plantilla" : contexto.planId ? "revisar_semana" : "revisar_paciente"));
  const [titulo, setTitulo] = useState(() => tituloSugerido(contexto.tipo ?? (contexto.plantillaId ? "revisar_plantilla" : contexto.planId ? "revisar_semana" : "revisar_paciente"), contexto));
  const [tituloEditado, setTituloEditado] = useState(false);
  const [asignada, setAsignada] = useState("");
  const [eje, setEje] = useState<Eje>(contexto.eje ?? "cognitivo");
  const [patientId, setPatientId] = useState(contexto.patientId ?? "");
  const [planId, setPlanId] = useState(contexto.planId ?? "");
  const [plantillaId, setPlantillaId] = useState(contexto.plantillaId ?? "");
  const [vence, setVence] = useState("");
  const [detalle, setDetalle] = useState("");
  // Desde qué área responde (por defecto, la especialidad de quien revisa).
  const [area, setArea] = useState("");
  const { data: equipoTodo } = useEquipoClinico();
  // Sesiones de movimiento: las áreas que pueden dirigirlas (decisión D8).
  const areasSugeridas = contexto.areas ?? (tipo === "valorar_paciente" ? (EJES.find((e) => e.id === eje)?.area ?? []) : tipo === "sesion_movimiento" ? [...AREAS_MOVIMIENTO] : []);
  const sugerido = (m: { especialidad: string | null }) => !!m.especialidad && areasSugeridas.includes(m.especialidad);
  const equipo = equipoTodo ? [...equipoTodo].sort((a, b) => Number(sugerido(b)) - Number(sugerido(a)) || a.pendientes - b.pendientes) : undefined;
  const primeroSugerido = equipo?.find(sugerido)?.profile_id;
  if (!asignada && primeroSugerido) setAsignada(primeroSugerido);
  const { data: patients } = usePatients();
  const conPaciente = tipo !== "revisar_plantilla" && tipo !== "otra";
  const { data: planes } = useQuery({
    queryKey: ["planes-paciente", patientId],
    enabled: !!patientId && (tipo === "revisar_semana"),
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("id, publish_at, status").eq("patient_id", patientId).order("publish_at", { ascending: false }).limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: plantillas } = useQuery({
    queryKey: ["plantillas-lista-min"],
    enabled: tipo === "revisar_plantilla",
    queryFn: async () => {
      const { data, error } = await supabase.from("plantillas_semana").select("id, nombre").eq("archivada", false).order("nombre");
      if (error) throw error;
      return data ?? [];
    },
  });
  const nombrePaciente = (patients ?? []).find((p) => p.id === patientId)?.nombre ?? contexto.patientNombre;

  const elegirTipo = (t: TipoTarea) => {
    setTipo(t);
    if (!tituloEditado) setTitulo(tituloSugerido(t, { ...contexto, patientNombre: nombrePaciente }));
  };

  const crearTarea = useCrearTarea();
  const especialidad = equipo?.find((m) => m.profile_id === asignada)?.especialidad ?? "";
  const areaFinal = area || especialidad;
  const crear = {
    isPending: crearTarea.isPending,
    isError: crearTarea.isError,
    error: crearTarea.error,
    mutate: () => {
      const falta = !asignada
        ? "Elegí a quién se lo pedís."
        : !titulo.trim()
          ? "Poné un título."
          : conPaciente && !patientId
            ? "Elegí el paciente."
            : tipo === "revisar_semana" && !planId
              ? "Elegí la semana."
              : tipo === "revisar_plantilla" && !plantillaId
                ? "Elegí la plantilla."
                : null;
      if (falta) return setFalta(falta);
      setFalta(null);
      crearTarea.mutate(
        {
          tipo,
          titulo,
          detalle,
          asignadaA: asignada,
          patientId: conPaciente ? patientId : null,
          planId: tipo === "revisar_semana" ? planId : null,
          plantillaId: tipo === "revisar_plantilla" ? plantillaId : null,
          vence: vence || null,
          eje: tipo === "valorar_paciente" ? eje : null,
          area: areaFinal || null,
        },
        {
          onSuccess: ({ existia }) => {
            const quien = equipo?.find((m) => m.profile_id === asignada)?.nombre.split(" ")[0] ?? "el equipo";
            onCreada(existia ? `${quien} ya tenía ese pedido abierto: no se duplicó.` : `Le pediste la revisión a ${quien}.`);
          },
        },
      );
    },
  };
  const [falta, setFalta] = useState<string | null>(null);

  return (
    <Modal onClose={onClose} size="lg">
      <h3 className="m-0 mb-1 pr-10 font-serif font-normal text-[24px] text-tinta">Pedir revisión al equipo</h3>
      <p className="m-0 mb-5 text-[14.5px] text-tinta-suave">Le llega a su perfil de equipo clínico. Cuando responda, lo ves en Tareas del equipo.</p>
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          Qué necesitás
          <select value={tipo} onChange={(e) => elegirTipo(e.target.value as TipoTarea)} className={campo}>
            {INTENCIONES.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.tipos.map((t) => (
                  <option key={t} value={t}>
                    {TIPO_TAREA[t]}
                  </option>
                ))}
              </optgroup>
            ))}
            {tipo === "revisar_paciente" && <option value="revisar_paciente">{TIPO_TAREA.revisar_paciente}</option>}
          </select>
        </label>
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          A quién
          <select value={asignada} onChange={(e) => setAsignada(e.target.value)} className={campo}>
            <option value="">Elegí a alguien del equipo…</option>
            {(equipo ?? []).map((m) => (
              <option key={m.profile_id} value={m.profile_id}>
                {sugerido(m) ? "★ " : ""}{m.nombre} · {m.especialidad ?? ROL_ETIQUETA[m.rol]}
                {m.pendientes ? ` · ${m.pendientes} pendiente${m.pendientes === 1 ? "" : "s"}` : ""}
              </option>
            ))}
          </select>
        </label>
        {asignada && (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Desde qué área responde
            <select value={areaFinal} onChange={(e) => setArea(e.target.value)} className={campo}>
              <option value="">Sin área</option>
              {[...new Set([especialidad, ...AREAS_SALUD].filter(Boolean))].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <span className="text-[12.5px] font-normal text-tinta-tenue">Define qué ve: en una semana se resaltan las actividades de esa área y sus criterios.</span>
          </label>
        )}
        {tipo === "valorar_paciente" && (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Qué valorar
            <select value={eje} onChange={(e) => setEje(e.target.value as Eje)} className={campo}>
              {EJES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {areasSugeridas.length > 0 && (
          <p className="m-0 -mt-2 text-[13px] text-tinta-tenue">★ Sugerido por área: {areasSugeridas.join(", ")}.</p>
        )}
        {conPaciente && !contexto.patientId && (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Paciente
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className={campo}>
              <option value="">Elegí un paciente…</option>
              {(patients ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
        {tipo === "revisar_semana" && !contexto.planId && (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Semana
            <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={campo} disabled={!patientId}>
              <option value="">{patientId ? "Elegí la semana…" : "Primero elegí el paciente"}</option>
              {(planes ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {rangoSemana(p.publish_at)}
                  {p.status !== "published" ? " (borrador)" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {tipo === "revisar_plantilla" && !contexto.plantillaId && (
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Plantilla
            <select value={plantillaId} onChange={(e) => setPlantillaId(e.target.value)} className={campo}>
              <option value="">Elegí la plantilla…</option>
              {(plantillas ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          Título
          <input
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value);
              setTituloEditado(true);
            }}
            className={campo}
          />
        </label>
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
          Qué querés que mire (opcional)
          <textarea value={detalle} onChange={(e) => setDetalle(e.target.value)} rows={3} placeholder="Por ejemplo: ¿la dosis de gerontogimnasia es adecuada para su ruta?" className={`${campo} py-2.5 resize-y`} />
        </label>
        <label className="grid gap-1.5 text-[14px] font-semibold text-tinta sm:max-w-[240px]">
          Para cuándo (opcional)
          <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} className={campo} />
        </label>
        {(falta || crear.isError) && <p className="m-0 text-[14px] text-alerta-texto">{falta ?? (crear.error as Error).message}</p>}
        <Button variant="principal" onClick={() => crear.mutate()} disabled={crear.isPending}>
          {crear.isPending ? "Enviando…" : "Pedir revisión"}
        </Button>
      </div>
    </Modal>
  );
}
