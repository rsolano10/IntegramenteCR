import type { ReactNode } from "react";
import { Visto } from "../actividad/TarjetaActividad";

// La línea vertical del día, la misma en Hoy, en Mi semana y en el menú de
// Nutrición: con visto lo ya registrado, la próxima destacada y lo que sigue.
// Verde hasta donde va el día, arena lo que falta.
export interface Parada {
  clave: string;
  tipo: "hecha" | "ahora" | "sigue";
  cuerpo: ReactNode;
  // Dónde va el centro del punto, si la fila no tiene la altura de siempre.
  centro?: number;
}

export function Linea({ paradas, label, large = false, sigueAbajo = false }: { paradas: Parada[]; label: string; large?: boolean; /** La línea continúa después de la última parada (el cierre del día). */ sigueAbajo?: boolean }) {
  return (
    <ol aria-label={label} className="list-none m-0 p-0">
      {paradas.map((x, i) => {
        const alto = x.centro ?? (x.tipo === "hecha" ? (large ? 26 : 22) : x.tipo === "ahora" ? (large ? 58 : 50) : large ? 42 : 38); // centro del punto
        return (
          <li key={x.clave} className={`relative ${large ? "pl-10" : "pl-9"} ${i === paradas.length - 1 && !sigueAbajo ? "" : x.tipo === "ahora" ? "pb-4" : "pb-2"} ${x.tipo === "ahora" && i > 0 ? "pt-2" : ""}`}>
            {i > 0 && <span aria-hidden="true" className={`absolute left-[12.5px] top-0 w-[3px] ${x.tipo === "sigue" ? "bg-borde-campo" : "bg-verde-serenidad"}`} style={{ height: alto }} />}
            {(sigueAbajo || i < paradas.length - 1) && <span aria-hidden="true" className={`absolute left-[12.5px] bottom-0 w-[3px] ${x.tipo === "hecha" ? "bg-verde-serenidad" : "bg-borde-campo"}`} style={{ top: alto }} />}
            <Punto tipo={x.tipo} centro={alto} />
            {x.cuerpo}
          </li>
        );
      })}
    </ol>
  );
}

function Punto({ tipo, centro }: { tipo: Parada["tipo"]; centro: number }) {
  const lado = tipo === "sigue" ? 16 : 28;
  return (
    <span
      aria-hidden="true"
      className={`absolute z-[1] flex items-center justify-center rounded-full ${
        tipo === "hecha" ? "bg-verde-profundo text-white" : tipo === "ahora" ? "bg-mostaza-vital border-[3px] border-verde-profundo" : "bg-fondo-papel border-[3px] border-[#b9b291]"
      }`}
      style={{ width: lado, height: lado, left: 14 - lado / 2, top: centro - lado / 2 }}
    >
      {tipo === "hecha" && <Visto />}
    </span>
  );
}
