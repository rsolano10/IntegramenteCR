import { useEffect, useRef, useState } from "react";
import { useVolver } from "../../lib/useVolver";
import { etiquetaAtras, nuevoIdVolver, useVolverEncabezado } from "../../lib/volverEncabezado";
import { Atras } from "./Atras";

// «‹ Atrás» de las pantallas secundarias (todo lo que no es Hoy, Mi semana
// o Ayuda): regresa a la pantalla anterior, como el botón atrás del
// teléfono; si se entró directo (un enlace), va a `respaldo`.
// En el celular, dentro de la app de la familia, se muestra en el
// encabezado (ver volverEncabezado) y acá queda solo para escritorio.
export function BotonVolver({ respaldo, texto = "Volver", className = "" }: { respaldo: string; texto?: string; className?: string }) {
  const volver = useVolver(respaldo);
  const accion = useRef(volver);
  accion.current = volver;
  const [id] = useState(nuevoIdVolver);
  const poner = useVolverEncabezado((s) => s.poner);
  const quitar = useVolverEncabezado((s) => s.quitar);
  const conEncabezado = useVolverEncabezado((s) => s.encabezados > 0);
  useEffect(() => {
    poner({ id, texto, accion: () => accion.current() });
    return () => quitar(id);
  }, [id, texto, poner, quitar]);
  return (
    <button
      type="button"
      onClick={volver}
      aria-label={etiquetaAtras(texto)}
      className={`${conEncabezado ? "hidden lg:inline-flex" : "inline-flex"} items-center gap-1 min-h-11 -ml-1 px-1 border-none bg-transparent font-sans text-base font-semibold text-verde-profundo cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo rounded-lg ${className}`}
    >
      <Atras />
    </button>
  );
}
