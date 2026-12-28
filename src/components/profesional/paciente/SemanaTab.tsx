import { textoAyuda } from "../../../lib/desempeno";
import { textoEsfuerzo } from "../../../lib/esfuerzo";
import { dificultadLabel } from "../../../lib/actividades/nivelSugerido";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { DIAS, formatHora, semanaTerminada, weekDays } from "../../../lib/planWeek";
import { Button } from "../../ui/Button";
import { NuevaTareaModal } from "../tareas/NuevaTareaModal";
import { EstadoRevisionChip } from "../../revision/EstadoRevision";
import { Tarjeta } from "../../revision/PanelRevision";
import { useDecidirItem, useEstadoRevision, useItemsRevision } from "../../../lib/revisiones";
import { estadoMeta, moodMeta, weekStats, type PlanSummary, type TaskRow } from "../../../lib/seguimiento";

export type { PlanSummary, TaskRow };

// Una semana en detalle, en el orden en que se revisa: qué contó la familia,
// lo que no salió como estaba, el resto por día (a un toque) y la revisión.
// Se usa para la semana que hay que revisar y en cada fila de las anteriores.
export function SemanaDetalle({
  plan,
  tasks,
  patientId,
  patientNombre,
  enCurso = false,
}: {
  plan: PlanSummary;
  tasks: TaskRow[];
  patientId: string;
  patientNombre: string;
  // Todavía no terminó: responder queda a un toque, sin proponerlo.
  enCurso?: boolean;
}) {
  const [todas, setTodas] = useState(false);
  const days = weekDays(new Date(plan.publish_at));
  const byDia = new Map<string, TaskRow[]>();
  for (const t of tasks) byDia.set(t.dia, [...(byDia.get(t.dia) ?? []), t]);
  const orden = [...new Set(days.map((d) => d.dia))];
  const dias = [...orden, ...[...byDia.keys()].filter((d) => !orden.includes(d)).sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b))];
  const stats = weekStats(tasks);
  const paraMirar = dias.flatMap((d) => byDia.get(d) ?? []).filter(necesitaMirada);

  return (
    <div className="grid gap-5 min-w-0">
      <EvaluacionFamilia plan={plan} stats={stats} />

      {paraMirar.length > 0 && (
        <div>
          <h3 className="m-0 mb-1 text-lectura font-bold text-tinta">Para mirar</h3>
          <ul className="m-0 p-0 list-none">
            {paraMirar.map((t) => (
              <FilaTarea key={t.id} t={t} conDia />
            ))}
          </ul>
        </div>
      )}

      {tasks.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setTodas((v) => !v)}
            aria-expanded={todas}
            className="min-h-11 border-0 bg-transparent p-0 text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer"
          >
            {todas ? "Ver menos" : tasks.length === 1 ? "Ver la actividad" : `Ver las ${tasks.length} actividades por día`}
          </button>
          {todas && (
            <div className="grid gap-4 mt-2">
              {dias.map((dia) => {
                const list = byDia.get(dia);
                if (!list) return null;
                const fecha = days.find((d) => d.dia === dia)?.date;
                return (
                  <div key={dia}>
                    <p className="m-0 text-nota text-tinta-suave">
                      <strong className="text-base text-tinta">{dia}</strong>
                      {fecha && ` ${fecha.toLocaleDateString("es-CR", { day: "numeric", month: "short" })}`} · {resumenDia(list)}
                    </p>
                    <ul className="m-0 p-0 list-none">
                      {list.map((t) => (
                        <FilaTarea key={t.id} t={t} />
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="m-0 text-base text-tinta-suave">Sin actividades.</p>
      )}

      <RevisionClinica plan={plan} stats={stats} patientId={patientId} patientNombre={patientNombre} plegada={enCurso} />
    </div>
  );
}

// Lo que conviene mirar antes de responder: no se hizo o quedó a medias, dejó
// un comentario, resultó difícil o no podía conversar mientras se movía.
const necesitaMirada = (t: TaskRow) => t.estado === "no" || t.estado === "parcial" || !!t.comentario || t.dificultad_percibida === "dificil" || t.esfuerzo_percibido === "no_podia";

// «2 hechas · 5 sin registrar»: el día de un vistazo.
function resumenDia(list: TaskRow[]): string {
  const n = (e: TaskRow["estado"]) => list.filter((t) => t.estado === e).length;
  const partes = [
    n("realizado") && `${n("realizado")} ${n("realizado") === 1 ? "hecha" : "hechas"}`,
    n("parcial") && `${n("parcial")} en parte`,
    n("no") && `${n("no")} no se ${n("no") === 1 ? "hizo" : "hicieron"}`,
    n("pendiente") && `${n("pendiente")} sin registrar`,
    n("futuro") && `${n("futuro")} por venir`,
  ].filter(Boolean);
  return partes.join(" · ") || "sin actividades";
}

const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function FilaTarea({ t, conDia = false }: { t: TaskRow; conDia?: boolean }) {
  const notas = [
    t.dificultad_percibida && `Le resultó ${dificultadLabel[t.dificultad_percibida].toLowerCase()}`,
    textoAyuda(t.ayuda_recibida) && capital(textoAyuda(t.ayuda_recibida)!),
    textoEsfuerzo(t.esfuerzo_percibido) && capital(textoEsfuerzo(t.esfuerzo_percibido)!),
  ].filter(Boolean);
  return (
    <li className="flex items-start gap-3 border-t border-borde-suave py-2.5">
      <div className="min-w-0 flex-1">
        <p className="m-0 text-base leading-snug text-tinta">
          {conDia && <span className="text-tinta-suave">{t.dia} · </span>}
          {t.titulo}
          {!conDia && t.hora && <span className="text-tinta-suave"> · {formatHora(t.hora)}</span>}
        </p>
        {notas.length > 0 && <p className="m-0 text-nota text-tinta-suave">{notas.join(" · ")}</p>}
        {t.comentario && (
          <p className="m-0 mt-0.5 text-base leading-snug text-aviso-texto">
            <strong>{t.modulo === "vida_diaria" ? "Lo que contaron:" : "Ayuda que necesitó:"}</strong> {t.comentario}
          </p>
        )}
      </div>
      <span className={`shrink-0 text-nota font-semibold rounded-full px-2.5 py-0.5 ${estadoMeta[t.estado].chip}`}>{estadoMeta[t.estado].label}</span>
    </li>
  );
}

export function EvaluacionFamilia({ plan, stats }: { plan: PlanSummary; stats: ReturnType<typeof weekStats> }) {
  const mood = plan.week_mood ? moodMeta[plan.week_mood] : null;
  if (!plan.family_reviewed_at)
    return (
      <p className="m-0 text-base leading-relaxed text-tinta-suave">
        {/* Misma regla que la familia: puede evaluar cuando registró todo o
            cuando la semana terminó. */}
        {stats.total > 0 && stats.abiertas === 0
          ? "Ya registraron todo; tienen la evaluación disponible pero todavía no la enviaron."
          : semanaTerminada(plan.publish_at)
            ? "La semana terminó y la familia todavía no la evaluó (ya la tiene disponible)."
            : `La familia la puede evaluar cuando registre ${stats.abiertas === 1 ? "la actividad que falta" : `las ${stats.abiertas} actividades que faltan`} o cuando termine la semana.`}
      </p>
    );
  return (
    <div className="grid gap-2">
      <h3 className="m-0 text-lectura font-bold text-tinta">Lo que contó la familia</h3>
      {plan.review_preocupacion && (
        <p className="m-0 rounded-campo border border-riesgo-borde bg-riesgo px-4 py-3 text-base leading-relaxed text-riesgo-texto">
          <strong>Les preocupó:</strong> «{plan.review_preocupacion}»
        </p>
      )}
      <p className="m-0 text-base leading-relaxed text-tinta">
        {mood && `Ánimo: ${mood.label.toLowerCase()}. `}
        {plan.review_favorita ? `Lo que más le gustó: «${plan.review_favorita}». ` : "No indicaron qué le gustó más. "}
        {!plan.review_preocupacion && "Nada les preocupó en particular."}
      </p>
    </div>
  );
}

function RevisionClinica({
  plan,
  stats,
  patientId,
  patientNombre,
  plegada,
}: {
  plan: PlanSummary;
  stats: ReturnType<typeof weekStats>;
  patientId: string;
  patientNombre: string;
  plegada: boolean;
}) {
  const [abierta, setAbierta] = useState(!plegada);
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pedir, setPedir] = useState(false);
  const [pedido, setPedido] = useState("");

  const sugerido = useMemo(() => {
    const nombre = patientNombre.split(" ")[0];
    // Según lo que realmente pasó: nunca agradecer registros que no hubo.
    const hechas = stats.realizado + stats.parcial;
    const registradas = stats.total - stats.abiertas;
    const base =
      stats.total > 0 && hechas >= Math.ceil(stats.total * 0.7)
        ? `¡Qué buena semana! ${nombre} hizo ${hechas} de ${stats.total} ${stats.total === 1 ? "actividad" : "actividades"}.`
        : registradas === 0
          ? `Vimos que esta semana no quedaron registros de ${nombre}. Si algo les dificultó hacer las actividades, contanos por WhatsApp y lo ajustamos.`
          : `Gracias por contarnos cómo fue la semana de ${nombre}. Para la próxima vamos a ajustar las actividades para que sea más fácil hacerlas.`;
    return `${base}${plan.review_preocupacion ? " Leímos lo que nos contaste y lo tomamos en cuenta para la próxima semana." : ""} `;
  }, [stats, plan.review_preocupacion, patientNombre]);

  useEffect(() => {
    if (!plan.reviewed_at) setFeedback(sugerido);
  }, [plan.id, plan.reviewed_at, sugerido]);

  async function markReviewed() {
    setError("");
    setSaving(true);
    const { error: rpcError } = await supabase.rpc("review_week", { p_plan_id: plan.id, p_feedback: feedback.trim() || null });
    setSaving(false);
    if (rpcError) {
      setError("No pudimos guardar la revisión. Probá de nuevo.");
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["patient-plans", patientId] });
    queryClient.invalidateQueries({ queryKey: ["patients"] });
  }

  if (!abierta && !plan.reviewed_at)
    return (
      <div>
        <button type="button" onClick={() => setAbierta(true)} className="min-h-11 border-0 bg-transparent p-0 text-base font-semibold text-verde-profundo cursor-pointer underline underline-offset-4">
          Responder antes de que termine
        </button>
        <DelEquipo planId={plan.id} />
      </div>
    );
  return (
    <div className="border-t border-borde pt-4">
      <h3 className="m-0 mb-1 text-lectura font-bold text-tinta">Tu respuesta a la familia</h3>
      {plan.reviewed_at ? (
        <div className="grid gap-2">
          <p className="m-0 text-base font-semibold text-[#22663f]">
            ✓ Revisada el {new Date(plan.reviewed_at).toLocaleDateString("es-CR", { day: "numeric", month: "long" })}
          </p>
          {plan.feedback_mensaje && <p className="m-0 text-base leading-relaxed text-tinta bg-campo rounded-campo p-4">{plan.feedback_mensaje}</p>}
        </div>
      ) : (
        <div className="grid gap-2.5">
          <p className="m-0 text-base text-tinta-suave">La lee en el resumen de la semana. Podés dejarla vacía.</p>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={4}
            aria-label="Mensaje para la familia"
            className="w-full rounded-campo border border-borde-control bg-white px-4 py-3 font-sans text-base leading-relaxed text-tinta resize-y focus:border-verde-profundo"
          />
          {error && <p role="alert" className="m-0 text-base text-alerta-texto">{error}</p>}
          <Button dense onClick={markReviewed} disabled={saving} className="justify-self-start">
            {saving ? "Guardando…" : "Marcar como revisada"}
          </Button>
        </div>
      )}
      {/* Pedirle a alguien del equipo clínico que mire esta semana. */}
      <button type="button" onClick={() => setPedir(true)} className="mt-1 min-h-11 border-0 bg-transparent p-0 text-base font-semibold text-verde-profundo cursor-pointer underline underline-offset-4">
        Pedir opinión al equipo sobre esta semana
      </button>
      {pedido && <p className="m-0 mt-1.5 text-[12.5px] text-[#22663f]">{pedido}</p>}
      <DelEquipo planId={plan.id} />
      {pedir && (
        <NuevaTareaModal
          contexto={{ tipo: "revisar_semana", patientId, patientNombre, planId: plan.id }}
          onClose={() => setPedir(false)}
          onCreada={(m) => {
            setPedir(false);
            setPedido(m);
          }}
        />
      )}
    </div>
  );
}

// Lo que dejó el equipo sobre esta semana: comentarios sobre los registros y
// sugerencias para la próxima (esas esperan en el próximo borrador).
function DelEquipo({ planId }: { planId: string }) {
  const { data: estado } = useEstadoRevision("plan", planId);
  const { data: items } = useItemsRevision("plan", planId);
  const decidir = useDecidirItem();
  const abiertos = (items ?? []).filter((i) => i.estado === "abierta");
  if (!estado || (estado.estado === "sin_revisar" && abiertos.length === 0)) return null;
  const sugerencias = abiertos.filter((i) => i.clase === "sugerencia").length;
  return (
    <div className="mt-4 pt-3 border-t border-borde-suave grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[14px] tracking-[0.14em] uppercase text-tinta-tenue font-semibold">Del equipo</p>
        <EstadoRevisionChip estado={estado} compacto />
      </div>
      {sugerencias > 0 && <p className="m-0 text-[12.5px] text-[#6e521c]">{sugerencias} {sugerencias === 1 ? "sugerencia te espera" : "sugerencias te esperan"} al armar la próxima semana.</p>}
      <ul className="m-0 p-0 list-none grid gap-2">
        {abiertos
          .filter((i) => i.clase === "comentario")
          .map((i) => (
            <Tarjeta
              key={i.id}
              i={i}
              acciones={
                <button type="button" onClick={() => decidir.mutate({ id: i.id, estado: "resuelta" })} className="inline-flex items-center min-h-8 px-3 rounded-full border-[1.5px] border-borde bg-white text-[12.5px] font-semibold text-tinta cursor-pointer font-sans">
                  Marcar resuelto
                </button>
              }
            />
          ))}
      </ul>
    </div>
  );
}
