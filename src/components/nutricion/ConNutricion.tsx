import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useMyPatient } from "../../lib/useMyPatient";
import { useAreaNutricion } from "../../lib/useNutricionArea";
import { rutaHerramientas, rutaNutricion } from "../../lib/areas";

// Nutrición la activa la clínica por persona. Sin activar, estas pantallas
// llevan a Herramientas, donde se explica.
export function ConNutricion({ participante = false }: { participante?: boolean }) {
  const { data: paciente, isPending } = useMyPatient();
  const { data: area, isPending: buscando, isError, refetch } = useAreaNutricion(paciente?.id);
  if (isPending || (paciente && buscando)) return <p className="m-0 p-5 text-base text-tinta-suave">Cargando…</p>;
  if (isError)
    return (
      <div role="alert" className="grid justify-items-start gap-3 p-5 text-[17px] text-tinta">
        No pudimos abrir Nutrición. Revisá tu conexión.
        <button type="button" onClick={() => void refetch()} className="min-h-12 rounded-full border-0 bg-verde-profundo px-6 font-sans text-base font-semibold text-white cursor-pointer">
          Probar de nuevo
        </button>
      </div>
    );
  if (!area?.activa) return <Navigate to={rutaHerramientas(participante)} replace />;
  return <Outlet />;
}

// «Comida y agua» (el recordatorio del teléfono llega acá): con Nutrición
// activa se abre Mi menú, que al completar el día invita a evaluarlo, y las
// medidas van en Mediciones.
export function ComidaSegunArea({ participante = false, children }: { participante?: boolean; children: ReactNode }) {
  const { hash } = useLocation();
  const { data: paciente } = useMyPatient();
  const { data: area, isPending } = useAreaNutricion(paciente?.id);
  if (paciente && isPending) return <p className="m-0 text-base text-tinta-suave">Cargando…</p>;
  if (area?.activa) return <Navigate to={hash === "#medidas" ? `${rutaNutricion("mediciones", participante)}#medidas` : rutaNutricion("menu", participante)} replace />;
  return <>{children}</>;
}
