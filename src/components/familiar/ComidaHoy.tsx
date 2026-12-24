import { COMIDAS, PORCIONES, metaVasos, type Comida } from "../../lib/nutricion";
import { hoyLocal, useNutricionPersona, useRegistrarIngesta, useSumarVasos } from "../../lib/useNutricion";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";

// Comida y agua (evaluación de nutrición, 2026-12-23): un toque por vaso y
// un toque para decir cuánto comió. Se usan en la pantalla «Comida y agua»,
// que se abre desde el recordatorio del teléfono o desde Herramientas.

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
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: meta }, (_, i) => (
            <svg key={i} width={large ? 26 : 22} height={large ? 32 : 28} viewBox="0 0 22 28">
              <path d="M2.5 2.5h17L17.6 25.5H4.4L2.5 2.5Z" fill={i < vasos ? "#6a969c" : "#fcfbf5"} stroke={i < vasos ? "#3f6a70" : "#948d76"} strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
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
  const ayer = hoyLocal(new Date(Date.now() - 86_400_000));
  const { data } = useNutricionPersona(patientId);
  const registrar = useRegistrarIngesta();
  const actual = data?.ingesta.find((i) => i.fecha === dia && i.comida === comida)?.porcion;
  const label = COMIDAS.find((c) => c.id === comida)!.label.toLowerCase();
  return (
    <fieldset className="m-0 grid gap-2 border-0 p-0">
      <legend className={`mb-2 font-semibold text-tinta ${large ? "text-[18px]" : "text-[16px]"}`}>¿Cuánto {vos ? "comiste" : "comió"} en {comida === "cena" ? "la" : "el"} {label}{fecha && fecha !== hoyLocal() && comida === "cena" && fecha === ayer ? " de anoche" : ""}?</legend>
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
  const color = claro ? "#fff" : "var(--color-verde-profundo)";
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="inline-block -mt-0.5 align-middle">
      <circle cx="9" cy="9" r={r} fill="none" stroke={color} strokeWidth="1.5" />
      {valor === 100 ? <circle cx="9" cy="9" r={r} fill={color} /> : valor > 0 ? <path d={`M9 9 L9 ${9 - r} A${r} ${r} 0 ${valor > 50 ? 1 : 0} 1 ${x} ${y} Z`} fill={color} /> : null}
    </svg>
  );
}
