import { useRef, type ReactNode } from "react";

// La semana, la misma en Mi semana y en Mi menú: arriba la caja de avance, los
// días en una sola fila (siempre todos a la vista) y debajo la tarjeta del día
// que se mira; al entrar, hoy. Fondo liso, sin dibujos: las familias pidieron
// menos cosas en la pantalla.

export interface DiaSemana {
  clave: string;
  // «Lunes».
  dia: string;
  numero: number | null;
  tiempo: "paso" | "hoy" | "falta";
  completo: boolean;
  // Lo que se lee del día: «2 de 3 hechas», «día libre».
  cuenta: string;
}

export function Semana({
  etiqueta,
  encabezado,
  dias,
  elegido,
  onElegir,
  tarjeta,
}: {
  etiqueta: string;
  encabezado: ReactNode;
  dias: DiaSemana[];
  /** El día que se está mirando (posición en `dias`). */
  elegido: number;
  onElegir: (i: number) => void;
  // La tarjeta del día elegido. `onHoy`: volver a hoy, si se mira otro día.
  tarjeta: (onHoy: (() => void) | undefined) => ReactNode;
}) {
  const hoy = dias.findIndex((d) => d.tiempo === "hoy");
  const botonHoy = useRef<HTMLButtonElement>(null);
  return (
    <section aria-label={etiqueta} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {encabezado}
      <ol aria-label="Los días" className="list-none m-0 p-0 grid gap-1.5 sm:gap-2.5 max-[374px]:-mx-2 max-[374px]:gap-1" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
        {dias.map((d, i) => (
          <li key={d.clave}>
            <BotonDia ref={i === hoy ? botonHoy : undefined} dia={d} elegido={i === elegido} onClick={() => onElegir(i)} />
          </li>
        ))}
      </ol>
      {tarjeta(
        hoy >= 0 && hoy !== elegido
          ? () => {
              onElegir(hoy);
              // El botón desaparece: el foco pasa al día de hoy.
              botonHoy.current?.focus({ preventScroll: true });
            }
          : undefined,
      )}
    </section>
  );
}

function BotonDia({ dia: d, elegido, onClick, ref }: { dia: DiaSemana; elegido: boolean; onClick: () => void; ref?: React.Ref<HTMLButtonElement> }) {
  const esHoy = d.tiempo === "hoy";
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={elegido}
      className={`relative w-full rounded-2xl border-[1.5px] border-solid px-0 py-2 text-center font-sans cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta ${
        elegido ? "bg-verde-profundo border-verde-profundo text-white" : `bg-white text-tinta hover:bg-campo ${esHoy ? "border-verde-profundo" : "border-borde"}`
      }`}
    >
      <span className="sr-only">{[`${d.dia}${d.numero ? ` ${d.numero}` : ""}`, esHoy ? "hoy" : null, d.cuenta].filter(Boolean).join(", ")}</span>
      <span aria-hidden="true" className={`block text-[14px] font-semibold leading-snug ${elegido ? "text-white" : "text-tinta-suave"}`}>
        {d.dia.slice(0, 3)}
      </span>
      <span aria-hidden="true" className="block font-serif text-[21px] leading-tight">
        {d.numero ?? "·"}
      </span>
      {/* Un punto: ese día está completo. */}
      <span aria-hidden="true" className={`mx-auto mt-1 block w-1.5 h-1.5 rounded-full ${!d.completo ? "bg-transparent" : elegido ? "bg-mostaza-vital" : "bg-semaforo-verde-texto"}`} />
    </button>
  );
}

// El marco de la tarjeta de un día.
export function TarjetaDelDia({ dia, numero, esHoy, cuenta, onHoy, children }: { dia: string; numero: number | null; esHoy: boolean; cuenta: string; onHoy?: () => void; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-solid border-borde-suave bg-white pt-3.5 pb-2 overflow-hidden" aria-live="polite">
      <div className="flex items-center justify-between gap-2 px-4 pb-1">
        <div className="min-w-0">
          <h2 className="m-0 flex flex-wrap items-center gap-x-2 font-serif font-normal text-[25px] leading-tight text-tinta">
            {dia} {numero}
            {esHoy && <span className="rounded-full bg-mostaza-vital px-2.5 py-0.5 font-sans text-[14px] font-bold">Hoy</span>}
          </h2>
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
