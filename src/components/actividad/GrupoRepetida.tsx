import { Link } from "react-router-dom";
import type { PlanTask } from "../../lib/mockData";
import { CHIP_ESTADO, ETIQUETA_ESTADO, estaRegistrada } from "../../lib/estadoActividad";
import { duracionCorta } from "../../lib/duracion";
import { moduloLabel } from "../../lib/modulos";
import { IconoActividad } from "./IconoActividad";

// La misma actividad más de una vez el mismo día (por ejemplo, a las 8:00
// y a las 10:00): una sola tarjeta con «2 veces» y una fila por horario,
// en lugar de dos tarjetas iguales seguidas que parecen un error.
export function GrupoRepetida({ tasks, ruta }: { tasks: PlanTask[]; ruta: (id: string) => string }) {
  const primera = tasks[0]!;
  const todas = tasks.every(estaRegistrada);
  const datos = [primera.modulo ? moduloLabel[primera.modulo] : null, duracionCorta(primera.duracion)].filter(Boolean).join(" · ");
  return (
    <div className="rounded-[20px] border border-borde bg-white p-3.5">
      <div className="flex items-center gap-3.5 sm:gap-4">
        <IconoActividad modulo={primera.modulo} juego={primera.extras?.modo === "interactiva"} lado={58} apagado={todas} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-semibold leading-snug text-verde-profundo">{tasks.length} veces</span>
          <span className={`block font-semibold leading-snug text-[17px] ${todas ? "text-tinta-suave" : "text-tinta"}`}>{primera.titulo}</span>
          {datos && <span className="block mt-0.5 leading-snug text-tinta-suave text-[14px]">{datos}</span>}
        </span>
      </div>
      <ul className="list-none m-0 mt-3 p-0 grid gap-1.5">
        {tasks.map((t, i) => {
          const etiqueta = ETIQUETA_ESTADO[t.estado];
          return (
            <li key={t.id}>
              <Link
                to={ruta(t.id)}
                className="group flex items-center justify-between gap-3 min-h-12 rounded-2xl bg-campo px-3.5 no-underline hover:bg-verde-tenue transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[15px] font-semibold text-tinta whitespace-nowrap">{t.hora ?? `${i + 1}.ª vez`}</span>
                  {etiqueta && <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${CHIP_ESTADO[t.estado]}`}>{etiqueta}</span>}
                </span>
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-tinta-suave group-hover:text-verde-profundo">
                  <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
