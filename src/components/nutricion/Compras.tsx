import { useEffect, useMemo, useState } from "react";
import { listaCompras } from "../../lib/nutricion";

// La lista de compras: lo del menú de la semana y lo de las ideas de Clara.

const h2 = "m-0 font-serif font-normal text-[25px] leading-tight text-tinta";
const enlace = "min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer";

export type ParaLista = { titulo: string; ingredientes: string[] };
export interface ListaLocal {
  recetas: ParaLista[];
  hechos: string[];
}
const VACIA: ListaLocal = { recetas: [], hechos: [] };

// La lista de compras vive en este teléfono (no es un dato de salud).
export function useListaLocal(pid: string | undefined) {
  const [l, setL] = useState<ListaLocal>(VACIA);
  useEffect(() => {
    if (!pid) return;
    try {
      setL((JSON.parse(localStorage.getItem(`lista-compras:${pid}`) ?? "null") as ListaLocal | null) ?? VACIA);
    } catch {
      setL(VACIA);
    }
  }, [pid]);
  const guardar = (n: ListaLocal) => {
    setL(n);
    if (pid) localStorage.setItem(`lista-compras:${pid}`, JSON.stringify(n));
  };
  return [l, guardar] as const;
}

export function Compras({ lista, onCambiar }: { lista: ListaLocal; onCambiar: (l: ListaLocal) => void }) {
  const items = useMemo(() => listaCompras(lista.recetas), [lista.recetas]);
  if (!items.length) return null;
  const marcar = (item: string) => onCambiar({ ...lista, hechos: lista.hechos.includes(item) ? lista.hechos.filter((x) => x !== item) : [...lista.hechos, item] });
  const faltan = items.filter((it) => !lista.hechos.includes(it.item)).length;
  return (
    <section aria-labelledby="compras" className="grid gap-4">
      <div>
        <h2 id="compras" className={h2}>Lista de compras</h2>
        <p className="m-0 mt-0.5 text-base text-tinta-suave">{faltan === 0 ? "Todo listo." : faltan === 1 ? "Falta 1 cosa." : `Faltan ${faltan} cosas.`} Queda guardada en este teléfono.</p>
      </div>
      <div className="rounded-[28px] border border-borde bg-white px-5 py-3">
        <ul className="m-0 grid list-none p-0">
          {items.map((it) => {
            const hecho = lista.hechos.includes(it.item);
            return (
              <li key={it.item} className="border-b border-borde-suave last:border-b-0">
                <label className="flex min-h-13 cursor-pointer items-center gap-3.5 py-2 text-[17px] text-tinta">
                  <input type="checkbox" checked={hecho} onChange={() => marcar(it.item)} className="h-6 w-6 shrink-0 accent-verde-profundo" />
                  <span className="min-w-0">
                    <span className={`block ${hecho ? "text-tinta-tenue line-through" : ""}`}>{it.item}</span>
                    <span className="block text-[15px] leading-snug text-tinta-tenue">{it.para.join(", ")}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
      <button type="button" onClick={() => onCambiar(VACIA)} className={`${enlace} justify-self-start`}>
        Vaciar la lista
      </button>
    </section>
  );
}
