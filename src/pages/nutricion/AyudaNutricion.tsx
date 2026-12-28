import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { PermisoIA } from "../../components/herramientas/PermisoCocina";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion } from "../../lib/areas";
import { LECTURA_ETIQUETAS } from "../../lib/etiqueta";
import { usePermiso } from "../../lib/consentimientos";

// «Ayuda» de Nutrición: qué cocinar, mirar el plato, leer una etiqueta, preguntarle a Clara y
// hablar con el equipo. Cada opción abre su pantalla, con «Atrás» para volver.

const Asistente = lazy(() => import("../familiar/Asistente").then((m) => ({ default: m.Asistente })));

export function ClaraNutricion() {
  const { permitido, cargando } = usePermiso("ia_clara");
  const chat = <Asistente tema="nutricion" />;
  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto w-full max-w-3xl shrink-0 px-5 pt-1.5 sm:px-8 lg:px-12">
        <BotonVolver respaldo={rutaNutricion("ayuda", false)} />
      </div>
      <h1 className="sr-only">Clara, ayuda de nutrición</h1>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Suspense fallback={null}>
          {/* Primero activar a Clara; después, que reciba el perfil de
              alimentación: sin él no recomienda comidas. */}
          {cargando ? null : permitido ? <ConPerfil>{chat}</ConPerfil> : chat}
        </Suspense>
      </div>
    </div>
  );
}
function ConPerfil({ children }: { children: React.ReactNode }) {
  const { permitido } = usePermiso("ia_clara_nutricion");
  if (permitido) return <>{children}</>;
  return (
    <div className="mx-auto max-w-3xl px-5 py-4 pb-28 sm:px-8 lg:px-12">
      <PermisoIA tipo="ia_clara_nutricion">{null}</PermisoIA>
    </div>
  );
}

const trazo = { width: 28, height: 28, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

// Todas las opciones se ven igual: un renglón con su dibujo, en una sola lista.
export function AyudaNutricion({ participante = false }: { participante?: boolean }) {
  return (
    <div className="grid gap-6">
      <h1 className="m-0 font-serif text-portada font-normal leading-none text-tinta">¿En qué te ayudo?</h1>
      <ul className="m-0 grid list-none divide-y divide-borde overflow-hidden rounded-caja bg-white p-0 ring-1 ring-borde">
        <Renglon to={rutaNutricion("cocina", participante)} titulo="¿Qué cocino hoy?" frase={`Ideas con lo que hay o lo que ${participante ? "se te" : "se les"} antoja`} icono={<path d="M4.5 10.5h15v6a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-6ZM2.5 12.5h2M19.5 12.5h2M9 7.5c-1-1.2 1-2 0-3.5M13.5 7.5c-1-1.2 1-2 0-3.5" />} />
        <Renglon to={rutaNutricion("plato", participante)} titulo="Mirar mi plato" frase="Una foto antes de comer, y una idea para mejorarlo" icono={<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 16.6a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z" />} />
        {LECTURA_ETIQUETAS && <Renglon to={rutaNutricion("etiqueta", participante)} titulo="Leer una etiqueta" frase="Cuánta sal y azúcar tiene un producto, y cuál llevar" icono={<path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17ZM9 8h6M9 11.5h6M9 15h3" />} />}
        {participante ? (
          <Renglon to="/app/participante/ayuda" state={{ volver: rutaNutricion("ayuda", true) }} titulo="Necesito ayuda" frase="Avisarle a tu familia o al equipo" icono={<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />} />
        ) : (
          <>
            <Renglon to={rutaNutricion("clara", false)} titulo="Preguntarle a Clara" frase="Dudas de la comida, por texto o por voz" icono={<path d="M5.5 4.5h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H12l-4.5 3.5v-3.5h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM8 9h8M8 12.3h5" />} />
            <Renglon to="/app/contacto" titulo="Hablar con el equipo" frase="Teléfonos y horarios" icono={<path d="M5 4.5h4l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v4a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.5Z" />} />
          </>
        )}
      </ul>
      <p className="m-0 text-base leading-relaxed text-tinta-suave">Clara es una IA y puede equivocarse. Lo que diga tu nutricionista va primero.</p>
    </div>
  );
}

function Renglon({ to, titulo, frase, icono, state }: { to: string; state?: { volver: string }; titulo: string; frase: string; icono: React.ReactNode }) {
  return (
    <li>
      <Link to={to} state={state} className="flex min-h-[80px] items-center gap-4 px-5 py-3 text-tinta no-underline hover:bg-fila-fria">
        <span aria-hidden="true" className="inline-flex h-13 w-13 shrink-0 items-center justify-center rounded-[22%_50%_50%_50%] bg-seccion-fria text-verde-profundo">
          <svg {...trazo}>{icono}</svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lectura font-semibold leading-snug">{titulo}</span>
          <span className="mt-0.5 block text-base leading-snug text-tinta-suave">{frase}</span>
        </span>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-verde-profundo">
          <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    </li>
  );
}
