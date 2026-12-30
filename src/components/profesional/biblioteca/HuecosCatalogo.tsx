import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";
import { cobertura, conProblemas, MINIMO, sinUsar, type UsoRecurso } from "../../../lib/huecosCatalogo";
import { moduloLabel, nivelCognitivoLabel, nivelCognitivoShort, type MediaResource, type NivelCognitivo, type ResourceModulo } from "../../../lib/mediaResources";

// «Qué falta»: dónde hay poco material aprobado, qué sale mal y qué no se usa.
const modulos = Object.keys(moduloLabel) as ResourceModulo[];
const niveles = Object.keys(nivelCognitivoLabel) as NivelCognitivo[];
const titulo = "m-0 font-serif text-[20px] font-normal text-tinta";

export function HuecosCatalogo({ recursos, onAbrir }: { recursos: MediaResource[]; onAbrir: (r: MediaResource) => void }) {
  const { data: uso, isLoading, isError } = useQuery({
    queryKey: ["uso-recursos"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("uso_recursos", { p_con_prueba: true });
      if (error) throw error;
      return (data ?? []) as UsoRecurso[];
    },
  });
  const tabla = cobertura(recursos, modulos, niveles).filter((f) => recursos.some((r) => r.modulo === f.modulo));
  const mal = conProblemas(recursos, uso ?? []);
  const nunca = sinUsar(recursos, uso ?? []);
  const boton = "min-h-11 w-full border-0 bg-transparent px-4 py-2 text-left font-sans text-[14.5px] text-tinta cursor-pointer hover:bg-campo";
  return (
    <div className="grid gap-7">
      <section className="grid gap-2">
        <h2 className={titulo}>Aprobados por etapa</h2>
        <div className="overflow-x-auto rounded-[20px] border border-borde">
          <table className="w-full border-collapse text-[14px] text-tinta">
            <thead>
              <tr className="bg-[#fbf9f1]">
                <th scope="col" className="px-4 py-2.5 text-left font-bold">
                  Módulo
                </th>
                {niveles.map((n) => (
                  <th key={n} scope="col" className="px-3 py-2.5 text-center font-bold">
                    {nivelCognitivoShort[n]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tabla.map((f) => (
                <tr key={f.modulo} className="border-t border-borde-suave">
                  <th scope="row" className="px-4 py-2 text-left font-normal">
                    {moduloLabel[f.modulo]}
                  </th>
                  {f.celdas.map((c) => (
                    <td key={c.nivel} className={`px-3 py-2 text-center tabular-nums ${c.n < MINIMO ? "bg-aviso font-bold text-aviso-texto" : ""}`}>
                      {c.n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 text-[13px] text-tinta-tenue">Destacado: menos de {MINIMO}.</p>
      </section>
      {isError ? (
        <p role="alert" className="m-0 text-[14px] text-alerta-texto">No se pudo cargar el uso. Probá de nuevo.</p>
      ) : isLoading ? (
        <p className="m-0 text-[14px] text-tinta-tenue">Cargando…</p>
      ) : (
        <>
          {mal.length > 0 && (
            <section className="grid gap-2">
              <h2 className={titulo}>No están saliendo bien</h2>
              <ul className="m-0 list-none divide-y divide-borde-suave overflow-hidden rounded-[20px] border border-borde p-0">
                {mal.map(({ recurso, uso: u }) => (
                  <li key={recurso.id}>
                    <button type="button" onClick={() => onAbrir(recurso)} className={boton}>
                      {recurso.titulo}
                      <span className="block text-[13px] text-tinta-suave">
                        Hecho {u.hechas} de {u.veces}
                        {u.dificiles ? ` · difícil ${u.dificiles}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <details className="rounded-[20px] border border-borde">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[15px] font-semibold text-tinta">Nunca usados ({nunca.length})</summary>
            <ul className="m-0 list-none divide-y divide-borde-suave border-t border-borde-suave p-0">
              {nunca.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => onAbrir(r)} className={boton}>
                    {r.codigo ? `${r.codigo} · ` : ""}
                    {r.titulo}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
