import { Link } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { EscenaHerramienta } from "../../components/herramientas/Escena";
import { rutaComida, rutaNutricion } from "../../lib/areas";
import { useInicioCuenta } from "../../lib/cuenta";
import { useMyPatient } from "../../lib/useMyPatient";
import { useAreaNutricion } from "../../lib/useNutricionArea";

// Herramientas (menú de la cuenta): las áreas de la app. Estimulación
// cognitiva es la app de siempre; Nutrición la activa la clínica por persona
// y tiene su color y sus tres botones. Se cambia de área solo desde acá.
export function Herramientas({ participante = false }: { participante?: boolean }) {
  const hoy = participante ? "/app/participante/hoy" : "/app/hoy";
  const inicio = useInicioCuenta();
  const { data: paciente } = useMyPatient();
  const { data: area, isPending } = useAreaNutricion(paciente?.id);
  const activa = !!area?.activa;
  return (
    <div className="grid gap-6">
      <div>
        <BotonVolver respaldo={inicio} className="mb-1" />
        <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">Herramientas</h1>
        <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">Elegí un área. Para cambiar, volvé acá desde el menú.</p>
      </div>
      <ul className={`m-0 grid list-none gap-5 p-0 ${participante ? "" : "sm:grid-cols-2"}`}>
        <li>
          <Tarjeta to={hoy} escena="cognitiva" titulo="Estimulación cognitiva" frase="Las actividades de cada día, juegos y movimiento." />
        </li>
        {activa ? (
          <li>
            <Tarjeta to={rutaNutricion("menu", participante)} escena="cocina" titulo="Nutrición" frase="Tu menú de cada día, tus mediciones y ayuda en la cocina." />
          </li>
        ) : (
          !participante &&
          !isPending && (
            <li className="grid content-center gap-2 rounded-[28px] border-[1.5px] border-dashed border-borde-control bg-campo px-6 py-7">
              <h2 className="m-0 font-serif text-[27px] font-normal leading-tight text-tinta">Nutrición</h2>
              <p className="m-0 text-[17px] leading-relaxed text-tinta-suave">Un menú para cada día y las mediciones, con la nutricionista del programa. La activa el equipo.</p>
              <Link to="/app/contacto" className="inline-flex min-h-11 items-center justify-self-start text-[17px] font-semibold text-verde-profundo">
                Consultar en Contactanos
              </Link>
            </li>
          )
        )}
      </ul>
      {!isPending && !activa && <EnlaceComida participante={participante} />}
    </div>
  );
}

function Tarjeta({ to, escena, titulo, frase }: { to: string; escena: "cocina" | "cognitiva"; titulo: string; frase: string }) {
  return (
    <Link to={to} className="group block h-full overflow-hidden rounded-[28px] border border-borde bg-white text-tinta no-underline shadow-elevada transition-colors hover:border-verde-serenidad">
      <div className="h-[150px] overflow-hidden sm:h-[210px]">
        <EscenaHerramienta id={escena} />
      </div>
      <div className="flex items-center gap-3 px-5 py-5 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 font-serif text-[27px] font-normal leading-tight text-tinta">{titulo}</h2>
          <p className="m-0 mt-1 text-[17px] leading-relaxed text-tinta-suave">{frase}</p>
        </div>
        <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-verde-profundo text-white transition-colors group-hover:bg-tinta">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M4 10h12M11 5l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

// Anotar la comida y el agua, sin esperar el recordatorio del teléfono.
function EnlaceComida({ participante }: { participante: boolean }) {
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
