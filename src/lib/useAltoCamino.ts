import { useSyncExternalStore } from "react";
import type { Alto } from "./caminoSemana";

// Cuánto entra en la tarjeta del camino sin que los días de abajo queden
// fuera de la pantalla: en un teléfono bajo, solo lo que sigue.
const BAJO = "(max-width: 639px) and (max-height: 700px)";
const MEDIO = "(max-width: 639px) and (max-height: 860px)";
const leer = (): Alto => (matchMedia(BAJO).matches ? "bajo" : matchMedia(MEDIO).matches ? "medio" : "alto");
const alCambiar = (avisar: () => void) => {
  window.addEventListener("resize", avisar);
  return () => window.removeEventListener("resize", avisar);
};
export const useAltoCamino = () => useSyncExternalStore(alCambiar, leer);
