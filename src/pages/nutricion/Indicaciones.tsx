import { useState, type ReactNode } from "react";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { rutaNutricion } from "../../lib/areas";
import { aFecha } from "../../lib/menuNutricion";
import { nombrePila } from "../../lib/sesiones";
import { useCuidados } from "../../lib/useCuidados";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";

// «Indicaciones»: lo que dijo la nutricionista y lo que hay que cuidar, listo
// para pasarlo a quien cocina (otro familiar, una persona cuidadora). Se
// llega desde Mi menú, que muestra solo las alergias.
export function Indicaciones({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const c = useCuidados(paciente?.id);
  const [copiado, setCopiado] = useState(false);
  if (!paciente) return null;
  const texto = [`Indicaciones de alimentación${vos || !nombre ? "" : ` de ${nombre}`}`, c.alergias.length ? `No darle (alergia): ${c.alergias.join(", ")}.` : "", ...c.textura, c.indicaciones ?? ""].filter(Boolean).join("\n");
  async function pasar() {
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        setCopiado(true);
      }
    } catch {
      // Se cerró el menú de compartir.
    }
  }
  return (
    <div className="grid gap-7">
      <div>
        <BotonVolver respaldo={rutaNutricion("menu", participante)} className="mb-2" />
        <h1 className="m-0 font-serif text-[34px] font-normal leading-[1.1] text-tinta sm:text-[40px]">De tu nutricionista</h1>
        {c.nota && <blockquote className="m-0 mt-4 border-0 border-l-4 border-solid border-mostaza-vital pl-4 font-serif text-[22px] leading-snug text-tinta">«{c.nota}»</blockquote>}
      </div>

      {!c.hay && <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">Todavía no hay indicaciones. Aparecen acá cuando tu nutricionista las anote.</p>}

      {c.alergias.length > 0 && (
        <p className="m-0 rounded-[22px] bg-alerta px-5 py-4 text-[18px] leading-snug text-alerta-texto">
          <strong className="block text-[20px]">Alergia: {c.alergias.join(", ")}</strong>
          No {vos ? "lo comas" : "se lo sirvan"}, tampoco como ingrediente de otra comida.
        </p>
      )}

      {(c.textura.length > 0 || c.indicaciones) && (
        <Parte titulo="Al cocinar">
          {c.textura.map((t) => <li key={t}>{t}</li>)}
          {c.indicaciones && <li className="whitespace-pre-line">{c.indicaciones}</li>}
        </Parte>
      )}
      {c.notas.length > 0 && <Parte titulo="En la mesa">{c.notas.map((n) => <li key={n}>{n}</li>)}</Parte>}
      {c.consulta && (
        <Parte titulo="Próxima consulta">
          <li className="list-none first-letter:uppercase">{aFecha(c.consulta).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long" })}</li>
        </Parte>
      )}

      {c.paraCocinar && (
        <Button variant="secondary" fullWidth onClick={() => void pasar()}>
          {copiado ? "✓ Copiado" : "Pasárselo a quien cocina"}
        </Button>
      )}
      <span role="status" className="sr-only">{copiado ? "Indicaciones copiadas" : ""}</span>
    </div>
  );
}
function Parte({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="grid gap-2 border-t border-borde pt-5">
      <h2 className="m-0 font-sans text-[17px] font-bold text-verde-profundo">{titulo}</h2>
      <ul className="m-0 grid list-none gap-2 p-0 text-[18px] leading-relaxed text-tinta">{children}</ul>
    </section>
  );
}
