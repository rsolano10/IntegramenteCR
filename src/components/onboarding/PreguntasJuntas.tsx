import { useEffect, useRef, useState, type ReactNode } from "react";
import { resolveOptions, resolveText, type Answers, type Question } from "../../lib/onboardingSchema";

// Varias preguntas con las mismas opciones en una sola pantalla: una
// superficie con una fila por pregunta, y se abre de a una. Al elegir queda
// a la vista la respuesta y se abre la siguiente sin responder; tocar una
// fila la vuelve a abrir para cambiarla. «Continuar» sigue siendo lo único
// que avanza de pantalla.
export function PreguntasJuntas({
  preguntas,
  answers,
  onResponder,
  opcion,
}: {
  preguntas: Question[];
  answers: Answers;
  onResponder: (id: string, valor: string) => void;
  opcion: (p: { key: string; activa: boolean; onClick: () => void; children: ReactNode }) => ReactNode;
}) {
  const respondida = (q: Question) => typeof answers[q.id] === "string" && answers[q.id] !== "";
  const [abierta, setAbierta] = useState<string | null>(() => preguntas.find((q) => !respondida(q))?.id ?? null);
  const filas = useRef(new Map<string, HTMLButtonElement>());
  const espera = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  function elegir(q: Question, valor: string) {
    onResponder(q.id, valor);
    const i = preguntas.indexOf(q);
    const siguiente = [...preguntas.slice(i + 1), ...preguntas.slice(0, i)].find((p) => !respondida(p)) ?? null;
    window.clearTimeout(espera.current);
    // Un momento para ver la marca antes de que se cierre.
    espera.current = window.setTimeout(() => {
      setAbierta(siguiente?.id ?? null);
      const fila = filas.current.get((siguiente ?? q).id);
      fila?.focus({ preventScroll: true });
      // Si las opciones quedan fuera de la pantalla, la pregunta sube.
      window.requestAnimationFrame(() => {
        const bloque = fila?.closest<HTMLElement>("[data-pregunta]");
        if (!bloque) return;
        const { top, bottom } = bloque.getBoundingClientRect();
        if (top >= 96 && bottom <= window.innerHeight - 16) return;
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        bloque.scrollIntoView({ block: siguiente ? "start" : "nearest", behavior: quieto ? "auto" : "smooth" });
      });
    }, 280);
  }

  return (
    <div className="mb-2 overflow-hidden rounded-[22px] border border-borde bg-white divide-y divide-borde-suave">
      {preguntas.map((q) => {
        const opciones = resolveOptions(q, answers);
        const elegida = opciones.find((o) => o.value === answers[q.id]);
        const estaAbierta = abierta === q.id;
        return (
          <div key={q.id} data-pregunta className="scroll-mt-24 scroll-mb-6">
            <h2 className="m-0 font-sans font-normal">
              <button
                ref={(el) => {
                  if (el) filas.current.set(q.id, el);
                  else filas.current.delete(q.id);
                }}
                type="button"
                id={`fila-${q.id}`}
                aria-expanded={estaAbierta}
                aria-controls={`opciones-${q.id}`}
                onClick={() => {
                  window.clearTimeout(espera.current);
                  setAbierta(estaAbierta ? null : q.id);
                }}
                className="flex w-full min-h-[68px] items-center gap-4 border-0 bg-transparent px-5 py-4 text-left font-sans text-tinta cursor-pointer hover:bg-verde-tenue focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-verde-profundo"
              >
                <span
                  aria-hidden="true"
                  className={`shrink-0 w-7 h-7 rounded-full border-2 flex items-center justify-center ${elegida ? "bg-verde-profundo border-verde-profundo text-white" : "bg-white border-borde-campo"}`}
                >
                  {elegida && (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span id={`texto-${q.id}`} className="block text-[17px] font-semibold leading-snug">
                    {resolveText(q.title, answers)}
                  </span>
                  {elegida && !estaAbierta && <span className="mt-1 block text-base leading-snug text-tinta-suave">{elegida.label}</span>}
                </span>
                {elegida && !estaAbierta && <span className="shrink-0 text-base font-semibold text-verde-profundo">Cambiar</span>}
              </button>
            </h2>
            <div id={`opciones-${q.id}`} hidden={!estaAbierta}>
              <div role="radiogroup" aria-labelledby={`texto-${q.id}`} className="grid gap-2.5 px-4 pb-5 pt-1 sm:grid-cols-2 sm:px-5">
                {opciones.map((o) => opcion({ key: o.value, activa: answers[q.id] === o.value, onClick: () => elegir(q, o.value), children: o.label }))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
