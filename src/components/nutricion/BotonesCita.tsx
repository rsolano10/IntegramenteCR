import type { Cita } from "../../lib/cita";
import { textoCita } from "../../lib/cita";
import { citaAlCalendario } from "../../lib/citaCalendario";
import { waEquipo } from "../../lib/whatsapp";

// Lo que se puede hacer con la cita, igual en la campana y en la página de la
// nutricionista: guardarla en el calendario o pedir otro día.
export function BotonesCita({ cita, nombre }: { cita: Cita; nombre: string }) {
  const cuando = textoCita(cita);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" onClick={() => void citaAlCalendario(cita)} className="min-h-12 cursor-pointer rounded-full border-0 bg-verde-profundo px-4.5 font-sans text-base font-semibold text-white hover:bg-tinta">
        Al calendario
      </button>
      <a href={waEquipo(`Necesitamos cambiar la cita con la nutricionista del ${cuando[0].toLowerCase()}${cuando.slice(1)}`, nombre)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4">
        Cambiarla<span className="sr-only"> por WhatsApp</span>
      </a>
    </div>
  );
}
