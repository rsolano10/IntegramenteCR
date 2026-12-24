import { usePlatosIA } from "../../../lib/useNutricionArea";
import { fecha, seccion, titulo } from "./estilos";

// Los platos que la familia le mostró a Clara antes de comer. El estimado de
// energía y proteína es solo para el equipo.
export function PlatosIA({ patientId }: { patientId: string }) {
  const { data } = usePlatosIA(patientId);
  if (!data?.length) return null;
  return (
    <section className={seccion}>
      <div>
        <h3 className={titulo}>Platos que miró la IA</h3>
        <p className="m-0 mt-0.5 text-[14px] text-tinta-suave">Estimados a ojo desde una foto: sirven para conversar, no para calcular. La familia no ve calorías.</p>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {data.map((p) => (
          <li key={p.id} className="rounded-2xl border border-borde px-4 py-3 text-[14.5px] text-tinta">
            <strong className="font-semibold">{fecha(p.created_at)}</strong> · {p.alimentos.join(", ")}
            <span className="mt-0.5 block text-tinta-suave">
              Verduras {p.partes.verduras} %, proteína {p.partes.proteina} %, harinas {p.partes.harinas} %{p.estimacion ? ` · aprox. ${Math.round(p.estimacion.kcal / 50) * 50} kcal y ${Math.round(p.estimacion.proteina_g / 5) * 5} g de proteína` : ""}
            </span>
            {p.sugerencia && <span className="mt-0.5 block text-tinta-suave">Le sugirió: {p.sugerencia}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
