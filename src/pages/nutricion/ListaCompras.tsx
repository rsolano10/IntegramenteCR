import { Link } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { Compras, useListaLocal } from "../../components/nutricion/Compras";
import { LECTURA_ETIQUETAS } from "../../lib/etiqueta";
import { rutaNutricion } from "../../lib/areas";
import { menuPara, normalizarMenu, tituloCompras } from "../../lib/menuNutricion";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal, useMenusSemana } from "../../lib/useNutricion";

// La lista de compras, en su página: lo del menú de la semana, lo que se
// sumó desde un plato y lo de las ideas de Clara.
export function ListaCompras() {
  const { data: paciente } = useMyPatient();
  const { data: menus } = useMenusSemana(paciente?.id);
  const [lista, setLista] = useListaLocal(paciente?.id);
  if (!paciente) return null;
  const vale = menuPara((menus ?? []).filter((m) => m.estado === "aprobado"), hoyLocal());
  const compras = vale ? normalizarMenu(vale.menu.contenido).compras : [];
  const titulo = vale ? tituloCompras(vale.menu.semana) : "";
  const falta = compras.length > 0 && !lista.recetas.some((r) => r.titulo === titulo);
  return (
    <div className="grid gap-7">
      <div>
        <BotonVolver respaldo={rutaNutricion("menu", false)} className="mb-2" />
        <h1 className="m-0 font-serif text-[34px] font-normal leading-[1.1] text-tinta sm:text-[40px]">Compras</h1>
      </div>
      {LECTURA_ETIQUETAS && (
        <Link to={rutaNutricion("etiqueta", false)} className="flex min-h-[72px] items-center gap-4 rounded-[22px] bg-white px-5 py-3 text-tinta no-underline ring-1 ring-borde hover:ring-2 hover:ring-verde-serenidad">
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-semibold leading-snug">¿Cuál llevo?</span>
            <span className="block text-base leading-snug text-tinta-suave">Leé la etiqueta y compará la sal y el azúcar</span>
          </span>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-verde-profundo"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>
      )}
      {falta && (
        <section aria-labelledby="del-menu" className="grid gap-3 rounded-[28px] bg-[linear-gradient(135deg,#f9e6bd,#f4d096)] p-6">
          <h2 id="del-menu" className="m-0 font-serif text-[25px] font-normal leading-tight text-tinta">Para el menú de esta semana</h2>
          <p className="m-0 text-[17px] leading-relaxed text-tinta first-letter:uppercase">{compras.join(", ")}.</p>
          <Button fullWidth onClick={() => setLista({ ...lista, recetas: [...lista.recetas, { titulo, ingredientes: compras }] })}>
            Pasar a mi lista
          </Button>
        </section>
      )}
      <Compras lista={lista} onCambiar={setLista} />
      {!falta && !lista.recetas.length && <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">Todavía no hay nada en la lista. Podés sumar los ingredientes desde cualquier plato del menú.</p>}
    </div>
  );
}
