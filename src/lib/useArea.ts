import { createContext, useContext, useEffect, useState } from "react";
import { areaDePantalla, type Area } from "./areas";

// El área en la que está la persona (src/lib/areas.ts). La calcula AppLayout y
// la leen el encabezado, los botones de abajo y las pantallas de la cuenta.
export const AreaActual = createContext<Area>("cognitiva");
export const useArea = () => useContext(AreaActual);

// Se guarda para que, al recargar una pantalla de la cuenta, siga igual.
const CLAVE = "im-area";
function guardada(): Area {
  try {
    return sessionStorage.getItem(CLAVE) === "nutricion" ? "nutricion" : "cognitiva";
  } catch {
    return "cognitiva";
  }
}
export function useCalcularArea(pathname: string): Area {
  const [ultima, setUltima] = useState(guardada);
  const area = areaDePantalla(pathname, ultima);
  if (area !== ultima) setUltima(area);
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, area);
    } catch {
      // Sin almacenamiento: solo se pierde al recargar.
    }
  }, [area]);
  return area;
}
