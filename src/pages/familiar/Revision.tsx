import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAppStore } from "../../lib/store";
import { useSession } from "../../lib/useSession";
import { useMyPatient } from "../../lib/useMyPatient";
import { usePendingReviews, useSubmitWeekReview } from "../../lib/usePlan";
import { OptionGroup } from "../../components/ui/OptionGroup";
import { Button } from "../../components/ui/Button";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Cargando } from "../../components/ui/Cargando";
import { rangoSemana } from "../../lib/planWeek";

const formatWeekOf = rangoSemana;

export function Revision() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planId = searchParams.get("plan");
  const session = useSession();
  const isParticipante = session.status === "authed" && session.profile.role === "paciente";
  const revisionBase = isParticipante ? "/app/participante/revision" : "/app/revision";
  const resumenBase = isParticipante ? "/app/participante/resumen" : "/app/resumen";

  const { data: myPatient, isPending: cargandoPersona } = useMyPatient();
  const { data: pending, isPending: pendienteSinDatos } = usePendingReviews(myPatient?.id);
  const loadingPending = cargandoPersona || (!!myPatient && pendienteSinDatos);
  const submitWeekReview = useSubmitWeekReview(myPatient?.id);

  const weekMood = useAppStore((s) => s.weekMood);
  const setWeekMood = useAppStore((s) => s.setWeekMood);
  const [favorita, setFavorita] = useState("");
  const [preocupacion, setPreocupacion] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!planId) {
    if (loadingPending) return <Cargando />;
    return (
      <div>
        <BotonVolver respaldo={isParticipante ? "/app/participante/hoy" : "/app/plan"} className="mb-1" />
        <p className="m-0 mb-1.5 text-[14px] tracking-[0.14em] uppercase text-tinta-suave">Semana</p>
        <h1 className="font-serif font-normal text-[23px] m-0 mb-4.5">Semanas por evaluar</h1>
        {!pending || pending.length === 0 ? (
          <p className="m-0 text-base text-tinta-tenue">No hay semanas pendientes de evaluar por ahora.</p>
        ) : (
          <div className="grid gap-2.5">
            {pending.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`${revisionBase}?plan=${p.id}`)}
                className="text-left flex items-center justify-between gap-3 bg-white border border-borde rounded-2xl px-4 py-3.5 cursor-pointer hover:border-verde-serenidad"
              >
                <span className="text-base font-semibold text-tinta">{formatWeekOf(p.publishAt)}</span>
                <span className="text-base font-semibold text-verde-profundo">Evaluar ›</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  async function submit() {
    setError("");
    setSaving(true);
    try {
      await submitWeekReview(planId!, weekMood, favorita, preocupacion);
      navigate(`${resumenBase}?plan=${planId}`);
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "No pudimos guardar. Probá de nuevo.");
    }
  }

  return (
    <div>
      <BotonVolver respaldo={isParticipante ? "/app/participante/hoy" : "/app/plan"} className="mb-1" />
      <p className="m-0 mb-1.5 text-[14px] tracking-[0.14em] uppercase text-tinta-suave">Revisión semanal</p>
      <h1 className="font-serif font-normal text-[23px] m-0 mb-4.5">Tres preguntas y listo</h1>
      <div className="grid gap-5 mb-5">
        <div>
          <p className="m-0 mb-2.5 text-[16px] font-semibold">¿Cómo estuvo el ánimo esta semana?</p>
          <OptionGroup
            value={weekMood}
            onChange={setWeekMood}
            options={[
              { value: "better", label: "Mejor" },
              { value: "same", label: "Igual" },
              { value: "worse", label: "Más difícil" },
            ]}
          />
        </div>
        <div>
          <p className="m-0 mb-2.5 text-[16px] font-semibold">¿Qué actividad le gustó más?</p>
          <input aria-label="¿Qué actividad le gustó más?"
            type="text"
            value={favorita}
            onChange={(e) => setFavorita(e.target.value)}
            placeholder="Opcional"
            className="w-full min-h-13 px-4 rounded-xl border-[1.5px] border-borde-campo bg-campo font-sans text-[16px]"
          />
        </div>
        <div>
          <p className="m-0 mb-2.5 text-[16px] font-semibold">¿Hubo algo que te preocupó?</p>
          <input aria-label="¿Hubo algo que te preocupó?"
            type="text"
            value={preocupacion}
            onChange={(e) => setPreocupacion(e.target.value)}
            placeholder="Opcional"
            className="w-full min-h-13 px-4 rounded-xl border-[1.5px] border-borde-campo bg-campo font-sans text-[16px]"
          />
        </div>
      </div>
      {error && <p className="m-0 mb-4 text-base text-alerta-texto">{error}</p>}
      <Button variant="principal" fullWidth onClick={submit} disabled={saving}>
        {saving ? "Guardando…" : "Ver resumen de la semana"}
      </Button>
    </div>
  );
}
