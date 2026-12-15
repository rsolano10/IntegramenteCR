import type { Momento } from "../../lib/sesiones";
export { MOMENTO } from "../../lib/sesiones/estilosPartes";

// Los tres momentos de una actividad en casa, según dónde está el teléfono.
// Se ven antes de empezar (el mapa) y arriba de cada pantalla (la etiqueta),
// para que nunca haya sorpresas: qué parte es solo de la familia, cuándo el
// teléfono queda en la mesa y cuándo se usa la pantalla juntos.

export function DibujoMomento({ m, className = "w-6 h-6" }: { m: Momento; className?: string }) {
  const comun = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {m === "vos" && (
        <g {...comun}>
          <circle cx="12" cy="7.5" r="3.2" />
          <path d="M5.5 20c.6-3.8 3.2-6 6.5-6s5.9 2.2 6.5 6" />
        </g>
      )}
      {m === "mesa" && (
        <g {...comun}>
          <rect x="8.5" y="3" width="7" height="12" rx="1.6" />
          <path d="M3 19.5h18M10 15l-1.5 4.5M14 15l1.5 4.5" />
          <path d="M18.5 6.5a3 3 0 0 1 0 4M20.5 4.8a5.5 5.5 0 0 1 0 7.4" />
        </g>
      )}
      {m === "pantalla" && (
        <g {...comun}>
          <circle cx="6.5" cy="7" r="2.4" />
          <circle cx="17.5" cy="7" r="2.4" />
          <path d="M2.5 18c.4-3 2-4.7 4-4.7M21.5 18c-.4-3-2-4.7-4-4.7" />
          <rect x="9" y="11" width="6" height="9" rx="1.3" />
        </g>
      )}
    </svg>
  );
}
