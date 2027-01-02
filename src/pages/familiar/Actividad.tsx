import { useLocation, useParams } from "react-router-dom";
import { usePlanActual, useGuardarProgreso } from "../../lib/usePlan";
import { origenDeActividad } from "../../lib/useVolver";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { PanelActividad } from "../../components/actividad/PanelActividad";
import { Cargando } from "../../components/ui/Cargando";
import { ActividadNoEsta } from "../../components/ui/ActividadNoEsta";
import { ErrorDeCarga } from "../../components/ui/ErrorDeCarga";

// La pantalla de una actividad, igual desde Hoy (/app/hoy/actividad/:id) y
// desde Mi semana (/app/plan/actividad/:id). Es un tablero de la actividad
// con «Empezar» al final; el registro se hace solo dentro de la actividad
// (StepByStepActivity), nunca desde acá.
export function Actividad() {
  const { pathname } = useLocation();
  const { taskId } = useParams();
  const origen = origenDeActividad(pathname);
  const { days, planMeta, estado, reintentar, paciente: myPatient } = usePlanActual(taskId);
  const guardarProgreso = useGuardarProgreso(myPatient?.id);

  const dia = days?.find((d) => d.tasks.some((t) => t.id === taskId)) ?? null;
  const task = dia?.tasks.find((t) => t.id === taskId) ?? null;
  const botonVolver = <BotonVolver respaldo={origen.ruta} texto={`Volver a ${origen.nombre}`} className="mb-1" />;

  // «Ya no está» solo si el plan ya llegó y no está.
  if (estado === "cargando") return <Cargando />;
  if (estado === "error") {
    return (
      <div>
        {botonVolver}
        <ErrorDeCarga onReintentar={reintentar} />
      </div>
    );
  }

  if (!task || !dia) {
    return (
      <div>
        {botonVolver}
        <ActividadNoEsta ruta="/app/hoy" />
      </div>
    );
  }

  return (
    <div>
      {botonVolver}
      <div className="mt-2">
        <PanelActividad
          task={task}
          dia={dia}
          rutaPasos={`${pathname}/pasos`}
          publishAt={planMeta?.publish_at ?? null}
          onGuardarProgreso={(p) => guardarProgreso(task.id, p)}
        />
      </div>
    </div>
  );
}
