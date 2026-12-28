import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { filasDelCamino, resumirDia, tituloDelCamino, type Alto, type Parada } from "../../lib/caminoSemana";
import { agruparRepetidas } from "../../lib/agruparRepetidas";
import { contarHechas, estaHecha } from "../../lib/estadoActividad";
import { cuentaDelDia, textoRegistradas } from "../../lib/hoyDelDia";
import { actividadesHechas } from "../../lib/planWeek";
import { TarjetaActividad, Visto } from "../actividad/TarjetaActividad";
import { GrupoRepetida } from "../actividad/GrupoRepetida";
import { CasaMeta, PaisajeSemana } from "./PaisajeSemana";

// Mi semana como un camino a casa: los días en dos filas que no cambian de
// lugar, el tramo recorrido en verde y, en el medio, el día que se mira (al
// entrar, hoy). La tarjeta se acerca a la fila de su día y lo señala.

const LATERAL = 14; // margen de las filas, en px
const centro = (columna: number, columnas: number, ancho: number) => LATERAL + ((columna + 0.5) * (ancho - LATERAL * 2)) / columnas;

// Cuánto entra en la tarjeta sin que los días de abajo queden fuera de la
// pantalla: en un teléfono bajo, solo lo que sigue.
const BAJO = "(max-width: 639px) and (max-height: 700px)";
const MEDIO = "(max-width: 639px) and (max-height: 860px)";
const leerAlto = (): Alto => (matchMedia(BAJO).matches ? "bajo" : matchMedia(MEDIO).matches ? "medio" : "alto");
const alCambiarAlto = (avisar: () => void) => {
  window.addEventListener("resize", avisar);
  return () => window.removeEventListener("resize", avisar);
};

export function CaminoSemana({
  paradas,
  elegido,
  onElegir,
  rutaActividad,
  resumen,
  deVos,
}: {
  paradas: Parada[];
  /** El día que se está mirando (posición en `paradas`). */
  elegido: number;
  onElegir: (i: number) => void;
  rutaActividad: (id: string) => string;
  resumen: string | null;
  deVos: boolean;
}) {
  const n = paradas.length;
  const hoy = paradas.findIndex((p) => p.tiempo === "hoy");
  const { arriba, columnas } = filasDelCamino(n);
  const todas = paradas.flatMap((p) => p.tasks);
  const hechas = contarHechas(todas);
  const completa = todas.length > 0 && hechas === todas.length;
  const enFila = (i: number) => (i < arriba ? { columna: i, abajo: false } : { columna: i - arriba, abajo: true });
  const { columna, abajo } = enFila(elegido);
  const botonHoy = useRef<HTMLButtonElement>(null);

  const fila = (desde: number, hasta: number) =>
    paradas.slice(desde, hasta).map((p, k) => {
      const i = desde + k;
      return (
        <li key={p.dia} className="flex justify-center">
          <BotonDia ref={i === hoy ? botonHoy : undefined} parada={p} elegido={i === elegido} onClick={() => onElegir(i)} />
        </li>
      );
    });
  const rejilla: CSSProperties = { gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, paddingInline: LATERAL };

  return (
    <section
      aria-label="Esta semana"
      className="relative isolate flex flex-col overflow-hidden -mx-5 -mt-6 pt-3.5 pb-3 max-sm:[@media(max-height:700px)]:pt-2 max-sm:[@media(max-height:700px)]:pb-1 min-h-[clamp(500px,calc(100dvh-190px),640px)] sm:mx-0 sm:mt-0 sm:rounded-caja sm:min-h-[600px]"
    >
      <PaisajeSemana avance={hoy < 0 || n < 2 ? 0 : hoy / (n - 1)} />

      <div className="relative px-4.5 mb-1.5 max-sm:[@media(max-height:700px)]:mb-0">
        <h2 className={`m-0 font-serif font-normal text-[25px] leading-tight text-tinta ${n > 1 && hoy === n - 1 ? "" : "pr-16"}`}>{tituloDelCamino(paradas, deVos)}</h2>
        <p className="m-0 flex flex-wrap items-center gap-x-4 text-base text-tinta">
          <span>
            <span aria-hidden="true">
              {hechas} de {todas.length} hechas
            </span>
            <span className="sr-only">{actividadesHechas(hechas, todas.length)}</span>
          </span>
          {resumen && (
            <Link to={resumen} className="inline-flex items-center min-h-11 -my-1.5 font-semibold text-tinta underline underline-offset-4 decoration-tinta/50 hover:decoration-tinta">
              Ver el resumen
            </Link>
          )}
        </p>
      </div>

      <div className="relative flex-1 flex flex-col">
        <Trazo n={n} arriba={arriba} columnas={columnas} hasta={completa ? n : hoy} />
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
            <TarjetaDia
              key={paradas[elegido]!.dia}
              parada={paradas[elegido]!}
              rutaActividad={rutaActividad}
              deVos={deVos}
              onHoy={
                hoy >= 0 && hoy !== elegido
                  ? () => {
                      onElegir(hoy);
                      // El botón desaparece: el foco pasa al día de hoy.
                      botonHoy.current?.focus({ preventScroll: true });
                    }
                  : undefined
              }
            />
          </div>
        </div>

        <ol aria-label="Los días que cierran la semana" className="relative list-none m-0 py-0 grid items-start h-20" style={rejilla}>
          {fila(arriba, n)}
          <li aria-hidden="true" className="flex justify-center">
            <CasaMeta encendida={completa || hoy === n - 1} />
          </li>
        </ol>
      </div>
    </section>
  );
}

function BotonDia({ parada: p, elegido, onClick, ref }: { parada: Parada; elegido: boolean; onClick: () => void; ref?: React.Ref<HTMLButtonElement> }) {
  const esHoy = p.tiempo === "hoy";
  const completo = p.tasks.length > 0 && p.tasks.every(estaHecha);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={elegido}
      className="group relative grid justify-items-center gap-1 border-0 bg-transparent p-0 min-w-13 font-sans cursor-pointer rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tinta"
    >
      <span className="sr-only">
        {[`${p.dia}${p.numero ? ` ${p.numero}` : ""}`, esHoy ? "hoy" : null, p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "día libre"].filter(Boolean).join(", ")}
      </span>
      <span
        aria-hidden="true"
        className={`relative grid place-items-center rounded-[50%_50%_50%_14%] font-serif leading-none ring-3 transition-transform motion-reduce:transition-none group-hover:scale-105 ${
          esHoy ? "w-13 h-13 text-[25px] bg-verde-profundo text-white" : `w-11 h-11 text-[21px] ${p.tiempo === "paso" ? "bg-seccion-fria text-verde-profundo" : "bg-pastilla-fondo text-tinta"}`
        } ${elegido && !esHoy ? "ring-tinta" : "ring-white"}`}
      >
        {p.numero ?? p.dia[0]}
        {completo && (
          <span className="absolute -right-1.5 -bottom-1 grid place-items-center w-5 h-5 rounded-full bg-semaforo-verde-texto text-white ring-2 ring-white [&>svg]:w-3 [&>svg]:h-3">
            <Visto />
          </span>
        )}
      </span>
      <span aria-hidden="true" className="rounded-lg bg-white/90 px-2 text-[15px] font-semibold leading-snug text-tinta">{p.dia.slice(0, 3)}</span>
    </button>
  );
}

function TarjetaDia({ parada: p, rutaActividad, deVos, onHoy }: { parada: Parada; rutaActividad: (id: string) => string; deVos: boolean; onHoy?: () => void }) {
  const [entera, setEntera] = useState(false);
  const alto = useSyncExternalStore(alCambiarAlto, leerAlto);
  const r = resumirDia(p.tasks, alto);
  const grupos = entera ? agruparRepetidas(p.tasks) : r.grupos;
  return (
    <div className="relative mx-6.5 sm:mx-14 rounded-3xl bg-white pt-3 pb-2 shadow-media overflow-hidden" aria-live="polite">
      <div className="flex items-center justify-between gap-2 px-4 pb-1">
        <div className="min-w-0">
          <h3 className="m-0 flex flex-wrap items-center gap-x-2 font-serif font-normal text-[25px] leading-tight text-tinta">
            {p.dia} {p.numero}
            {p.tiempo === "hoy" && <span className="rounded-full bg-mostaza-vital px-2.5 py-0.5 font-sans text-[14px] font-bold">Hoy</span>}
          </h3>
          <p className="m-0 text-base text-tinta-suave">{p.tasks.length ? cuentaDelDia(p.tasks, p.tiempo === "paso") : "Día libre, sin actividades"}</p>
        </div>
        {onHoy && (
          <button type="button" onClick={onHoy} className="shrink-0 min-h-11 px-3.5 rounded-full border-0 bg-verde-profundo font-sans text-[15px] font-semibold text-white cursor-pointer hover:bg-tinta">
            Volver a hoy
          </button>
        )}
      </div>
      {!entera && r.juntas.length > 0 && (
        <p className="m-0 flex items-center gap-3 min-h-13 px-4 text-base font-medium text-tinta-suave">
          <span aria-hidden="true" className="shrink-0 mx-[9px] w-7 h-7 rounded-full flex items-center justify-center bg-seccion-fria text-semaforo-verde-texto">
            <Visto />
          </span>
          {textoRegistradas(r.juntas, deVos)}
        </p>
      )}
      {grupos.map((g) =>
        g.length > 1 ? (
          <div key={g[0]!.id} className="px-3 py-1.5">
            <GrupoRepetida tasks={g} ruta={rutaActividad} />
          </div>
        ) : (
          <TarjetaActividad key={g[0]!.id} task={g[0]!} suelta={false} to={rutaActividad(g[0]!.id)} />
        ),
      )}
      {r.recortado && (
        <button
          type="button"
          aria-expanded={entera}
          onClick={() => setEntera((v) => !v)}
          className="w-full min-h-12 border-0 border-t border-solid border-borde-suave bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer hover:bg-campo"
        >
          {entera ? "Ver menos" : `Ver las ${p.tasks.length} actividades`}
        </button>
      )}
    </div>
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
      <path d={hecho} stroke="#3f6a70" strokeWidth="10" />
    </svg>
  );
}
