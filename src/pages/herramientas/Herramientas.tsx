import { Link } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { ClaraDice } from "../../components/clara/ClaraDice";
import { EscenaHerramienta } from "../../components/herramientas/Escena";
import { HERRAMIENTAS, rutaComida, rutaHerramienta } from "../../lib/herramientas";

// Herramientas (menú de la cuenta): ayudas con Clara para el día a día en
// casa, cada una con su tarjeta ilustrada. Se irán sumando más.
export function Herramientas({ participante = false }: { participante?: boolean }) {
  return (
    <div className="grid gap-7">
      <div className="grid gap-4">
        <BotonVolver respaldo={participante ? "/app/participante/hoy" : "/app/hoy"} />
        <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">Herramientas</h1>
        <ClaraDice>Hola, soy Clara. Acá guardo las ayudas para el día a día en casa. Elegí una y te acompaño.</ClaraDice>
      </div>

      <ul className={`m-0 grid list-none gap-5 p-0 ${HERRAMIENTAS.length > 1 && !participante ? "sm:grid-cols-2" : ""}`}>
        {HERRAMIENTAS.map((h) => (
          <li key={h.id}>
            <Link
              to={rutaHerramienta(h.id, participante)}
              className="group block overflow-hidden rounded-[28px] border border-borde bg-white text-tinta no-underline shadow-elevada transition-colors hover:border-verde-serenidad"
            >
              <div className="h-[190px] overflow-hidden sm:h-[230px]">
                <EscenaHerramienta id={h.id} />
              </div>
              <div className="grid gap-3 px-5 pb-6 pt-5 sm:px-7">
                <h2 className="m-0 font-serif text-[27px] font-normal leading-tight text-tinta">{h.nombre}</h2>
                <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">{h.frase}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {h.puntos.map((p) => (
                    <li key={p} className="rounded-full bg-pastilla-fondo px-3 py-1.5 text-[15px] font-semibold text-tinta-suave">
                      {p}
                    </li>
                  ))}
                </ul>
                <span className="mt-1 inline-flex min-h-12 items-center justify-center gap-2 justify-self-start rounded-full bg-verde-profundo px-6 text-[17px] font-semibold text-white transition-colors group-hover:bg-tinta">
                  Entrar
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M4 10h12M11 5l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <EnlaceComida participante={participante} />
      <p className="m-0 text-center text-base text-tinta-suave">Pronto vamos a sumar más.</p>
    </div>
  );
}

// Anotar la comida y el agua, sin esperar el recordatorio del teléfono.
export function EnlaceComida({ participante }: { participante: boolean }) {
  return (
    <Link to={rutaComida(participante)} className="flex min-h-16 items-center gap-4 rounded-3xl border border-borde bg-white px-5 py-3.5 text-tinta no-underline hover:border-verde-serenidad">
      <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-seccion-fria text-verde-profundo">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4h12l-1.5 16h-9L6 4Z" />
          <path d="M6.8 11c2 1.4 3.4-1.2 5.2 0s3.2 1.2 5.2 0" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">Comida y agua de hoy</span>
        <span className="block text-base text-tinta-suave">Anotar los vasos y cuánto se comió</span>
      </span>
      <span aria-hidden="true" className="text-[22px] text-verde-profundo">›</span>
    </Link>
  );
}
