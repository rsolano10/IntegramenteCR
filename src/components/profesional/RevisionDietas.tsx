import { useState } from "react";
import { DIETAS } from "../../lib/nutricion";
import { useRecetasDietas, useRevisarDietas, type RecetaDietas } from "../../lib/useNutricion";

// Biblioteca → «Recetas por dieta» (evaluación de nutrición, punto 5): la
// nutricionista confirma o corrige para qué indicaciones sirve cada receta.
// Las marcas iniciales son una propuesta; mientras no estén revisadas, con
// dieta renal, de potasio o con restricción de líquidos la receta no se
// asigna (reglasRecursos.ts → dietaBloquea y actividades_sugeridas).

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric" }).replace(".", "");

export function RevisionDietas({ onAviso }: { onAviso: (m: string, error?: boolean) => void }) {
  const { data, isLoading } = useRecetasDietas();
  const [solo, setSolo] = useState(true);
  if (isLoading) return <p className="m-0 px-5 py-4 text-[15px] text-tinta-tenue">Cargando…</p>;
  const lista = (data ?? []).filter((r) => !solo || !r.apto_dietas_revisado);
  const pendientes = (data ?? []).filter((r) => !r.apto_dietas_revisado).length;
  return (
    <div className="grid gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[14.5px] text-tinta-suave">
          {pendientes ? `${pendientes} ${pendientes === 1 ? "receta espera" : "recetas esperan"} tu revisión.` : "Todas las recetas están revisadas."} Marcá las indicaciones para las que la receta sirve tal como está.
        </p>
        <label className="flex items-center gap-2 text-[14px] text-tinta">
          <input type="checkbox" checked={solo} onChange={(e) => setSolo(e.target.checked)} className="h-4 w-4 accent-[#3f6a70]" />
          Solo las que faltan
        </label>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {lista.map((r) => (
          <Fila key={r.id} r={r} onAviso={onAviso} />
        ))}
      </ul>
    </div>
  );
}

function Fila({ r, onAviso }: { r: RecetaDietas; onAviso: (m: string, error?: boolean) => void }) {
  const revisar = useRevisarDietas();
  const [marcadas, setMarcadas] = useState<string[]>(r.apto_dietas ?? []);
  const cambiar = (id: string) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  return (
    <li className="grid gap-2 rounded-2xl border border-borde px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[15px] font-semibold text-tinta">
          <span className="text-tinta-tenue">{r.codigo}</span> {r.titulo}
        </p>
        <span className={`text-[12.5px] font-semibold ${r.apto_dietas_revisado ? "text-verde-profundo" : "text-aviso-texto"}`}>
          {r.apto_dietas_revisado ? `Revisada${r.apto_dietas_revisado_en ? ` el ${fecha(r.apto_dietas_revisado_en)}` : ""}` : "Propuesta sin revisar"}
        </span>
      </div>
      <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0">
        <legend className="sr-only">Indicaciones para las que sirve {r.titulo}</legend>
        {DIETAS.map((d) => {
          const on = marcadas.includes(d.id);
          return (
            <label key={d.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border-[1.5px] px-3 py-1 text-[13.5px] ${on ? "border-verde-profundo bg-verde-tenue text-tinta" : "border-borde bg-white text-tinta-suave"}`}>
              <input type="checkbox" checked={on} onChange={() => cambiar(d.id)} className="h-4 w-4 accent-[#3f6a70]" />
              {d.label}
            </label>
          );
        })}
      </fieldset>
      <button
        type="button"
        disabled={revisar.isPending}
        onClick={() => revisar.mutate({ id: r.id, dietas: marcadas }, { onSuccess: () => onAviso(`«${r.titulo}» revisada.`), onError: (e) => onAviso((e as Error).message, true) })}
        className="justify-self-start inline-flex min-h-9 items-center rounded-full border-[1.5px] border-verde-profundo bg-white px-3.5 font-sans text-[13px] font-semibold text-verde-profundo hover:bg-verde-tenue cursor-pointer disabled:opacity-50"
      >
        {r.apto_dietas_revisado ? "Guardar cambios" : "Confirmar revisión"}
      </button>
    </li>
  );
}
