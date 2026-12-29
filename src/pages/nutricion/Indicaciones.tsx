import { useState, type ReactNode } from "react";
import { BotonesCita } from "../../components/nutricion/BotonesCita";
import { FilaQueAbre, TRAZO, cajaLista } from "../../components/nutricion/Fila";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { rutaNutricion } from "../../lib/areas";
import { sinCortarHora, textoCita } from "../../lib/cita";
import { nombrePila } from "../../lib/sesiones";
import { useCuidados } from "../../lib/useCuidados";
import { useMyPatient } from "../../lib/useMyPatient";
import { hoyLocal } from "../../lib/useNutricion";
import { useResumenesNutricion, type ResumenNutricion } from "../../lib/useNutricionArea";
import { useParaMi } from "../../lib/useParaMi";

// «De tu nutricionista»: todo lo que indicó, en un solo lugar. La alergia
// primero; los objetivos, al cocinar y en la mesa; el botón para mandárselo a
// quien cocina; y, plegados, la próxima cita y el resumen de la consulta.
export function Indicaciones({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const vos = participante || paraMi;
  const nombre = nombrePila(paciente?.nombre);
  const c = useCuidados(paciente?.id);
  const { data: resumenes } = useResumenesNutricion(paciente?.id);
  const [copiado, setCopiado] = useState(false);
  if (!paciente) return null;
  const aprobados = (resumenes ?? []).filter((r) => r.estado === "aprobado");
  const texto = [`Indicaciones de alimentación${vos || !nombre ? "" : ` de ${nombre}`}`, c.alergias.length ? `Alergia: ${c.alergias.join(", ")}. No darle, ni como ingrediente.` : "", ...c.textura, c.indicaciones ?? ""].filter(Boolean).join("\n");
  async function enviar() {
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
  const partes: [string, string[]][] = [
    ["Objetivos", c.metas],
    ["Al cocinar", [...c.textura, ...(c.indicaciones ? [c.indicaciones] : [])]],
    ["En la mesa", [...(c.nota ? [c.nota] : []), ...c.notas]],
  ];
  const conPartes = partes.filter(([, xs]) => xs.length > 0);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5.5">
      <div>
        <BotonVolver respaldo={rutaNutricion("menu", participante)} className="mb-1" />
        <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">De tu nutricionista</h1>
      </div>

      {c.alergias.length > 0 && (
        <p className="m-0 rounded-fila bg-alerta px-4.5 py-4 text-lectura leading-snug text-alerta-texto">
          <strong className="block text-tarjeta">Alergia: {c.alergias.join(", ")}</strong>
          {vos ? "No lo comas, ni como ingrediente." : "No darle, ni como ingrediente."}
        </p>
      )}

      {conPartes.length > 0 ? (
        <div className="divide-y divide-borde rounded-caja bg-white ring-1 ring-borde">
          {conPartes.map(([titulo, xs]) => (
            <section key={titulo} className="grid gap-1.5 px-4.5 py-4">
              <h2 className="m-0 font-sans text-base font-semibold text-verde-profundo">{titulo}</h2>
              <ul className="m-0 grid list-none gap-1.5 p-0 text-lectura leading-snug text-tinta">
                {xs.map((x) => <li key={x} className="whitespace-pre-line">{x}</li>)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        !c.hay && <p className="m-0 text-lectura leading-relaxed text-tinta-suave">Todavía no hay indicaciones.</p>
      )}

      {c.paraCocinar && (
        <Button fullWidth onClick={() => void enviar()}>
          <span className="inline-flex items-center gap-2.5">
            {!copiado && (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H4.5v9.5h15V11H18" />
              </svg>
            )}
            {copiado ? "✓ Copiado" : "Enviar a quien cocina"}
          </span>
        </Button>
      )}
      <span role="status" className="sr-only">{copiado ? "Indicaciones copiadas" : ""}</span>

      {(c.cita || aprobados.length > 0) && (
        <ul className={cajaLista}>
          {c.cita && (
            <FilaQueAbre titulo="Próxima cita" detalle={sinCortarHora(textoCita(c.cita, hoyLocal()))} icono={TRAZO.calendario}>
              <BotonesCita cita={c.cita} nombre={paciente.nombre} />
            </FilaQueAbre>
          )}
          {aprobados.length > 0 && (
            <FilaQueAbre titulo="Resumen de la consulta" detalle={fechaDe(aprobados[0])} icono={TRAZO.hoja}>
              <Resumen r={aprobados[0]} />
              {!participante && aprobados.length > 1 && (
                <details className="mt-3">
                  <summary className="flex min-h-11 cursor-pointer items-center text-base font-semibold text-verde-profundo">Anteriores</summary>
                  <div className="mt-2 grid gap-5">
                    {aprobados.slice(1).map((r) => (
                      <div key={r.id} className="grid gap-2">
                        <p className="m-0 text-base font-semibold text-tinta-suave">{fechaDe(r)}</p>
                        <Resumen r={r} />
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </FilaQueAbre>
          )}
        </ul>
      )}
    </div>
  );
}

const fechaDe = (r: ResumenNutricion) => new Date(r.aprobado_en ?? r.created_at).toLocaleDateString("es-CR", { day: "numeric", month: "long" });
function Resumen({ r }: { r: ResumenNutricion }): ReactNode {
  const partes = [["Hoy", r.contenido.estado], ["Lo que cambió", r.contenido.cambios], ["Lo que sigue", r.contenido.siguiente]].filter(([, t]) => t?.trim());
  return (
    <>
      <dl className="m-0 grid gap-3">
        {partes.map(([k, t]) => (
          <div key={k}>
            <dt className="text-base font-semibold text-verde-profundo">{k}</dt>
            <dd className="m-0 mt-0.5 whitespace-pre-line text-lectura leading-relaxed text-tinta">{t}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 mt-3 text-base text-tinta-suave">{r.con_ia ? "Con IA, aprobado por tu nutricionista." : "Escrito por tu nutricionista."}</p>
    </>
  );
}
