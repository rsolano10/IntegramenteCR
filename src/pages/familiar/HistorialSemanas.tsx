import { useMyPatient } from "../../lib/useMyPatient";
import { useSemanas } from "../../lib/semanas";
import { FilaSemana } from "../../components/familiar/FilaSemana";
import { BotonVolver } from "../../components/ui/BotonVolver";

// «Resumen por semana»: la de ahora y las anteriores (se llega desde el final
// de Mi semana). «Volver» regresa a la pantalla de la que se vino.
export function HistorialSemanas() {
  const { data: myPatient, isPending: cargandoPaciente } = useMyPatient();
  const { data, isPending } = useSemanas(myPatient?.id);
  // Sin paciente todavía, la consulta está apagada: es cargando, no «no hay».
  const isLoading = cargandoPaciente || (!!myPatient && isPending);
  const semanas = data ?? [];

  // Primero esta semana; las demás, agrupadas por mes («noviembre de 2026»),
  // de lo más reciente a lo más viejo.
  const grupos = new Map<string, typeof semanas>();
  for (const s of semanas) {
    const grupo = s.enCurso ? "Esta semana" : new Date(s.publish_at).toLocaleDateString("es-CR", { month: "long", year: "numeric" });
    grupos.set(grupo, [...(grupos.get(grupo) ?? []), s]);
  }

  return (
    <div>
      <BotonVolver respaldo="/app/plan" className="mb-1" />
      <h1 className="font-serif font-normal text-[26px] leading-tight m-0 mb-5 text-tinta">Resumen por semana</h1>
      {(isLoading || semanas.length === 0) && <p className="m-0 text-base text-tinta-suave">{isLoading ? "Cargando…" : "Todavía no hay semanas."}</p>}
      <div className="grid gap-6">
        {[...grupos.entries()].map(([grupo, lista]) => (
          <section key={grupo} aria-label={grupo}>
            <h2 className="m-0 mb-2.5 text-base font-semibold text-tinta-suave first-letter:uppercase">{grupo}</h2>
            <div className="grid gap-2">
              {lista.map((s) => (
                <FilaSemana key={s.id} semana={s} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
