import { useState, type ReactNode } from "react";

// Solo las excepciones a la vista: las secciones con algo pendiente se abren
// solas y el resto queda a un toque, nombrado.
export interface SeccionPlegada {
  id: string;
  titulo: string;
  pendiente?: boolean;
  contenido: ReactNode;
}

export function SeccionesPlegadas({ secciones }: { secciones: SeccionPlegada[] }) {
  // Lo que la persona abrió o cerró; si no tocó nada, manda lo pendiente.
  const [elegidas, setElegidas] = useState<Record<string, boolean>>({});
  const abierta = (s: SeccionPlegada) => elegidas[s.id] ?? !!s.pendiente;
  return (
    <>
      <div role="group" aria-label="Qué ver" className="flex flex-wrap gap-2">
        {secciones.map((s) => {
          const si = abierta(s);
          return (
            <button
              key={s.id}
              type="button"
              aria-expanded={si}
              aria-controls={`seccion-${s.id}`}
              onClick={() => setElegidas((x) => ({ ...x, [s.id]: !si }))}
              className={`min-h-11 rounded-full border px-4 font-sans text-base font-semibold cursor-pointer ${si ? "border-verde-profundo bg-verde-tenue text-verde-profundo" : "border-borde-control bg-white text-tinta"}`}
            >
              {s.titulo}
              {s.pendiente && <span className="ml-2 inline-block w-2 h-2 rounded-full bg-mostaza-vital align-middle" role="img" aria-label="con algo pendiente" />}
            </button>
          );
        })}
      </div>
      {secciones.filter(abierta).map((s) => (
        <div key={s.id} id={`seccion-${s.id}`} className="grid grid-cols-1 gap-5">
          {s.contenido}
        </div>
      ))}
    </>
  );
}
