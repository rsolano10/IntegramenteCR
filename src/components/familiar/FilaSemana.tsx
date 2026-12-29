import { useNavigate } from "react-router-dom";
import type { SemanaConAvance } from "../../lib/semanas";
import { AnilloAvance } from "../ui/CajaAvance";
import { actividadesHechas, rangoSemana } from "../../lib/planWeek";

// Una semana: cuándo fue, cuántas actividades se hicieron y su resumen. A una
// que ya terminó sin evaluar, primero se le pide la evaluación.
export function FilaSemana({ semana, conAnio = false }: { semana: SemanaConAvance; conAnio?: boolean }) {
  const navigate = useNavigate();
  const conResumen = semana.enCurso || !!semana.family_reviewed_at;
  return (
    <button
      type="button"
      onClick={() => navigate(conResumen ? `/app/resumen?plan=${semana.id}` : `/app/revision?plan=${semana.id}`)}
      className="w-full flex items-center gap-3.5 text-left bg-white border border-borde rounded-2xl px-4 py-3 cursor-pointer hover:border-verde-serenidad font-sans focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
    >
      {/* Avance de la semana: el mismo anillo que en Hoy y Mi semana, en chico. */}
      <AnilloAvance hechas={semana.hechas} total={semana.total} lado={40} claro={false} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-tinta">
          {rangoSemana(semana.publish_at)}
          {conAnio ? ` de ${new Date(semana.publish_at).getFullYear()}` : ""}
        </span>
        <span className="block text-[14px] text-tinta-suave">
          {semana.total ? actividadesHechas(semana.hechas, semana.total) : "Sin actividades"}
        </span>
      </span>
      <span className={`shrink-0 text-[14px] font-semibold ${conResumen ? "text-tinta-suave" : "text-verde-profundo"}`}>{conResumen ? "Ver resumen ›" : "Evaluar ›"}</span>
    </button>
  );
}
