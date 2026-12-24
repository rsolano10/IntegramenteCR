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

// Una semana en detalle: actividad por actividad, la evaluación de la
// familia y la revisión de la clínica. Se usa para la semana destacada y
// dentro de cada fila del historial.
export function SemanaDetalle({
  plan,
  tasks,
  patientId,
  patientNombre,
  compact = false,
}: {
  plan: PlanSummary;
  tasks: TaskRow[];
  patientId: string;
  patientNombre: string;
  compact?: boolean;
}) {
  const days = weekDays(new Date(plan.publish_at));
  const byDia = new Map<string, TaskRow[]>();
  for (const t of tasks) byDia.set(t.dia, [...(byDia.get(t.dia) ?? []), t]);
  const orden = [...new Set(days.map((d) => d.dia))];
  const extra = [...byDia.keys()].filter((d) => !orden.includes(d)).sort((a, b) => DIAS.indexOf(a) - DIAS.indexOf(b));

  return (
    <div className={`grid gap-5 ${compact ? "" : "lg:grid-cols-[minmax(0,1fr)_320px] items-start"}`}>
      <div className="grid gap-3 min-w-0">
        {[...orden, ...extra].map((dia) => {
          const list = byDia.get(dia);
          if (!list) return null;
          const fecha = days.find((d) => d.dia === dia)?.date;
          return (
            <div key={dia}>
              <p className="m-0 mb-1.5 text-[12.5px] font-semibold text-tinta-suave">
                {dia}
                {fecha && <span className="font-normal text-tinta-tenue"> · {fecha.toLocaleDateString("es-CR", { day: "numeric", month: "short" })}</span>}
                <span className="font-normal text-tinta-tenue"> · {resumenDia(list)}</span>
              </p>
              <DiaActividades list={list} />
            </div>
          );
        })}
        {tasks.length === 0 && <p className="m-0 text-[14px] text-tinta-tenue">Sin actividades.</p>}
      </div>
      <div className="grid gap-3">
        <EvaluacionFamilia plan={plan} stats={weekStats(tasks)} />
        <RevisionClinica plan={plan} stats={weekStats(tasks)} patientId={patientId} patientNombre={patientNombre} />
      </div>
    </div>
  );
}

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

// Lo registrado (o con comentario) a la vista; lo que no se registró, en
// una línea plegada (antes era una tarjeta por actividad: 49 «Sin registrar»).
function DiaActividades({ list }: { list: TaskRow[] }) {
  const sinRegistro = list.filter((t) => (t.estado === "pendiente" || t.estado === "futuro") && !t.comentario);
  const visibles = list.filter((t) => !sinRegistro.includes(t));
  return (
    <div className="grid gap-1.5">
      {visibles.map((t) => (
        <TarjetaTarea key={t.id} t={t} />
      ))}
      {sinRegistro.length > 0 && (
        <details className="group rounded-xl border border-dashed border-borde-suave px-3.5 py-2">
          <summary className="cursor-pointer text-[13.5px] text-tinta-suave marker:text-tinta-tenue">
            {sinRegistro.length} {sinRegistro.length === 1 ? "actividad" : "actividades"} {sinRegistro[0].estado === "futuro" ? "por venir" : "sin registrar"}:{" "}
            <span className="text-tinta-tenue">{sinRegistro.map((t) => t.titulo).join(", ")}</span>
          </summary>
          <div className="grid gap-1.5 mt-2">
            {sinRegistro.map((t) => (
              <TarjetaTarea key={t.id} t={t} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function TarjetaTarea({ t }: { t: TaskRow }) {
  return (
    <div className="rounded-xl bg-campo border border-borde-suave px-3.5 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 text-[14.5px] text-tinta">
          {t.titulo}
          {t.hora && <span className="text-[12.5px] text-tinta-tenue"> · {formatHora(t.hora)}</span>}
        </p>
        <span className="shrink-0 flex flex-wrap justify-end gap-1">
          {t.dificultad_percibida && (
            <span className="text-[14px] font-semibold rounded-full px-2 py-0.5 bg-white border border-borde text-tinta-suave" title="Cómo le resultó el juego, según la familia">
              Le resultó {dificultadLabel[t.dificultad_percibida].toLowerCase()}
            </span>
          )}
          {textoAyuda(t.ayuda_recibida) && (
            <span className="text-[14px] font-semibold rounded-full px-2 py-0.5 bg-white border border-borde text-tinta-suave" title="Cuánta ayuda necesitó, según la familia">
              {capital(textoAyuda(t.ayuda_recibida)!)}
            </span>
          )}
          {textoEsfuerzo(t.esfuerzo_percibido) && (
            <span
              className={`text-[14px] font-semibold rounded-full px-2 py-0.5 ${t.esfuerzo_percibido === "no_podia" ? "bg-aviso text-aviso-texto" : "bg-white border border-borde text-tinta-suave"}`}
              title="Esfuerzo durante el ejercicio, según quien registra"
            >
              {capital(textoEsfuerzo(t.esfuerzo_percibido)!)}
            </span>
          )}
          <span className={`text-[14px] font-semibold rounded-full px-2 py-0.5 ${estadoMeta[t.estado].chip}`}>{estadoMeta[t.estado].label}</span>
        </span>
      </div>
      {t.comentario && (
        <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-aviso-texto">
          <strong>{t.modulo === "vida_diaria" ? "Lo que contaron:" : "Ayuda que necesitó:"}</strong> {t.comentario}
        </p>
      )}
    </div>
  );
}

export function EvaluacionFamilia({ plan, stats }: { plan: PlanSummary; stats: ReturnType<typeof weekStats> }) {
  const mood = plan.week_mood ? moodMeta[plan.week_mood] : null;
  return (
    <section className="rounded-2xl bg-white border-[1.5px] border-verde-serenidad p-4">
      <p className="m-0 mb-2.5 text-[14px] tracking-[0.14em] uppercase text-verde-profundo font-semibold">Evaluación de la familia</p>
      {plan.family_reviewed_at ? (
        <div className="grid gap-2">
          {mood && (
            <div className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${mood.tone}`}>
              <span aria-hidden="true" className="text-[18px] leading-none">{mood.icon}</span>
              <span className="text-[13.5px] font-semibold">Ánimo: {mood.label.toLowerCase()}</span>
            </div>
          )}
          <Quote label="Lo que más le gustó" text={plan.review_favorita} empty="No lo indicaron." />
          <Quote label="Algo que les preocupó" text={plan.review_preocupacion} empty="Nada en particular." highlight={!!plan.review_preocupacion} />
        </div>
      ) : (
        <p className="m-0 text-[13.5px] leading-relaxed text-tinta-suave">
          {/* Misma regla que la familia: puede evaluar cuando registró todo o
              cuando la semana terminó. */}
          {stats.total > 0 && stats.abiertas === 0
            ? "Ya registraron todo; tienen la evaluación disponible pero todavía no la enviaron."
            : semanaTerminada(plan.publish_at)
              ? "La semana terminó y la familia todavía no la evaluó (ya la tiene disponible)."
              : `La familia la puede evaluar cuando registre ${stats.abiertas === 1 ? "la actividad que falta" : `las ${stats.abiertas} actividades que faltan`} o cuando termine la semana.`}
        </p>
      )}
    </section>
  );
}

function Quote({ label, text, empty, highlight = false }: { label: string; text: string | null; empty: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl px-3 py-2 border ${highlight ? "bg-riesgo border-riesgo-borde" : "bg-campo border-borde-suave"}`}>
      <p className={`m-0 text-[14px] uppercase tracking-[0.08em] ${highlight ? "text-riesgo-texto" : "text-tinta-tenue"}`}>{label}</p>
      <p className={`m-0 mt-0.5 text-[14px] leading-relaxed ${text ? (highlight ? "text-riesgo-texto font-semibold" : "text-tinta") : "text-tinta-tenue italic"}`}>
        {text ? `“${text}”` : empty}
      </p>
    </div>
  );
}

function RevisionClinica({
  plan,
  stats,
  patientId,
  patientNombre,
}: {
  plan: PlanSummary;
  stats: ReturnType<typeof weekStats>;
  patientId: string;
  patientNombre: string;
}) {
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

  return (
    <section className="rounded-2xl bg-white border border-borde p-4">
      <p className="m-0 mb-2.5 text-[14px] tracking-[0.14em] uppercase text-tinta-tenue font-semibold">Tu revisión</p>
      {plan.reviewed_at ? (
        <div className="grid gap-2">
          <p className="m-0 text-[14px] font-semibold text-[#22663f]">
            ✓ Revisada el {new Date(plan.reviewed_at).toLocaleDateString("es-CR", { day: "numeric", month: "long" })}
          </p>
          {plan.feedback_mensaje && <p className="m-0 text-[13.5px] leading-relaxed text-tinta-suave bg-campo rounded-xl p-3">{plan.feedback_mensaje}</p>}
        </div>
      ) : (
        <div className="grid gap-2.5">
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={4}
            aria-label="Mensaje para la familia"
            className="w-full rounded-xl border-[1.5px] border-borde-control bg-campo px-3 py-2.5 font-sans text-[13.5px] leading-relaxed text-tinta resize-y focus:border-verde-profundo"
          />
          <p className="m-0 -mt-1 text-[12px] text-tinta-tenue">La familia lo ve en el resumen de la semana. Podés dejarlo vacío.</p>
          {error && <p className="m-0 text-[13px] text-alerta-texto">{error}</p>}
          <Button variant="ink" dense onClick={markReviewed} disabled={saving}>
            {saving ? "Guardando…" : "Marcar como revisada"}
          </Button>
        </div>
      )}
      {/* Pedirle a alguien del equipo clínico que mire esta semana. */}
      <button type="button" onClick={() => setPedir(true)} className="mt-3 border-0 bg-transparent p-0 text-[13px] font-semibold text-verde-profundo cursor-pointer underline decoration-dotted">
        Pedir revisión de esta semana al equipo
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
    </section>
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
