import { usePlanActual } from "../../lib/usePlan";
import { CajaProximaSemana } from "../../components/hoy/CajaProximaSemana";
import { CierreDelDia, DiaLibre, LineaDelDia, ResumenDelDia } from "../../components/hoy/HoyDelDia";
import { siguienteDia } from "../../lib/siguienteDia";
import { AvisoEvaluarSemana, AvisoSemanaEnRevision } from "../../components/familiar/AvisoEvaluarSemana";
import { Cargando } from "../../components/ui/Cargando";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";
import { estaRegistrada } from "../../lib/estadoActividad";
import { semanaTerminada } from "../../lib/planWeek";
import { CajaComidaHoy } from "../../components/familiar/ComidaHoy";

const rutaActividad = (id: string) => `/app/participante/actividad/${id}`;

export function ParticipanteHoy() {
  // Mientras llega el paciente o la semana: cargando, nunca «día libre».
  const { days, planMeta, estado, reintentar, paciente } = usePlanActual();
  const today = days?.find((d) => d.isToday);
  const tasks = today?.tasks ?? [];
  const allTasks = days?.flatMap((d) => d.tasks) ?? [];
  const weekComplete = allTasks.length > 0 && allTasks.every((t) => t.estado !== "pendiente" && t.estado !== "futuro");

  if (estado === "cargando") return <Cargando />;
  if (estado === "error") return <ErrorDeCarga large onReintentar={reintentar} />;

  if (planMeta && semanaTerminada(planMeta.publish_at)) {
    return (
      <>
        <CajaProximaSemana large detalle="El equipo está armando tus actividades. Pronto las vas a ver acá." />
        {!planMeta.family_reviewed_at && <AvisoEvaluarSemana large completa={weekComplete} publishAt={planMeta.publish_at} to={`/app/participante/revision?plan=${planMeta.id}`} />}
      </>
    );
  }

  return (
    <>
      {tasks.length === 0 ? (
        <DiaLibre size="large" mensaje="Todavía no hay actividades para hoy." />
      ) : (
        <>
          <ResumenDelDia tasks={tasks} quien={null} size="large" />
          <div data-tour="actividades">
            <LineaDelDia tasks={tasks} size="large" rutaActividad={rutaActividad} />
          </div>
          {!weekComplete && <CierreDelDia size="large" pendientes={tasks.filter((t) => !estaRegistrada(t)).length} siguiente={siguienteDia(days ?? [])} />}
        </>
      )}

      {weekComplete && planMeta && !planMeta.family_reviewed_at && <AvisoEvaluarSemana large to={`/app/participante/revision?plan=${planMeta.id}`} />}
      {weekComplete && planMeta?.family_reviewed_at && <AvisoSemanaEnRevision large />}
      {paciente && <CajaComidaHoy patientId={paciente.id} quien={null} large ruta="/app/participante/comida" />}
    </>
  );
}
