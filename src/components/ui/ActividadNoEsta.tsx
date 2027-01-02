import { useNavigate } from "react-router-dom";
import { Button } from "./Button";

// La actividad de un enlace ya no existe (el equipo cambió la semana): se
// explica y se ofrece lo de hoy, en vez de dejar a la familia sin salida.
export function ActividadNoEsta({ ruta, large = false }: { ruta: string; large?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="grid gap-4 justify-items-start">
      <p className={`m-0 ${large ? "text-[22px]" : "text-[17px]"} leading-relaxed text-tinta`}>Esta actividad ya no está en el plan. Puede que el equipo haya cambiado la semana.</p>
      <Button variant="principal" onClick={() => navigate(ruta, { replace: true })}>
        Ver las actividades de hoy
      </Button>
    </div>
  );
}
