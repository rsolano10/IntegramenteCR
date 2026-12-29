import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useBodyScrollLock } from "../../lib/useBodyScrollLock";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { GotasMarca } from "../auth/GotasMarca";
import { ClaraAvatar } from "../clara/ClaraAvatar";
import { Brote } from "../nutricion/Brote";
import { useArea } from "../../lib/useArea";

export interface TourStep {
  title: string;
  body: string;
  // El elemento que el paso nombra (`data-tour="…"`): se ilumina y la
  // tarjeta se acomoda del otro lado para no taparlo. Sin destino, la
  // tarjeta va al centro.
  destino?: string;
  // Se toca de verdad: abre lo que el elemento abre y sigue el recorrido.
  // No hay «Siguiente»: solo se avanza tocándolo (o con el teclado, ahí mismo).
  tocar?: boolean;
  // Se muestra con la pantalla a la vista (fondo apenas oscurecido).
  mirar?: boolean;
  // La pantalla en la que ocurre el paso, si hay que llevar a la persona.
  ir?: string;
  // Si el destino no está en pantalla, el paso se salta (un día sin
  // actividades, una cuenta sin campana).
  opcional?: boolean;
  // El dibujo del paso; sin él, las gotas de la marca.
  icono?: IconoTour;
}

export type IconoTour = "actividades" | "empezar" | "semana" | "clara" | "cuenta" | "avisos" | "ayuda" | "listo" | "comida" | "medir" | "brote";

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
  // Si el elemento no apareció, vuelve «Siguiente» para no dejar a nadie trabado.
  const hayQueTocar = !!step.tocar && !!caja;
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
      const seMueve = getComputedStyle(objetivo).position !== "fixed" && !objetivo.closest("[data-menu-inferior]");
      // En una pantalla baja, lo que se señala va abajo de todo: la tarjeta,
      // arriba, no lo tapa.
      if (!centrado && seMueve && window.innerHeight < 720 && r.bottom > window.innerHeight / 2) {
        objetivo.style.scrollMarginBottom = "84px";
        objetivo.scrollIntoView({ block: "end", behavior: "instant" });
        objetivo.style.scrollMarginBottom = "";
        r = objetivo.getBoundingClientRect();
      } else if (!centrado && (r.top < 70 || r.bottom > window.innerHeight - 70) && seMueve) {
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
  }, [idx, buscando, hayQueTocar]);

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

  // El primero y el último saludan: con la portada de la marca.
  const portada = idx === 0 || isLast;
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
      {/* Encima del elemento real: así solo se puede tocar lo que se pide. */}
      {marco && hayQueTocar && (
        <button ref={principal} type="button" aria-label={`Tocar acá: ${step.title}`} aria-describedby="tour-texto" onClick={seguir} className="fixed z-10 rounded-2xl border-0 bg-transparent p-0 cursor-pointer" style={marco}>
          <span aria-hidden="true" className="absolute inset-0 rounded-2xl ring-4 ring-mostaza-vital motion-safe:animate-ping [animation-duration:1.8s]" />
        </button>
      )}

      <div className={`relative z-20 w-full max-w-[460px] max-h-[calc(100dvh-48px)] overflow-y-auto rounded-caja bg-white shadow-alta ${buscando ? "invisible" : ""}`}>
        {portada && <Portada listo={isLast} />}
        <div className={portada ? "px-6 pt-5 pb-6 text-center" : "p-5 sm:p-6"}>
        <div aria-live="polite" className={portada ? "" : "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4"}>
          {!portada && <DibujoPaso icono={step.icono} />}
          <h2 id="tour-titulo" className={`font-serif font-normal leading-tight m-0 ${portada ? "mb-2 text-[30px]" : "self-center text-[25px]"}`}>
            <span className="sr-only">Paso {idx + 1} de {steps.length}. </span>
            {step.title}
          </h2>
          <p id="tour-texto" className={`m-0 text-lg leading-relaxed text-tinta-suave ${portada ? "" : "col-span-2 mt-3"}`}>
            {step.body}
          </p>
        </div>

        {hayQueTocar && (
          <p className="m-0 mt-3 flex items-center gap-2 text-base font-semibold text-aviso-texto">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
              <path d="M9 11.5V5.5a1.5 1.5 0 0 1 3 0v5M12 10.5V9.5a1.5 1.5 0 0 1 3 0v1.5M15 11a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6c-2.2 0-3.6-.9-4.8-2.7L5 14.8c-.9-1.5 1-2.8 2.2-1.5L9 15" />
            </svg>
            Tocá lo iluminado para seguir
          </p>
        )}
        <Avance idx={idx} total={steps.length} />
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={terminar} className="min-h-11 border-none bg-transparent font-sans text-base text-tinta-suave cursor-pointer underline p-0">
            {isLast ? "Cerrar" : "Saltar"}
          </button>
          <div className="flex gap-2.5 max-[374px]:gap-1.5">
            {idx > 0 && (
              <button
                type="button"
                onClick={volver}
                className="min-h-12 px-5 max-[374px]:px-3.5 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-tinta cursor-pointer hover:border-verde-serenidad"
              >
                Atrás
              </button>
            )}
            {!hayQueTocar && (
              <button
                ref={principal}
                type="button"
                onClick={seguir}
                className="min-h-12 px-6 max-[374px]:px-4 rounded-full border-0 bg-verde-profundo font-sans text-base font-semibold text-white cursor-pointer hover:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
              >
                {isLast ? "¡Empezar!" : idx === 0 ? "Conocerla" : "Siguiente"}
              </button>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Las gotas de la marca sobre un fondo cálido: al empezar y al terminar.
function Portada({ listo }: { listo: boolean }) {
  // En Nutrición saluda Brote.
  const nutricion = useArea() === "nutricion";
  return (
    <div aria-hidden="true" className="relative h-44 overflow-hidden flex items-center justify-center" style={{ backgroundImage: "linear-gradient(140deg, #fbf1dc 0%, #f8e3b8 60%, #f4d096 100%)" }}>
      <span className="absolute -left-12 -bottom-20 w-48 h-48 rounded-[50%_50%_50%_14%] bg-white/45" />
      <span className="absolute -right-10 -top-16 w-44 h-44 rounded-[50%_14%_50%_50%] bg-verde-serenidad/20" />
      <span className="relative w-30 h-30 rounded-full bg-white shadow-suave flex items-center justify-center">
        {nutricion ? <Brote nivel={3} lado={104} chico /> : <GotasMarca tamano={92} />}
        {listo && (
          <span className="absolute -right-1 -bottom-1 w-11 h-11 rounded-full bg-verde-profundo text-white border-4 border-white flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        )}
      </span>
    </div>
  );
}

const TRAZOS: Record<Exclude<IconoTour, "clara" | "brote">, string> = {
  actividades: "M4 6.5l1.5 1.5L8 5M4 12.5l1.5 1.5L8 11M4 18.5l1.5 1.5L8 17M12 6.5h8M12 12.5h8M12 18.5h8",
  empezar: "M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z",
  semana: "M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v10.5A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 5 6.5zM3.5 11h17M8 4v4M16 4v4",
  cuenta: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  avisos: "M6.5 10a5.5 5.5 0 0 1 11 0c0 5 2 6.5 2 6.5h-15s2-1.5 2-6.5zM10 19.5a2.2 2.2 0 0 0 4 0",
  ayuda: "M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z",
  listo: "M5 12.5l4.5 4.5L19 7.5",
  comida: "M6 3.5v5a2.7 2.7 0 0 0 5.4 0v-5M8.7 3.5v17M18 20.5v-17c-2.5 1.4-3.8 4.3-3.8 8V14H18",
  medir: "M4 19.5h16M4.5 15l4.5-5 4 3.5 6.5-8M15 5.5h4.5V10",
};

// El dibujo del paso, dentro de una gota del isotipo.
function DibujoPaso({ icono }: { icono?: IconoTour }) {
  if (!icono || icono === "clara")
    return (
      <span aria-hidden="true" className="w-14 h-14 rounded-[50%_50%_50%_14%] bg-seccion-fria flex items-center justify-center">
        <ClaraAvatar tam={34} />
      </span>
    );
  if (icono === "brote")
    return (
      <span aria-hidden="true" className="w-14 h-14 rounded-[50%_50%_50%_14%] bg-seccion-fria flex items-center justify-center">
        <Brote nivel={3} lado={48} chico />
      </span>
    );
  return (
    <span aria-hidden="true" className="w-14 h-14 rounded-[50%_50%_50%_14%] bg-mostaza-vital text-tinta flex items-center justify-center">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={TRAZOS[icono]} />
      </svg>
    </span>
  );
}

// Cuánto falta, de un vistazo (el número lo dice el título al lector).
function Avance({ idx, total }: { idx: number; total: number }) {
  return (
    <div aria-hidden="true" className="flex gap-1.5 my-5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= idx ? "bg-verde-profundo" : "bg-beige-serenidad"}`} />
      ))}
    </div>
  );
}
