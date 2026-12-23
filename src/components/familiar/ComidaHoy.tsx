import { Link } from "react-router-dom";
import { COMIDAS, PORCIONES, metaVasos, tocaMedir, type Comida } from "../../lib/nutricion";
import { hoyLocal, useNutricionPersona, useRegistrarIngesta, useSumarVasos } from "../../lib/useNutricion";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// Comida y agua de hoy (evaluación de nutrición, 2026-12-23): un toque por
// vaso y un toque para decir cuánto comió en la comida que toca según la
// hora. Lo demás (medidas, ideas de cocina, menú) en /app/comida.

export const RUTA_COMIDA = "/app/comida";

export function comidaDeLaHora(d = new Date()): Comida {
  const h = d.getHours();
  return h < 11 ? "desayuno" : h < 16 ? "almuerzo" : "cena";
}

export function Vasos({ patientId, large = false }: { patientId: string; large?: boolean }) {
  const hoy = hoyLocal();
  const { data } = useNutricionPersona(patientId);
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const vasos = data?.agua.find((a) => a.fecha === hoy)?.vasos ?? 0;
  const meta = metaVasos(perfil?.nutricion);
  const tam = large ? "h-14 w-14 text-[26px]" : "h-12 w-12 text-[22px]";
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Quitar un vaso"
          disabled={vasos === 0 || sumar.isPending}
          onClick={() => sumar.mutate({ patientId, fecha: hoy, delta: -1 })}
          className={`${tam} shrink-0 rounded-full border-[1.5px] border-borde bg-white font-sans font-semibold text-tinta cursor-pointer disabled:opacity-40`}
        >
          −
        </button>
        <p className={`m-0 flex-1 text-center font-semibold text-tinta ${large ? "text-[22px]" : "text-[18px]"}`} aria-live="polite">
          {vasos} {vasos === 1 ? "vaso" : "vasos"}
          {meta ? <span className="font-normal text-tinta-tenue"> de {meta}</span> : null}
        </p>
        <button
          type="button"
          aria-label="Sumar un vaso"
          disabled={sumar.isPending}
          onClick={() => sumar.mutate({ patientId, fecha: hoy, delta: 1 })}
          className={`${tam} shrink-0 rounded-full border-0 bg-verde-profundo font-sans font-semibold text-white cursor-pointer disabled:opacity-60`}
        >
          +
        </button>
      </div>
      {meta ? (
        <div className="flex justify-center gap-1" aria-hidden="true">
          {Array.from({ length: meta }, (_, i) => (
            <span key={i} className={`h-2.5 w-5 rounded-full ${i < vasos ? "bg-verde-serenidad" : "bg-campo border border-borde"}`} />
          ))}
        </div>
      ) : (
        <p className="m-0 text-center text-[14px] text-tinta-suave">Tiene una cantidad de líquidos indicada: seguí lo que dijo su médico.</p>
      )}
    </div>
  );
}

export function CuantoComio({ patientId, comida, fecha, large = false, vos = false }: { patientId: string; comida: Comida; fecha?: string; large?: boolean; vos?: boolean }) {
  const dia = fecha ?? hoyLocal();
  const { data } = useNutricionPersona(patientId);
  const registrar = useRegistrarIngesta();
  const actual = data?.ingesta.find((i) => i.fecha === dia && i.comida === comida)?.porcion;
  const label = COMIDAS.find((c) => c.id === comida)!.label.toLowerCase();
  return (
    <fieldset className="m-0 grid gap-2 border-0 p-0">
      <legend className={`mb-2 font-semibold text-tinta ${large ? "text-[18px]" : "text-[16px]"}`}>¿Cuánto {vos ? "comiste" : "comió"} en el {label}?</legend>
      <div className="flex flex-wrap gap-1.5">
        {PORCIONES.map((p) => {
          const sel = actual === p.valor;
          return (
            <button
              key={p.valor}
              type="button"
              aria-pressed={sel}
              onClick={() => registrar.mutate({ patientId, fecha: dia, comida, porcion: sel ? null : p.valor })}
              className={`min-h-11 rounded-full border-[1.5px] px-3.5 font-sans font-semibold cursor-pointer ${large ? "text-[17px]" : "text-[15px]"} ${sel ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-tinta"}`}
            >
              <PlatoIcono valor={p.valor} claro={sel} />
              <span className="ml-1.5">{p.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

// Un plato con la parte que comió, para leerlo de un vistazo.
function PlatoIcono({ valor, claro }: { valor: number; claro: boolean }) {
  const r = 7;
  const a = (valor / 100) * 2 * Math.PI;
  const x = 9 + r * Math.sin(a);
  const y = 9 - r * Math.cos(a);
  const color = claro ? "#fff" : "#3f6a70";
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="inline-block -mt-0.5 align-middle">
      <circle cx="9" cy="9" r={r} fill="none" stroke={color} strokeWidth="1.5" />
      {valor === 100 ? <circle cx="9" cy="9" r={r} fill={color} /> : valor > 0 ? <path d={`M9 9 L9 ${9 - r} A${r} ${r} 0 ${valor > 50 ? 1 : 0} 1 ${x} ${y} Z`} fill={color} /> : null}
    </svg>
  );
}

// La caja de Hoy.
export function CajaComidaHoy({ patientId, quien, large = false, ruta = RUTA_COMIDA }: { patientId: string; quien: string | null; large?: boolean; ruta?: string }) {
  const { data } = useNutricionPersona(patientId);
  const medir = data ? tocaMedir(data.medidas, hoyLocal()) : false;
  return (
    <section aria-labelledby="comida-hoy" className="grid gap-4 rounded-3xl border border-borde bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="comida-hoy" className={`m-0 font-serif font-normal text-tinta ${large ? "text-[26px]" : "text-[22px]"}`}>
          Comida y agua{quien ? ` de ${quien}` : ""}
        </h2>
        <Link to={ruta} className="min-h-11 inline-flex items-center text-[15px] font-semibold text-verde-profundo underline underline-offset-4 decoration-verde-serenidad/50">
          Ver más<span aria-hidden="true">&nbsp;›</span>
        </Link>
      </div>
      <Vasos patientId={patientId} large={large} />
      <CuantoComio patientId={patientId} comida={comidaDeLaHora()} large={large} vos={large} />
      {medir && (
        <Link to={`${ruta}#medidas`} className="rounded-2xl bg-aviso px-4 py-3 text-[15px] font-semibold text-aviso-texto no-underline">
          Toca anotar el peso y la pantorrilla de este mes<span aria-hidden="true"> ›</span>
        </Link>
      )}
    </section>
  );
}
