import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useBodyScrollLock } from "../../lib/useBodyScrollLock";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";

export interface TourStep {
  title: string;
  body: string;
  // El elemento que el paso nombra (`data-tour="…"`): se ilumina y la
  // tarjeta se acomoda del otro lado para no taparlo. Sin destino, la
  // tarjeta va al centro.
  destino?: string;
}

type Caja = { top: number; left: number; width: number; height: number };

// El elemento visible con ese data-tour (la barra de abajo en el teléfono y
// las pestañas de arriba en la computadora comparten destino).
function buscar(destino: string): Caja | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(destino)}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { top: r.top, left: r.left, width: r.width, height: r.height };
  }
  return null;
}

// Recorrido de bienvenida, una vez por cuenta (ver los Shell). Cada paso
// ilumina lo que nombra; letra grande y el botón principal en verde
// profundo, como el resto de la app.
export function ProductTour({ steps, onFinish }: { steps: TourStep[]; onFinish: () => void }) {
  useBodyScrollLock();
  const [idx, setIdx] = useState(0);
  const step = steps[idx];
  const isLast = idx === steps.length - 1;
  const [caja, setCaja] = useState<Caja | null>(null);
  const principal = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const medir = () => setCaja(step.destino ? buscar(step.destino) : null);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [step.destino]);

  useEffect(() => {
    principal.current?.focus();
  }, [idx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFinish();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onFinish]);

  const margen = 6;
  // La tarjeta, del lado contrario al elemento iluminado.
  const abajo = !caja || caja.top + caja.height / 2 < window.innerHeight / 2;
  const posicion = caja ? (abajo ? "items-end pb-6" : "items-start pt-6") : "items-center";

  const focoRef = useRef<HTMLDivElement>(null);
  useFocoAtrapado(focoRef);
  return (
    <div ref={focoRef} role="dialog" aria-modal="true" aria-labelledby="tour-titulo" className={`fixed inset-0 z-[90] flex justify-center px-4 ${posicion}`}>
      {caja ? (
        <div
          aria-hidden="true"
          className="fixed rounded-2xl ring-4 ring-mostaza-vital pointer-events-none transition-all duration-300"
          style={{
            top: caja.top - margen,
            left: caja.left - margen,
            width: caja.width + margen * 2,
            height: caja.height + margen * 2,
            boxShadow: "0 0 0 9999px rgba(31, 51, 56, 0.62)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgba(31,51,56,0.62)]" />
      )}

      <div className="relative w-full max-w-[520px] rounded-3xl bg-white p-6 sm:p-7 shadow-elevada">
        <p className="m-0 mb-2 text-[14px] font-semibold tracking-[0.12em] uppercase text-tinta-suave">
          Paso {idx + 1} de {steps.length}
        </p>
        <h2 id="tour-titulo" className="font-serif font-normal text-[26px] leading-tight m-0 mb-3">
          {step.title}
        </h2>
        <p className="m-0 mb-6 text-lg leading-relaxed text-tinta-suave">{step.body}</p>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button type="button" onClick={onFinish} className="min-h-11 border-none bg-transparent font-sans text-base text-tinta-suave cursor-pointer underline p-0">
            Saltar
          </button>
          <div className="flex gap-2.5">
            {idx > 0 && (
              <button
                type="button"
                onClick={() => setIdx((i) => i - 1)}
                className="min-h-12 px-5 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-tinta cursor-pointer hover:border-verde-serenidad"
              >
                Atrás
              </button>
            )}
            <button
              ref={principal}
              type="button"
              onClick={() => (isLast ? onFinish() : setIdx((i) => i + 1))}
              className="min-h-12 px-6 rounded-full border-0 bg-verde-profundo font-sans text-base font-semibold text-white cursor-pointer hover:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
            >
              {isLast ? "¡Empezar!" : "Siguiente"}
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 justify-center mt-5" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className={`w-2 h-2 rounded-full ${i === idx ? "bg-verde-profundo" : "bg-[#e3ddc4]"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
