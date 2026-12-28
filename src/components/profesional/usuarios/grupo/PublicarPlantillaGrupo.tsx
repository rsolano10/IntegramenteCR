import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../../lib/supabase";
import { callAdminAccounts } from "../../../../lib/adminAccounts";
import type { PatientRow } from "../../../../lib/patients";
import { nivelDe } from "../../../../lib/actividades/contrato";
import { nivelPorDefecto } from "../../../../lib/actividades/nivelSugerido";
import { aplicarCambios, useCatalogo, usePlantillas } from "../../../../lib/plantillas";
import { DIAS, formatDayMonth, fromDateInputValue, nextSundayAfter, toDateInputValue, weekDays } from "../../../../lib/planWeek";
import { conNombre, mensajePrimeraSemana, mensajeSemana, revisarPublicacion, tareasParaPublicar, type DatosSemana } from "../../../../lib/publicarSemana";
import { cargarHistorialJuegos } from "../../../../lib/useHistorialJuegos";
import { cargarPerfilRecursos } from "../../../../lib/usePerfilRecursos";
import { AccionGrupoModal, type PersonaGrupo } from "./AccionGrupoModal";

// Lo que hay que saber de cada persona antes de publicarle una semana.
async function cargarDatos(ids: string[]): Promise<Map<string, DatosSemana>> {
  // Alcanza con las semanas recientes: las que terminaron no estorban.
  const desde = new Date(Date.now() - 15 * 86_400_000).toISOString();
  const [cuentas, planes, borradores] = await Promise.all([
    supabase.from("patients").select("id, aprobada_en").in("id", ids),
    supabase.from("plans").select("patient_id, publish_at").in("patient_id", ids).eq("status", "published").eq("origen", "clinica").gte("publish_at", desde),
    supabase.from("semanas_borrador").select("patient_id").in("patient_id", ids),
  ]);
  const error = cuentas.error ?? planes.error ?? borradores.error;
  if (error) throw error;
  const perfiles = new Map<string, DatosSemana["perfil"]>();
  const cola = [...ids];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let id = cola.shift(); id; id = cola.shift()) perfiles.set(id, await cargarPerfilRecursos(id).catch(() => null));
    }),
  );
  const conBorrador = new Set((borradores.data ?? []).map((b) => b.patient_id as string));
  return new Map(
    ids.map((id) => [
      id,
      {
        aprobada: !!(cuentas.data ?? []).find((c) => c.id === id)?.aprobada_en,
        publicadas: (planes.data ?? []).filter((p) => p.patient_id === id).map((p) => p.publish_at as string),
        conBorrador: conBorrador.has(id),
        perfil: perfiles.get(id) ?? null,
      },
    ]),
  );
}

const campo = "w-full min-h-11 px-3 rounded-xl border-[1.5px] border-borde-control bg-white font-sans text-[15px] text-tinta";
const primerNombre = (p: PatientRow) => p.nombre.split(" ")[0];
const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// Una plantilla para varias personas: la misma semana, cada una con sus
// reglas de seguridad y el nivel de juegos que le toca.
export function PublicarPlantillaGrupo({ elegidas, onTerminado, onClose }: { elegidas: PatientRow[]; onTerminado: (m: string, error?: boolean) => void; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: plantillas, isError: sinPlantillas } = usePlantillas();
  const { data: catalogo, isError: sinCatalogo } = useCatalogo();
  // La lista y las fechas quedan como estaban al abrir.
  const [personas] = useState(elegidas);
  const [fechas] = useState(() => {
    const hoy = fromDateInputValue(toDateInputValue(new Date()));
    return { hoy, domingo: nextSundayAfter(hoy) };
  });
  const [plantillaId, setPlantillaId] = useState("");
  const [cuando, setCuando] = useState<"domingo" | "hoy">("domingo");
  const [mensaje, setMensaje] = useState(mensajeSemana("{nombre}"));

  const ids = useMemo(() => personas.map((p) => p.id), [personas]);
  const { data: datos, isError: sinDatos } = useQuery({ queryKey: ["grupo-semana", ids], queryFn: () => cargarDatos(ids), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false });

  const activas = (plantillas ?? []).filter((p) => !p.archivada && p.tareas.length > 0);
  const plantilla = activas.find((p) => p.id === plantillaId) ?? null;
  const recursos = useMemo(() => new Map((catalogo ?? []).map((r) => [r.id, r])), [catalogo]);
  const inicio = fechas[cuando];
  const days = useMemo(() => weekDays(inicio), [inicio]);
  // Desde hoy, los días de la plantilla que ya pasaron no entran para nadie.
  const tareas = useMemo(() => (plantilla?.tareas ?? []).filter((t) => days.some((d) => d.dia === DIAS[t.dia_idx])), [plantilla, days]);
  const pasadas = (plantilla?.tareas.length ?? 0) - tareas.length;

  const lista = useMemo<PersonaGrupo[] | null>(() => {
    if (!plantilla || !catalogo || !datos) return null;
    return personas.map((p) => {
      const r = revisarPublicacion(datos.get(p.id)!, tareas, recursos, inicio);
      if (r.motivo !== null) return { id: p.id, nombre: p.nombre, motivo: r.motivo };
      const avisos = [
        ...r.quitadas.map((q) => `Sin «${q.titulo}»: ${minuscula(q.motivo)}`),
        p.plan_status === "pendiente" ? "Es su primera semana: revisá antes su evaluación." : "",
        p.links.some((l) => l.relation !== "profesional_asignado") ? "" : "No tiene cuenta vinculada: nadie recibe el aviso.",
      ].filter(Boolean);
      return { id: p.id, nombre: p.nombre, avisos };
    });
  }, [plantilla, catalogo, datos, personas, tareas, recursos, inicio]);

  const primeras = personas.filter((p) => p.plan_status === "pendiente").length;

  async function publicar(id: string): Promise<string> {
    const p = personas.find((x) => x.id === id)!;
    if (!plantilla || !catalogo) throw new Error("Elegí la plantilla de nuevo.");
    // Se revisa otra vez justo antes: alguien más pudo publicarle mientras
    // tanto, o un intento anterior sí quedó guardado.
    const d = (await cargarDatos([id])).get(id)!;
    const r = revisarPublicacion(d, tareas, recursos, inicio);
    if (r.motivo !== null) throw new Error(r.motivo);
    const { drafts } = aplicarCambios({ ...plantilla, tareas: r.tareas }, [], catalogo, days);
    // Juegos sin nivel: el último que tuvo esta persona o el de su etapa.
    const juegoDe = (rid: string | null) => {
      const extras = rid ? recursos.get(rid)?.extras : null;
      return extras?.modo === "interactiva" ? extras : null;
    };
    const historial = drafts.some((x) => juegoDe(x.mediaResourceId) && !x.nivelInteractivo) ? await cargarHistorialJuegos(id) : [];
    const conNivel = drafts.map((x) => {
      const juego = juegoDe(x.mediaResourceId);
      if (!juego || x.nivelInteractivo) return x;
      return { ...x, nivelInteractivo: nivelPorDefecto({ resourceId: x.mediaResourceId!, historial, etapas: d.perfil?.etapas, delRecurso: nivelDe(juego) }).nivel };
    });
    const primera = p.plan_status === "pendiente";
    const texto = primera ? mensajePrimeraSemana(primerNombre(p)) : conNombre(mensaje.trim(), primerNombre(p));
    const { error } = await supabase.rpc("assign_initial_plan", {
      p_patient_id: id,
      p_tasks: tareasParaPublicar(conNivel, days),
      p_vista_completa: null,
      p_publish_at: inicio.toISOString(),
      p_mensaje_bienvenida: primera ? texto : null,
    });
    if (error) throw new Error("No pudimos publicar. Probá de nuevo.");
    queryClient.invalidateQueries({ queryKey: ["patient-plans", id] });
    // La semana ya quedó: si el aviso falla, se dice, pero no se repite.
    try {
      const res = (await callAdminAccounts("notify_plan_assigned", { patientId: id, mensaje: texto, primeraVez: primera })) as { canales?: string[] };
      return res.canales?.length ? `Publicada. Aviso por ${res.canales.join(", ")}` : "Publicada, sin aviso enviado";
    } catch {
      return "Publicada, pero el aviso no salió";
    }
  }

  const fallo = sinPlantillas || sinCatalogo || sinDatos;
  return (
    <AccionGrupoModal
      titulo="Asignar plantilla y publicar"
      descripcion="Todas reciben la misma semana. A cada persona se le quitan las actividades que no son para su perfil."
      opciones={
        <>
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Plantilla
            <select value={plantillaId} onChange={(e) => setPlantillaId(e.target.value)} className={campo}>
              <option value="">Elegí una plantilla…</option>
              {activas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.perfil_objetivo ? ` · ${p.perfil_objetivo}` : ""} ({p.tareas.length})
                </option>
              ))}
            </select>
          </label>
          <fieldset className="m-0 p-0 border-0 grid gap-1">
            <legend className="p-0 mb-1 text-[14px] font-semibold text-tinta">Cuándo empieza</legend>
            {(
              [
                ["domingo", `El domingo ${formatDayMonth(fechas.domingo)}`, "La familia la ve desde ese día."],
                ["hoy", "Hoy", "Solo para quienes no tienen una semana en curso."],
              ] as const
            ).map(([v, label, nota]) => (
              <label key={v} className="flex items-start gap-2.5 py-1.5 cursor-pointer text-[15px] text-tinta">
                <input type="radio" name="cuando" checked={cuando === v} onChange={() => setCuando(v)} className="mt-0.5 w-5 h-5 shrink-0 accent-verde-profundo" />
                <span>
                  {label}. <span className="text-tinta-suave">{nota}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {pasadas > 0 && (
            <p className="m-0 text-[14px] text-aviso-texto">
              {pasadas} de {plantilla!.tareas.length} actividades son de días que ya pasaron y no entran.
            </p>
          )}
          <label className="grid gap-1.5 text-[14px] font-semibold text-tinta">
            Mensaje para las familias
            <textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={3} className={`${campo} py-2.5 font-normal leading-relaxed`} />
            <span className="text-[13.5px] font-normal text-tinta-suave">
              Donde dice {"{nombre}"} va el nombre de cada persona.
              {primeras > 0 && " Quienes reciben su primera semana reciben el mensaje de bienvenida de siempre."}
            </span>
          </label>
        </>
      }
      personas={mensaje.trim() ? lista : null}
      pendiente={fallo ? "No pudimos cargar los datos. Cerrá esta ventana y probá de nuevo." : !plantilla ? "Elegí la plantilla para ver a quién se le publica." : !mensaje.trim() ? "Escribí el mensaje para las familias." : "Revisando el perfil de cada persona…"}
      boton="Publicar"
      ejecutar={publicar}
      onTerminado={onTerminado}
      onClose={onClose}
    />
  );
}
