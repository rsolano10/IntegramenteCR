import { useId, useState, type ReactNode } from "react";

// Una sección plegada de la ficha: título, un resumen en una línea y el
// detalle a un toque.
export function Pliegue({ titulo, resumen, abiertoAlInicio = false, children }: { titulo: string; resumen: string; abiertoAlInicio?: boolean; children: ReactNode }) {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const id = useId();
  return (
    <div className="border-t border-borde-suave">
      <h3 className="m-0">
        <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)} className="w-full min-h-16 py-3 border-0 bg-transparent font-sans text-left flex items-center gap-3 cursor-pointer">
          <span className="flex-1 min-w-0">
            <span className="block text-lectura font-bold text-tinta">{titulo}</span>
            <span className="block text-base font-normal text-tinta-suave">{resumen}</span>
          </span>
          <Flecha abierta={abierto} />
        </button>
      </h3>
      {abierto && (
        <div id={id} className="pb-6">
          {children}
        </div>
      )}
    </div>
  );
}

export function Flecha({ abierta }: { abierta: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`w-5 h-5 shrink-0 text-tinta-suave motion-safe:transition-transform ${abierta ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9l7 7 7-7" />
    </svg>
  );
}
