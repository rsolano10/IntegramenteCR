import { useState } from "react";
import { nivelLabel, type Nivel } from "../../../lib/actividades/contrato";
import type { Sugerencia } from "../../../lib/actividades/nivelSugerido";
import { Button } from "../../ui/Button";

// Sugerencias de nivel para los juegos, según cómo le resultaron las dos
// últimas veces (lo que contó la familia al cerrar el juego). Nunca cambia
// solo: «Pasar a…» lo aplica a esta semana y a lo que se agregue después.
export function SugerenciasNivel({
  sugerencias,
  titulo,
  onAplicar,
}: {
  sugerencias: Sugerencia[];
  titulo: (resourceId: string) => string;
  onAplicar: (resourceId: string, nivel: Nivel) => void;
}) {
  const [descartadas, setDescartadas] = useState<string[]>([]);
  const visibles = sugerencias.filter((s) => !descartadas.includes(s.resourceId));
  if (!visibles.length) return null;
  return (
    <ul aria-label="Sugerencias de nivel" className="list-none m-0 p-0 grid gap-2">
      {visibles.map((s) => (
        <li key={s.resourceId} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-fila bg-aviso px-4 py-3">
          <div className="min-w-0 flex-1 basis-[240px]">
            <p className="m-0 text-base text-tinta">
              <strong>{titulo(s.resourceId)}</strong>: de nivel {nivelLabel[s.actual].toLowerCase()} a {nivelLabel[s.nivel].toLowerCase()}
            </p>
            <p className="m-0 text-nota text-tinta-suave">{s.motivo}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button dense onClick={() => onAplicar(s.resourceId, s.nivel)}>
              Pasar a {nivelLabel[s.nivel].toLowerCase()}
            </Button>
            <Button dense variant="secondary" onClick={() => setDescartadas((d) => [...d, s.resourceId])}>
              Ahora no
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
