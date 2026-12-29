import { lazy, Suspense } from "react";
import { PermisoIA } from "../../components/herramientas/PermisoCocina";
import { Fila, TRAZO, cajaLista } from "../../components/nutricion/Fila";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { rutaNutricion, type PantallaNutricion } from "../../lib/areas";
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

// Todas las opciones se ven igual: un renglón con su dibujo, en una sola lista.
export function AyudaNutricion({ participante = false }: { participante?: boolean }) {
  const ruta = (x: PantallaNutricion) => rutaNutricion(x, participante);
  return (
    <div className="grid gap-5.5">
      <h1 className="m-0 font-serif text-titulo font-normal leading-tight text-tinta">¿En qué te ayudo?</h1>
      <ul className={cajaLista}>
        <Fila to={ruta("cocina")} titulo="¿Qué cocino hoy?" detalle="Ideas con lo que hay" icono={TRAZO.olla} />
        <Fila to={ruta("plato")} titulo="Mirar mi plato" detalle="Con una foto" icono={TRAZO.camara} />
        {LECTURA_ETIQUETAS && <Fila to={ruta("etiqueta")} titulo="Leer una etiqueta" detalle="Sal y azúcar" icono={TRAZO.etiqueta} />}
        {participante ? (
          <Fila to={ruta("equipo")} titulo="Necesito ayuda" detalle="Avisarle a tu familia" icono={TRAZO.gustos} />
        ) : (
          <>
            <Fila to={ruta("clara")} titulo="Preguntarle a Clara" detalle="Por texto o voz" icono={TRAZO.chat} />
            <Fila to={ruta("equipo")} titulo="Hablar con el equipo" detalle="WhatsApp y teléfono" icono={TRAZO.telefono} />
          </>
        )}
      </ul>
      <p className="m-0 text-base leading-relaxed text-tinta-suave">Clara es una IA y puede equivocarse.</p>
    </div>
  );
}
