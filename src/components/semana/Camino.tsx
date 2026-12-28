import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { filasDelCamino } from "../../lib/caminoSemana";
import { Visto } from "../actividad/TarjetaActividad";
import { CasaMeta, PaisajeSemana } from "./PaisajeSemana";

// La semana como un camino a casa, la misma en Mi semana y en Mi menú: los
// días en dos filas que no cambian de lugar, el tramo recorrido en color y,
// en el medio, la tarjeta del día que se mira (al entrar, hoy), que se acerca
// a la fila de su día y lo señala.

export interface ParadaCamino {
  clave: string;
  // «Lunes».
  dia: string;
  numero: number | null;
  tiempo: "paso" | "hoy" | "falta";
  completo: boolean;
  // Lo que se lee del día: «2 de 3 hechas», «día libre».
  cuenta: string;
}

const LATERAL = 14; // margen de las filas, en px
const centro = (columna: number, columnas: number, ancho: number) => LATERAL + ((columna + 0.5) * (ancho - LATERAL * 2)) / columnas;

export function Camino({
  etiqueta,
  encabezado,
  esquina,
  paradas,
  elegido,
  onElegir,
  completa,
  tarjeta,
}: {
  etiqueta: string;
  encabezado: ReactNode;
  // Lo que va arriba a la derecha, en el lugar del sol (en Mi menú, Brote).
  esquina?: ReactNode;
  paradas: ParadaCamino[];
  /** El día que se está mirando (posición en `paradas`). */
  elegido: number;
  onElegir: (i: number) => void;
  completa: boolean;
  // La tarjeta del día elegido. `onHoy`: volver a hoy, si se mira otro día.
  tarjeta: (onHoy: (() => void) | undefined) => ReactNode;
}) {
  const n = paradas.length;
  const hoy = paradas.findIndex((p) => p.tiempo === "hoy");
  const { arriba, columnas } = filasDelCamino(n);
  const columna = elegido < arriba ? elegido : elegido - arriba;
  const abajo = elegido >= arriba;
  const botonHoy = useRef<HTMLButtonElement>(null);
  // Toda la semana ya pasó: el camino está recorrido entero.
  const paso = n > 0 && paradas.every((p) => p.tiempo === "paso");

  const fila = (desde: number, hasta: number) =>
    paradas.slice(desde, hasta).map((p, k) => {
      const i = desde + k;
      return (
        <li key={p.clave} className="flex justify-center">
          <BotonDia ref={i === hoy ? botonHoy : undefined} parada={p} elegido={i === elegido} onClick={() => onElegir(i)} />
        </li>
      );
    });
  const rejilla: CSSProperties = { gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, paddingInline: LATERAL };

  return (
    <section
      aria-label={etiqueta}
      className="relative isolate flex flex-col overflow-hidden -mx-5 -mt-6 pt-3.5 pb-3 max-sm:[@media(max-height:700px)]:pt-2 max-sm:[@media(max-height:700px)]:pb-1 min-h-[clamp(500px,calc(100dvh-190px),640px)] sm:mx-0 sm:mt-0 sm:rounded-caja sm:min-h-[600px]"
    >
      <PaisajeSemana avance={hoy < 0 || n < 2 ? 0 : hoy / (n - 1)} sinSol={!!esquina} />
      {encabezado}
      {esquina}

      <div className="relative flex-1 flex flex-col">
        <Trazo n={n} arriba={arriba} columnas={columnas} hasta={completa || paso ? n : hoy} />
        <ol aria-label={arriba === n ? "Los días" : "Los primeros días"} className="relative list-none m-0 py-0 grid items-end h-[88px]" style={rejilla}>
          {fila(0, arriba)}
        </ol>

        <div className={`relative flex-1 flex flex-col py-4 max-sm:[@media(max-height:700px)]:py-3 ${abajo ? "justify-end" : "justify-start"}`}>
          <div className="relative">
            {/* La punta que señala el día. */}
            <span
              aria-hidden="true"
              className={`absolute w-[22px] h-[22px] -translate-x-1/2 rotate-45 rounded-[5px] bg-white ${abajo ? "-bottom-2" : "-top-2"}`}
              style={{ left: `calc(${LATERAL}px + (100% - ${LATERAL * 2}px) * ${(columna + 0.5) / columnas})` }}
            />
            {tarjeta(
              hoy >= 0 && hoy !== elegido
                ? () => {
                    onElegir(hoy);
                    // El botón desaparece: el foco pasa al día de hoy.
                    botonHoy.current?.focus({ preventScroll: true });
                  }
                : undefined,
            )}
          </div>
        </div>

        <ol aria-label="Los días que cierran la semana" className="relative list-none m-0 py-0 grid items-start h-20" style={rejilla}>
          {fila(arriba, n)}
          <li aria-hidden="true" className="flex justify-center">
            <CasaMeta encendida={completa || paso || hoy === n - 1} />
          </li>
        </ol>
      </div>
    </section>
  );
}

// El marco de la tarjeta de un día.
export function TarjetaCamino({ dia, numero, esHoy, cuenta, onHoy, children }: { dia: string; numero: number | null; esHoy: boolean; cuenta: string; onHoy?: () => void; children?: ReactNode }) {
  return (
    <div className="relative mx-6.5 sm:mx-14 rounded-3xl bg-white pt-3 pb-2 shadow-media overflow-hidden" aria-live="polite">
      <div className="flex items-center justify-between gap-2 px-4 pb-1">
        <div className="min-w-0">
          <h3 className="m-0 flex flex-wrap items-center gap-x-2 font-serif font-normal text-[25px] leading-tight text-tinta">
            {dia} {numero}
            {esHoy && <span className="rounded-full bg-mostaza-vital px-2.5 py-0.5 font-sans text-[14px] font-bold">Hoy</span>}
          </h3>
          <p className="m-0 text-base text-tinta-suave">{cuenta}</p>
        </div>
        {onHoy && (
          <button type="button" onClick={onHoy} className="shrink-0 min-h-11 px-3.5 rounded-full border-0 bg-verde-profundo font-sans text-[15px] font-semibold text-white cursor-pointer hover:bg-tinta">
            Volver a hoy
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function BotonDia({ parada: p, elegido, onClick, ref }: { parada: ParadaCamino; elegido: boolean; onClick: () => void; ref?: React.Ref<HTMLButtonElement> }) {
  const esHoy = p.tiempo === "hoy";
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={elegido}
      className="group relative grid justify-items-center gap-1 border-0 bg-transparent p-0 min-w-13 font-sans cursor-pointer rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta"
    >
      <span className="sr-only">
        {[`${p.dia}${p.numero ? ` ${p.numero}` : ""}`, esHoy ? "hoy" : null, p.cuenta].filter(Boolean).join(", ")}
      </span>
      <span
        aria-hidden="true"
        className={`relative grid place-items-center rounded-[50%_50%_50%_14%] font-serif leading-none ring-3 transition-transform motion-reduce:transition-none group-hover:scale-105 ${
          esHoy ? "w-13 h-13 text-[25px] bg-verde-profundo text-white" : `w-11 h-11 text-[21px] ${p.tiempo === "paso" ? "bg-seccion-fria text-verde-profundo" : "bg-pastilla-fondo text-tinta"}`
        } ${elegido && !esHoy ? "ring-tinta" : "ring-white"}`}
      >
        {p.numero ?? p.dia[0]}
        {p.completo && (
          <span className="absolute -right-1.5 -bottom-1 grid place-items-center w-5 h-5 rounded-full bg-semaforo-verde-texto text-white ring-2 ring-white [&>svg]:w-3 [&>svg]:h-3">
            <Visto />
          </span>
        )}
      </span>
      <span aria-hidden="true" className="rounded-lg bg-white/90 px-2 text-[15px] font-semibold leading-snug text-tinta">{p.dia.slice(0, 3)}</span>
    </button>
  );
}

// El camino, medido sobre la caja: baja por la derecha, cruza por el medio
// (detrás de la tarjeta) y llega a la fila de abajo por la izquierda.
function Trazo({ n, arriba, columnas, hasta }: { n: number; arriba: number; columnas: number; hasta: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [caja, setCaja] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setCaja({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  let base = "";
  let hecho = "";
  if (caja) {
    const { w, h } = caja;
    const x = (i: number) => centro(i, columnas, w);
    // El centro de las gotas de cada fila (88 y 80 px de alto).
    const y1 = 88 - 47;
    const y2 = h - 80 + 22;
    const m = (y1 + y2) / 2;
    const q = 24;
    const codo = `H${w - 12 - q}q${q} 0 ${q} ${q}V${m - q}q0 ${q} ${-q} ${q}H${12 + q}q${-q} 0 ${-q} ${q}V${y2 - q}q0 ${q} ${q} ${q}`;
    base = `M${x(0)} ${y1}${codo}H${x(n - arriba)}`;
    if (hasta >= arriba) hecho = `M${x(0)} ${y1}${codo}H${x(hasta - arriba)}`;
    else if (hasta > 0) hecho = `M${x(0)} ${y1}H${x(hasta)}`;
  }
  return (
    <svg ref={ref} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={base} stroke="#fff" strokeWidth="16" />
      <path d={base} stroke="#d9cfa9" strokeWidth="10" />
      <path d={hecho} stroke="var(--color-verde-profundo)" strokeWidth="10" />
    </svg>
  );
}
