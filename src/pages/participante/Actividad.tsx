import { useNavigate, useParams } from "react-router-dom";
import { BigActionButton } from "../../components/ui/BigActionButton";
import { PlayIcon } from "../../components/ui/Icons";
import { speak } from "../../lib/speech";
import { usePlanActual, useGuardarProgreso } from "../../lib/usePlan";
import { guionDe } from "../../lib/sesiones";
import { PanelActividad } from "../../components/actividad/PanelActividad";
import { Cargando } from "../../components/ui/Cargando";
import { ActividadNoEsta } from "../../components/ui/ActividadNoEsta";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";
import { BotonVolver } from "../../components/ui/BotonVolver";

// La actividad, vista por la persona: el mismo tablero que la familia, en
// letra grande, con «Escuchar» y «Necesito ayuda». Se registra al terminar
// la actividad, no desde acá.
export function ParticipanteActividad() {
  const navigate = useNavigate();
  const { taskId } = useParams();
  const { days, planMeta, estado, reintentar, paciente: myPatient } = usePlanActual(taskId);
  const guardarProgreso = useGuardarProgreso(myPatient?.id);

  const today = days?.find((d) => d.tasks.some((t) => t.id === taskId));
  const task = today?.tasks.find((t) => t.id === taskId) ?? null;

  const volver = (
    <BotonVolver respaldo="/app/participante/hoy" texto="Volver a Hoy" className="mb-2" />
  );

  if (estado === "cargando") return <Cargando />;
  if (estado === "error") {
    return (
      <>
        {volver}
        <ErrorDeCarga large onReintentar={reintentar} />
      </>
    );
  }

  if (!task || !today) {
    return (
      <>
        {volver}
        <ActividadNoEsta ruta="/app/participante/hoy" large />
      </>
    );
  }

  const frase = guionDe(task.codigo)?.frase ?? task.intro ?? task.detalle ?? "";

  return (
    <>
      {volver}
      <PanelActividad
        task={task}
        dia={today}
        rutaPasos={`/app/participante/actividad/${task.id}/pasos`}
        publishAt={planMeta?.publish_at ?? null}
        onGuardarProgreso={(p) => guardarProgreso(task.id, p)}
        large
      />
      <div className="grid gap-3 mt-4">
        <BigActionButton variant="tertiary" size="md" onClick={() => speak([task.titulo, frase].filter(Boolean).join(". "))} className="inline-flex items-center justify-center gap-2.5">
          <PlayIcon /> Escuchar de qué se trata
        </BigActionButton>
        <BigActionButton variant="caution" size="md" onClick={() => navigate("/app/participante/ayuda")}>
          Necesito ayuda
        </BigActionButton>
      </div>
    </>
  );
}
