import { juzgarAzucar, juzgarSodio, leido, type Nivel } from "../../../lib/etiqueta";
import { useEtiquetas } from "../../../lib/useNutricionArea";
import { fecha, seccion, titulo } from "./estilos";

// Los productos cuya etiqueta leyó la familia: qué compran de verdad.
const NIVEL: Record<Nivel, string> = { poca: "poca", algo: "algo", mucha: "mucha" };
export function Etiquetas({ patientId }: { patientId: string }) {
  const { data } = useEtiquetas(patientId);
  if (!data?.length) return null;
  return (
    <section className={seccion}>
      <div>
        <h3 className={titulo}>Etiquetas que leyó la familia</h3>
        <p className="m-0 mt-0.5 text-[14px] text-tinta-suave">La IA transcribe los números y el color sale de los umbrales acordados. La familia puede corregirlos.</p>
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {data.map((e) => {
          const s = juzgarSodio(e.valores).nivel;
          const a = juzgarAzucar(e.valores).nivel;
          const datos = [leido(e.valores, "sodio_mg"), leido(e.valores, e.valores.datos.azucar_anadida_g ? "azucar_anadida_g" : "azucar_total_g"), leido(e.valores, "carbohidratos_g")].flatMap((x) => (x ? [x.texto] : []));
          return (
            <li key={e.id} className="rounded-2xl border border-borde px-4 py-3 text-[14.5px] text-tinta">
              <strong className="font-semibold">{e.producto ?? "Producto sin nombre"}</strong> · {fecha(e.created_at)}
              <span className={`mt-0.5 block font-semibold ${s === "mucha" || a === "mucha" ? "text-alerta-texto" : "text-tinta"}`}>
                Sal: {s ? NIVEL[s] : "sin dato"} · Azúcar: {a ? NIVEL[a] : "sin dato"}
              </span>
              <span className="mt-0.5 block text-tinta-suave">{datos.join("; ")}{e.corregida ? " (corregido por la familia)" : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
