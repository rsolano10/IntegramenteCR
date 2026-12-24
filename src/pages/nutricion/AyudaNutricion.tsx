import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { ClaraAvatar } from "../../components/clara/ClaraAvatar";
import { rutaNutricion } from "../../lib/areas";
import { nombrePila } from "../../lib/sesiones";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { GuiaCuidador } from "../familiar/Comida";

// «Ayuda» de Nutrición: qué cocinar con lo que hay, mirar el plato, preguntarle
// a Clara y qué señales cuidar.

const Asistente = lazy(() => import("../familiar/Asistente").then((m) => ({ default: m.Asistente })));

export function ClaraNutricion() {
  return (
    <Suspense fallback={<div className="h-full" />}>
      <h1 className="sr-only">Clara, ayuda de nutrición</h1>
      <Asistente tema="nutricion" />
    </Suspense>
  );
}

const trazo = { width: 30, height: 30, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function AyudaNutricion({ participante = false }: { participante?: boolean }) {
  const { data: paciente } = useMyPatient();
  const paraMi = useParaMi();
  const nombre = nombrePila(paciente?.nombre);
  return (
    <div className="grid gap-5">
      <h1 className="m-0 font-serif text-[32px] font-normal leading-tight text-tinta sm:text-[38px]">¿En qué te ayudo?</h1>
      <ul className={`m-0 grid list-none gap-4 p-0 ${participante ? "" : "sm:grid-cols-2"}`}>
        <Opcion
          to={rutaNutricion("cocina", participante)}
          fuerte
          titulo="¿Qué cocino hoy?"
          frase="Con una foto de la refri o la lista de lo que hay"
          icono={
            <svg {...trazo}>
              <path d="M4 8h3.2l1.6-2.500h6.400L16.8 8H20a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
              <circle cx="12" cy="13.3" r="3.5" />
            </svg>
          }
        />
        <Opcion
          to={rutaNutricion("plato", participante)}
          fuerte
          titulo="Mirar mi plato"
          frase="Una foto antes de comer, para equilibrarlo, o al terminar, para anotarlo"
          icono={
            <svg {...trazo}>
              <circle cx="12" cy="12" r="8.5" />
              <circle cx="12" cy="12" r="4.5" />
            </svg>
          }
        />
        {participante ? (
          <Opcion to="/app/participante/ayuda" titulo="Necesito ayuda" frase="Avisarle a tu familia o al equipo" icono={<svg {...trazo}><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" /></svg>} />
        ) : (
          <>
            <Opcion to={rutaNutricion("clara", false)} titulo="Preguntarle a Clara" frase="Dudas de la comida del día a día, por texto o por voz" icono={<ClaraAvatar tam={34} />} />
            <Opcion
              to="/app/contacto"
              titulo="Hablar con el equipo"
              frase="Teléfonos y horarios, en Contactanos"
              icono={<svg {...trazo}><path d="M5 4.500h4l1.5 4-2 1.500a11 11 0 0 0 5.5 5.500l1.5-2 4 1.500v4a1.5 1.5 0 0 1-1.6 1.500A16 16 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.500Z" /></svg>}
            />
          </>
        )}
      </ul>
      {!participante && <GuiaCuidador nombre={paraMi ? null : nombre} />}
      <p className="m-0 text-base leading-relaxed text-tinta-suave">Clara es una IA y puede equivocarse. Lo que diga tu nutricionista va primero.</p>
    </div>
  );
}

function Opcion({ to, titulo, frase, icono, fuerte = false }: { to: string; titulo: string; frase: string; icono: React.ReactNode; fuerte?: boolean }) {
  return (
    <li>
      <Link to={to} className={`flex h-full min-h-[92px] items-center gap-4 rounded-[28px] border-[1.5px] px-5 py-4 text-tinta no-underline ${fuerte ? "border-[#e3b96c] bg-seccion-fria hover:border-verde-profundo" : "border-borde bg-white hover:border-verde-serenidad"}`}>
        <span aria-hidden="true" className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] ${fuerte ? "bg-mostaza-vital text-tinta" : "bg-campo text-verde-profundo"}`}>
          {icono}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[19px] font-bold leading-snug">{titulo}</span>
          <span className="mt-0.5 block text-base leading-snug text-tinta-suave">{frase}</span>
        </span>
      </Link>
    </li>
  );
}
