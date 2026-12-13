import { create } from "zustand";

// El «‹ Volver» de las pantallas secundarias, en el encabezado del celular
// (como en una app de iPhone): BotonVolver lo registra al montarse y el
// encabezado de la familia lo dibuja en lugar del logo. En escritorio, y
// donde no hay encabezado de la familia, el botón sigue en la página.
interface VolverEncabezado {
  // Lo que pidió la pantalla actual (la última en montarse gana).
  volver: { id: number; texto: string; accion: () => void } | null;
  // Cuántos encabezados de la familia hay montados (0 o 1).
  encabezados: number;
  poner: (v: { id: number; texto: string; accion: () => void }) => void;
  quitar: (id: number) => void;
  montarEncabezado: () => () => void;
}

export const useVolverEncabezado = create<VolverEncabezado>()((set) => ({
  volver: null,
  encabezados: 0,
  poner: (v) => set({ volver: v }),
  quitar: (id) => set((s) => (s.volver?.id === id ? { volver: null } : s)),
  montarEncabezado: () => {
    set((s) => ({ encabezados: s.encabezados + 1 }));
    return () => set((s) => ({ encabezados: s.encabezados - 1 }));
  },
}));

let siguiente = 1;
export const nuevoIdVolver = () => siguiente++;

// El botón dice siempre «Atrás»; a dónde lleva va en la etiqueta accesible:
// «Volver a Hoy» → «Atrás, a Hoy»; «Volver» → «Atrás».
export function etiquetaAtras(texto: string) {
  const t = texto.replace(/^volver( a)?\s*/i, "").trim();
  return t ? `Atrás, a ${t}` : "Atrás";
}
