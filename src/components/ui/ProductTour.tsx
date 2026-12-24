import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useBodyScrollLock } from "../../lib/useBodyScrollLock";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";

export interface TourStep {
  title: string;
  body: string;
  // El elemento que el paso nombra (`data-tour="…"`): se ilumina y la
  // tarjeta se acomoda del otro lado para no taparlo. Sin destino, la
  // tarjeta va al centro.
  destino?: string;
  // Se toca de verdad: abre lo que el elemento abre y sigue el recorrido.
  // «Siguiente» hace lo mismo, para quien no lo encuentra o usa teclado.
  tocar?: boolean;
  // Se muestra con la pantalla a la vista (fondo apenas oscurecido).
  mirar?: boolean;
  // La pantalla en la que ocurre el paso, si hay que llevar a la persona.
  ir?: string;
  // Si el destino no está en pantalla, el paso se salta (un día sin
  // actividades, una cuenta sin campana).
  opcional?: boolean;
}

type Caja = { top: number; left: number; width: number; height: number };

// El elemento visible con ese data-tour (la barra de abajo en el teléfono y
// las pestañas de arriba en la computadora comparten destino).
function buscar(destino: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(destino)}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}
// Lo que se toca: el elemento mismo o el primer enlace o botón que tenga.
const tocable = (el: HTMLElement) => (el.matches("a[href], button") ? el : (el.querySelector<HTMLElement>("a[href], button") ?? el));

const ESPERA_MS = 2500;

// Recorrido interactivo, la primera vez que se entra (y cuando se pide desde
// el menú). La persona toca los botones de verdad y ve cada pantalla; nada
// queda registrado. Se puede saltar en cualquier momento.
export function ProductTour({ steps, onFinish, inicio }: { steps: TourStep[]; onFinish: () => void; inicio?: string }) {
  const { pathname } = useLocation();
  // Arranca solo en su pantalla: quien llega por un aviso a una actividad no
  // se encuentra con el recorrido encima.
  const [arrancado, setArrancado] = useState(!inicio || pathname === inicio);
  if (!arrancado && pathname === inicio) setArrancado(true);
  return arrancado ? <Recorrido steps={steps} onFinish={onFinish} inicio={inicio} /> : null;
}

function Recorrido({ steps, onFinish, inicio }: { steps: TourStep[]; onFinish: () => void; inicio?: string }) {
  useBodyScrollLock();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [idx, setIdx] = useState(0);
  const step = steps[idx];
  const isLast = idx === steps.length - 1;
  // Se guarda con su paso: la caja del paso anterior nunca sirve al nuevo.
  const [medida, setMedida] = useState<{ idx: number; caja: Caja | null } | null>(null);
  const caja = medida?.idx === idx ? medida.caja : null;
  const buscando = !!step.destino && medida?.idx !== idx;
  const principal = useRef<HTMLButtonElement>(null);
  // Por dónde pasó, para que «Atrás» vuelva también de pantalla.
  const historia = useRef<{ idx: number; ruta: string }[]>([]);

  useEffect(() => {
    if (step.ir && window.location.pathname !== step.ir) navigate(step.ir);
  }, [step, navigate]);

  // Las pantallas cargan de a poco: se espera al elemento y se lo sigue si se mueve.
  useEffect(() => {
    if (!step.destino) return;
    const desde = Date.now();
    let centrado = false;
    const medir = () => {
      const el = buscar(step.destino!);
      if (!el) {
        if (Date.now() - desde < ESPERA_MS) return;
        if (step.opcional) setIdx((i) => (i === idx ? Math.min(i + 1, steps.length - 1) : i));
        else setMedida((m) => (m?.idx === idx && !m.caja ? m : { idx, caja: null }));
        return;
      }
      const objetivo = step.tocar ? tocable(el) : el;
      let r = objetivo.getBoundingClientRect();
      if (!centrado && (r.top < 70 || r.bottom > window.innerHeight - 70) && getComputedStyle(objetivo).position !== "fixed" && !objetivo.closest("[data-menu-inferior]")) {
        objetivo.scrollIntoView({ block: "center" });
        r = objetivo.getBoundingClientRect();
      }
      centrado = true;
      setMedida((m) =>
        m?.idx === idx && m.caja && Math.abs(m.caja.top - r.top) < 1 && Math.abs(m.caja.left - r.left) < 1 && Math.abs(m.caja.width - r.width) < 1 && Math.abs(m.caja.height - r.height) < 1
          ? m
          : { idx, caja: { top: r.top, left: r.left, width: r.width, height: r.height } },
      );
    };
    const primera = window.requestAnimationFrame(medir);
    const id = window.setInterval(medir, 150);
    window.addEventListener("resize", medir);
    return () => {
      window.cancelAnimationFrame(primera);
      window.clearInterval(id);
      window.removeEventListener("resize", medir);
    };
  }, [step, idx, steps.length]);

  useEffect(() => {
    if (!buscando) principal.current?.focus({ preventScroll: true });
  }, [idx, buscando]);

  const terminar = useCallback(() => {
    onFinish();
    if (inicio && window.location.pathname !== inicio) navigate(inicio);
  }, [onFinish, inicio, navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") terminar();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [terminar]);

  function seguir() {
    if (isLast) return terminar();
    historia.current.push({ idx, ruta: pathname });
    if (step.tocar && step.destino) {
      const el = buscar(step.destino);
      if (el) tocable(el).click();
    }
    setIdx(idx + 1);
  }
  function volver() {
    const antes = historia.current.pop();
    if (!antes) return;
    if (antes.ruta !== pathname) navigate(antes.ruta);
    setIdx(antes.idx);
  }

  const margen = 6;
  // La tarjeta, del lado contrario al elemento iluminado.
  const abajo = !caja || caja.top + caja.height / 2 < window.innerHeight / 2;
  const posicion = caja ? (abajo ? "items-end pb-6" : "items-start pt-6") : step.mirar ? "items-end pb-24 lg:pb-6" : "items-center";
  const fondo = step.mirar ? "rgba(31, 51, 56, 0.3)" : "rgba(31, 51, 56, 0.62)";
  const marco = caja && { top: caja.top - margen, left: caja.left - margen, width: caja.width + margen * 2, height: caja.height + margen * 2 };

  const focoRef = useRef<HTMLDivElement>(null);
  useFocoAtrapado(focoRef);
  // En el body: dentro de la pantalla, el encabezado fijo quedaba por encima.
  return createPortal(
    <div ref={focoRef} role="dialog" aria-modal="true" aria-labelledby="tour-titulo" aria-describedby="tour-texto" className={`fixed inset-0 z-[90] flex justify-center px-4 ${posicion}`}>
      {marco ? (
        <div
          aria-hidden="true"
          className="fixed rounded-2xl outline-4 outline-mostaza-vital pointer-events-none motion-safe:transition-all motion-safe:duration-300"
          style={{ ...marco, boxShadow: `0 0 0 9999px ${fondo}` }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0" style={{ background: fondo }} />
      )}
      {/* Encima del elemento real: así solo se puede tocar lo que se pide.
          Fuera del orden del teclado y del lector: «Siguiente» hace lo mismo. */}
      {marco && step.tocar && (
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={seguir} className="fixed z-10 rounded-2xl border-0 bg-transparent p-0 cursor-pointer" style={marco}>
          <span className="absolute inset-0 rounded-2xl ring-4 ring-mostaza-vital motion-safe:animate-ping [animation-duration:1.8s]" />
        </button>
      )}

      <div className={`relative z-20 w-full max-w-[520px] max-h-[calc(100dvh-48px)] overflow-y-auto rounded-3xl bg-white p-5 sm:p-7 shadow-elevada ${buscando ? "invisible" : ""}`}>
        <div aria-live="polite">
          <p className="m-0 mb-2 text-[14px] font-semibold tracking-[0.12em] uppercase text-tinta-suave">
            Paso {idx + 1} de {steps.length}
          </p>
          <h2 id="tour-titulo" className="font-serif font-normal text-[26px] leading-tight m-0 mb-2.5">
            {step.title}
          </h2>
          <p id="tour-texto" className="m-0 mb-5 text-lg leading-relaxed text-tinta-suave">
            {step.body}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button type="button" onClick={terminar} className="min-h-11 border-none bg-transparent font-sans text-base text-tinta-suave cursor-pointer underline p-0">
            {isLast ? "Cerrar" : "Saltar"}
          </button>
          <div className="flex gap-2.5">
            {idx > 0 && (
              <button
                type="button"
                onClick={volver}
                className="min-h-12 px-5 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-tinta cursor-pointer hover:border-verde-serenidad"
              >
                Atrás
              </button>
            )}
            <button
              ref={principal}
              type="button"
              onClick={seguir}
              className="min-h-12 px-6 rounded-full border-0 bg-verde-profundo font-sans text-base font-semibold text-white cursor-pointer hover:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
            >
              {isLast ? "¡Empezar!" : "Siguiente"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
