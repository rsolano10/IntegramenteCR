import type { Momento } from "../../lib/sesiones";

// Los tres momentos de una actividad en casa, según dónde está el teléfono.
// Se ven antes de empezar (el mapa) y arriba de cada pantalla (la etiqueta),
// para que nunca haya sorpresas: qué parte es solo de la familia, cuándo el
// teléfono queda en la mesa y cuándo se usa la pantalla juntos.

// Colores de la paleta oficial (index.css): arena, fría y alerta.
const MOMENTO: Record<Momento, { etiqueta: string; propia: string; fondo: string; tinta: string }> = {
  vos: { etiqueta: "Solo vos", propia: "Para preparar", fondo: "var(--color-seccion-arena)", tinta: "var(--color-riesgo-texto)" },
  mesa: { etiqueta: "Teléfono en la mesa", propia: "Teléfono en la mesa", fondo: "var(--color-seccion-fria)", tinta: "var(--color-verde-profundo)" },
  pantalla: { etiqueta: "Juntos en la pantalla", propia: "En la pantalla", fondo: "var(--color-alerta)", tinta: "var(--color-alerta-texto)" },
};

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

// La etiqueta arriba de cada pantalla.
export function ChipMomento({ m, propia = false, large = false }: { m: Momento; propia?: boolean; large?: boolean }) {
  const d = MOMENTO[m];
  return (
    <p
      className={`m-0 mb-3 self-start inline-flex items-center gap-2 rounded-full pl-2.5 pr-3.5 py-1 font-semibold ${large ? "text-[17px]" : "text-[15px]"}`}
      style={{ background: d.fondo, color: d.tinta }}
    >
      <DibujoMomento m={m} className="w-5 h-5" />
      {propia ? d.propia : d.etiqueta}
    </p>
  );
}

// El mapa: los momentos en orden, con qué pasa en cada uno.
export function MapaMomentos({
  momentos,
  propia = false,
  large = false,
  titulo = "Así va a ser",
}: {
  momentos: { momento: Momento; texto: string }[];
  propia?: boolean;
  large?: boolean;
  titulo?: string;
}) {
  return (
    <section className="w-full rounded-[22px] bg-white border border-borde px-4 pt-4 pb-3 text-left">
      <h2 className={`m-0 mb-3 tracking-[0.12em] uppercase font-semibold text-tinta-tenue ${large ? "text-[15px]" : "text-[14px]"}`}>{titulo}</h2>
      <ol className="m-0 p-0 list-none grid gap-2.5">
        {momentos.map((x, i) => {
          const d = MOMENTO[x.momento];
          return (
            <li key={i} className="flex items-start gap-3">
              <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center" style={{ background: d.fondo, color: d.tinta }}>
                <DibujoMomento m={x.momento} className="w-6 h-6" />
              </span>
              <span className="min-w-0 pt-0.5">
                <span className={`block font-semibold ${large ? "text-[16px]" : "text-[14px]"}`} style={{ color: d.tinta }}>
                  {i + 1}. {propia ? d.propia : d.etiqueta}
                </span>
                <span className={`block leading-snug text-tinta ${large ? "text-[19px]" : "text-[16px]"}`}>{x.texto}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
