import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { Button } from "../../components/ui/Button";
import { Cargando } from "../../components/ui/Cargando";
import { OpcionTarjeta } from "../../components/onboarding/OpcionTarjeta";
import { rutaNutricion } from "../../lib/areas";
import { hoyLocal } from "../../lib/nutricion";
import { resolveOptions, resolveText, type Answers, type Question } from "../../lib/onboardingSchema";
import { alternarOpcion } from "../../lib/opcionesMultiples";
import { delTema, guardarEstado, lasDeHoy, leerEstado, todasLasPendientes, trasResponder, trasSaltar } from "../../lib/preguntasCortas";
import { useMyPatient, type MyPatient } from "../../lib/useMyPatient";
import { useRespuestasGuardadas } from "../../lib/useParaMi";
import { useResponder } from "../../lib/usePreguntasCortas";

// Las preguntas que no se hacen al inscribirse (momentosCuestionario.ts), de
// a una. Se llega desde la campana y el cierre del día (hasta tres por día),
// desde el perfil (?todas=1, sin tope), desde Nutrición (enNutricion:
// solo las de comida, dentro de su área) o desde una actividad de la casa
// (?tema=casa).
export function PreguntasCortas({ enNutricion = false }: { enNutricion?: boolean }) {
  const { data: persona } = useMyPatient();
  const { data: answers, isLoading, isError } = useRespuestasGuardadas(persona?.id);
  if (!persona || isLoading) return <Cargando />;
  if (isError || !answers || Object.keys(answers).length === 0) {
    return <Marco titulo="Preguntas cortas" texto={isError ? "No pudimos cargar las preguntas. Probá de nuevo en un momento." : "Estas preguntas las responde quien administra la cuenta."} enNutricion={enNutricion} />;
  }
  return <Contenido persona={persona} guardadas={answers} enNutricion={enNutricion} />;
}

// En Nutrición, el margen ya lo pone la pantalla.
const margen = "mx-auto px-5 pt-3 pb-24 sm:px-8 sm:pt-6";
const inicio = (enNutricion: boolean) => (enNutricion ? rutaNutricion("menu", false) : "/app/hoy");

function Marco({ titulo, texto, enNutricion, children }: { titulo: string; texto: string; enNutricion: boolean; children?: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className={`im-in max-w-[620px] ${enNutricion ? "mx-auto" : margen}`}>
      <BotonVolver respaldo={inicio(enNutricion)} />
      <div className="mt-10 text-center">
        <h1 ref={ref} tabIndex={-1} className="m-0 mb-3 font-serif font-normal text-[30px] sm:text-[36px] leading-tight text-tinta outline-none">{titulo}</h1>
        <p className="m-0 mx-auto max-w-[30em] text-[17px] leading-relaxed text-tinta-suave">{texto}</p>
        {children}
      </div>
    </div>
  );
}

function Contenido({ persona, guardadas, enNutricion }: { persona: MyPatient; guardadas: Answers; enNutricion: boolean }) {
  const [params] = useSearchParams();
  const tema = enNutricion ? "comida" : params.get("tema");
  const [sinTope, setSinTope] = useState(params.get("todas") === "1");
  const hoy = hoyLocal();
  const deTema = tema === "comida" || tema === "casa";
  // Con tope: el cupo del día. Sin tope: lo que se deja para después no
  // vuelve en esta visita.
  const [dejadas, setDejadas] = useState<string[]>([]);
  const [respondidas, setRespondidas] = useState(0);
  const [, refrescar] = useState(0);
  const lista = (deTema ? delTema(guardadas, tema) : sinTope ? todasLasPendientes(guardadas) : lasDeHoy(guardadas, leerEstado(persona.id, hoy), tema === "dia")).filter((q) => !dejadas.includes(q.id));
  const q = lista[0];
  const quedan = todasLasPendientes(guardadas).filter((x) => !dejadas.includes(x.id)).length;

  function anotar(id: string, salto: boolean) {
    if (salto) setDejadas((d) => [...d, id]);
    else setRespondidas((n) => n + 1);
    if (!deTema && !sinTope) {
      const e = leerEstado(persona.id, hoy);
      guardarEstado(persona.id, salto ? trasSaltar(e, id) : trasResponder(e));
    }
    refrescar((n) => n + 1);
  }

  if (!q) {
    const volver = tema === "comida" ? { to: rutaNutricion("menu", false), texto: "Ir a Mi menú" } : { to: "/app/hoy", texto: "Ir a Hoy" };
    return (
      <Marco
        enNutricion={enNutricion}
        titulo={respondidas > 0 ? "¡Gracias por contarnos!" : "Por ahora, nada más"}
        texto={respondidas > 0 ? "El equipo ya ve estas respuestas y las usa para ajustar el plan." : "Las preguntas que quedan están en el perfil, para cuando quieras."}
      >
        <div className="mt-8 grid justify-items-center gap-3">
          <Button variant="ink" to={volver.to}>
            {volver.texto}
          </Button>
          {!deTema && !sinTope && quedan > 0 && (
            <button type="button" onClick={() => setSinTope(true)} className="min-h-11 border-0 bg-transparent px-3 font-sans text-base font-semibold text-verde-profundo underline underline-offset-4 cursor-pointer">
              Responder otras ahora
            </button>
          )}
        </div>
      </Marco>
    );
  }
  return <Pregunta key={q.id} q={q} guardadas={guardadas} patientId={persona.id} enNutricion={enNutricion} onListo={(salto) => anotar(q.id, salto)} />;
}

function Pregunta({ q, guardadas, patientId, enNutricion, onListo }: { q: Question; guardadas: Answers; patientId: string; enNutricion: boolean; onListo: (salto: boolean) => void }) {
  const responder = useResponder(patientId);
  const [valor, setValor] = useState<string | string[]>(q.type === "multi" ? [] : "");
  const titulo = useRef<HTMLHeadingElement>(null);
  // Cada pregunta es una pantalla nueva: el foco (y el lector) va al título.
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  const lista = Array.isArray(valor) ? valor : [];
  const listo = Array.isArray(valor) ? valor.length > 0 : valor.trim() !== "";
  const topeAlcanzado = !!q.maxSelect && lista.filter((v) => !q.exclusive?.includes(v)).length >= q.maxSelect;
  const aviso = q.warning && (Array.isArray(valor) ? valor : [valor]).some((v) => q.warning!.when(v)) ? q.warning : null;

  async function guardar() {
    try {
      await responder.mutateAsync({ [q.id]: typeof valor === "string" ? valor.trim() : valor });
      onListo(false);
    } catch {
      // El mensaje de error está debajo de las opciones.
    }
  }

  return (
    <div className={`im-paso max-w-[680px] ${enNutricion ? "mx-auto" : margen}`}>
      <BotonVolver respaldo={inicio(enNutricion)} />
      <p className="m-0 mt-5 mb-2 text-base font-semibold text-tinta-suave">Una pregunta corta</p>
      <h1 id="corta-titulo" ref={titulo} tabIndex={-1} className="m-0 mb-2 font-serif font-normal text-[24px] sm:text-[32px] leading-[1.2] text-tinta outline-none">
        {resolveText(q.title, guardadas)}
      </h1>
      {q.subtitle && <p id="corta-ayuda" className="m-0 mb-2 text-base leading-relaxed text-tinta-suave">{resolveText(q.subtitle, guardadas)}</p>}
      {q.example && <p id="corta-ejemplo" className="m-0 mb-2 text-base text-tinta-suave">{resolveText(q.example, guardadas)}</p>}
      <div className="mt-6">
        {q.type === "text" ? (
          <input
            type="text"
            autoComplete="off"
            aria-labelledby="corta-titulo"
            aria-describedby={[q.subtitle && "corta-ayuda", q.example && "corta-ejemplo"].filter(Boolean).join(" ") || undefined}
            value={valor as string}
            onChange={(e) => setValor(e.target.value)}
            className="w-full min-h-14 rounded-[18px] border-2 border-borde-control bg-white px-5 font-sans text-[18px] text-tinta focus:border-verde-profundo"
          />
        ) : (
          <div role={q.type === "multi" ? "group" : "radiogroup"} aria-labelledby="corta-titulo" className={`grid gap-3 ${q.type === "multi" ? "grid-cols-1 sm:grid-cols-2" : ""}`}>
            {resolveOptions(q, guardadas).map((o) => {
              const activa = q.type === "multi" ? lista.includes(o.value) : valor === o.value;
              return (
                <OpcionTarjeta
                  key={o.value}
                  multiple={q.type === "multi"}
                  activa={activa}
                  disabled={topeAlcanzado && !activa && !q.exclusive?.includes(o.value)}
                  onClick={() => setValor(q.type === "multi" ? alternarOpcion(lista, o.value, q.exclusive, q.maxSelect) : o.value)}
                >
                  {o.label}
                </OpcionTarjeta>
              );
            })}
          </div>
        )}
      </div>
      {aviso && (
        <div className="mt-4 rounded-2xl border-[1.5px] border-riesgo-borde bg-riesgo p-4.5">
          <p className="m-0 mb-3 text-base leading-relaxed text-riesgo-texto">{aviso.message}</p>
          <Button variant="caution" dense to={aviso.to}>
            {aviso.ctaLabel}
          </Button>
        </div>
      )}
      {responder.isError && <p role="alert" className="m-0 mt-4 text-base text-alerta-texto">No pudimos guardar la respuesta. Probá de nuevo.</p>}
      <div className="mt-10 flex items-center justify-between gap-4 border-t border-borde pt-6">
        <Button variant="secondary" onClick={() => onListo(true)} disabled={responder.isPending}>
          Ahora no
        </Button>
        <Button variant="ink" onClick={guardar} disabled={!listo || responder.isPending}>
          {responder.isPending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </div>
  );
}

