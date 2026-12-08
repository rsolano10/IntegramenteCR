import { useCallback, useState } from "react";

// Modo concentración: durante el juego se esconde casi todo (ruleta, ronda,
// marcador, botones extra y panel del terapeuta) para que se vea la cámara.
// Queda la orden, chica y abajo, y «Parar». Se recuerda en este dispositivo,
// aparte para casa y para el consultorio.
export function useConcentracion(modo: "casa" | "consultorio") {
  const clave = `movimiento-concentracion-${modo}`;
  const [activo, setActivo] = useState(() => {
    try {
      return localStorage.getItem(clave) === "1";
    } catch {
      return false;
    }
  });
  const alternar = useCallback(() => {
    setActivo((v) => {
      try {
        localStorage.setItem(clave, v ? "0" : "1");
      } catch {
        // Sin almacenamiento: vale para esta sesión.
      }
      return !v;
    });
  }, [clave]);
  return { concentracion: activo, alternarConcentracion: alternar };
}
