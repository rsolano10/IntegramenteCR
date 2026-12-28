import { useId } from "react";
import { PORCIONES, metaVasos } from "../../lib/nutricion";
import { useSumarVasos } from "../../lib/useNutricion";
import { usePerfilRecursos } from "../../lib/usePerfilRecursos";
import { PlatoPorcion } from "./Plato";

// Las dos formas de anotar en Nutrición, iguales en Mi menú y en «Evaluar el
// día»: los cinco platos (cuánto se comió) y los vasos de agua.

export function ElegirPorcion({ valor, onElegir }: { valor: number | null; onElegir: (p: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1">
      {PORCIONES.map((p) => {
        const si = valor === p.valor;
        return (
          <button key={p.valor} type="button" aria-label={p.label} aria-pressed={si} onClick={() => onElegir(p.valor)} className={`grid grid-cols-[minmax(0,1fr)] content-start justify-items-center gap-2 rounded-fila border-2 px-0.5 pb-2.5 pt-3 font-sans text-base leading-tight text-tinta cursor-pointer ${si ? "border-verde-profundo bg-seccion-fria font-bold" : "border-transparent bg-transparent font-semibold hover:bg-fila-fria"}`}>
            <PlatoPorcion valor={p.valor} tam={50} />
            <span className="max-[374px]:hidden">{p.label}</span>
            <span aria-hidden="true" className="min-[375px]:hidden">{p.corto}</span>
          </button>
        );
      })}
    </div>
  );
}

// El agua de un día: un toque por vaso, o el botón que suma uno.
export function AguaDelDia({ patientId, fecha, vasos, vos, large = false }: { patientId: string; fecha: string; vasos: number; vos: boolean; large?: boolean }) {
  const { data: perfil } = usePerfilRecursos(patientId);
  const sumar = useSumarVasos();
  const id = useId();
  const meta = metaVasos(perfil?.nutricion);
  const poner = (n: number) => n !== vasos && sumar.mutate({ patientId, fecha, delta: n - vasos });
  const cuantos = Math.min(30, Math.max(8, vasos + (vasos >= 8 ? 1 : 0)));
  return (
    <section aria-labelledby={id} className={`grid gap-3 rounded-[22px] border border-borde bg-white ${large ? "p-4.5" : "p-4"}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 id={id} className={`m-0 font-sans font-semibold text-verde-profundo ${large ? "text-lectura" : "text-base"}`}>Agua</h3>
          <p className={`m-0 mt-0.5 font-semibold leading-snug text-tinta ${large ? "text-tarjeta" : "text-lectura"}`}>¿Cuántos vasos {vos ? "tomaste" : "tomó"}?</p>
        </div>
        <p aria-live="polite" className="m-0 shrink-0 font-serif text-portada leading-none text-tinta">
          {vasos}
          <span className="font-sans text-base text-tinta-suave"> {vasos === 1 ? "vaso" : "vasos"}</span>
        </p>
      </div>
      <div className="grid grid-cols-8 gap-0.5 sm:max-w-[480px]">
        {Array.from({ length: cuantos }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-label={`${n} ${n === 1 ? "vaso" : "vasos"}`} aria-pressed={n === vasos} disabled={sumar.isPending} onClick={() => poner(n === vasos ? n - 1 : n)} className="flex min-h-[52px] items-center justify-center rounded-campo border-0 bg-transparent p-0 cursor-pointer hover:bg-fila-fria">
            <svg width="30" height="40" viewBox="0 0 32 42" aria-hidden="true">
              <path d="M4 3h24l-3 36H7L4 3Z" fill="#fff" stroke={n <= vasos ? "#3f6a70" : "#948d76"} strokeWidth="2" strokeLinejoin="round" />
              {n <= vasos && <path d="M5.7 11h20.6L24 37.2H8L5.7 11Z" fill="#6a969c" />}
            </svg>
          </button>
        ))}
      </div>
      <button type="button" disabled={sumar.isPending || vasos >= 30} onClick={() => poner(vasos + 1)} className={`flex items-center justify-center gap-2 rounded-full border-[1.5px] border-verde-profundo bg-white px-6 font-sans font-semibold text-verde-profundo cursor-pointer hover:bg-fila-fria ${large ? "min-h-15 text-tarjeta" : "min-h-12 text-lectura"}`}>
        <span aria-hidden="true" className="text-seccion leading-none">+</span> Sumar un vaso
      </button>
      <p className="m-0 text-base leading-snug text-tinta-suave">{meta ? "Cuentan el agua, el fresco natural, la sopa y el café." : "Hay una cantidad de líquidos indicada: seguí lo que dijo su médico."}</p>
      {sumar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </section>
  );
}
