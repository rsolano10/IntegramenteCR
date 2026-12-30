import { useNavigate } from "react-router-dom";
import { useAtender } from "../../lib/panelEstado";

// Mientras se atiende la cola: dónde vas y el botón para seguir.
export function BarraAtender() {
  const { cola, i, siguiente, salir } = useAtender();
  const navigate = useNavigate();
  const actual = cola[i];
  if (!actual) return null;
  const otra = cola[i + 1];
  const boton = "min-h-11 shrink-0 rounded-full px-4 font-sans text-[14.5px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <section aria-label="Atendiendo la cola" className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 bg-tinta px-4 py-2 text-white sm:px-8">
      <p className="m-0 min-w-0 flex-1 truncate text-[14.5px]">
        <span className="tabular-nums">
          {i + 1} de {cola.length}
        </span>{" "}
        · <strong>{actual.nombre}</strong> · {actual.que}
      </p>
      <span className="flex gap-2">
        <button type="button" onClick={salir} className={`${boton} border-0 bg-transparent text-white underline underline-offset-4`}>
          Salir
        </button>
        <button
          type="button"
          onClick={() => {
            siguiente();
            navigate(otra ? otra.url : "/app/profesional/panel");
          }}
          className={`${boton} border-0 bg-white text-tinta`}
        >
          {otra ? "Siguiente" : "Terminar"}
        </button>
      </span>
    </section>
  );
}
