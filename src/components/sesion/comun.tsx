import { createContext, useContext, useEffect, useState, type ReactNode, useRef } from "react";
import { detenerVoz, lecturaDisponible, leerEnVoz } from "../../lib/voz";
import { EnGrupo, useSesion, useTam } from "./contexto";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { BotonCerrar } from "../ui/BotonCerrar";

// La ceja es texto chico sobre el título; en las pantallas que no tienen
// otro título (el cierre) funciona como su encabezado: como="h1".
export function Ceja({ children, como: Etiqueta = "p" }: { children: ReactNode; como?: "p" | "h1" }) {
  const t = useTam();
  return <Etiqueta className={`m-0 mb-2 font-semibold text-tinta-tenue ${t.ceja}`}>{children}</Etiqueta>;
}

// Nivel del título de cada pantalla: h1, salvo las partes que siguen a la
// primera en una pantalla agrupada, que van como h2 (un solo h1 por pantalla).
export const NivelTitulo = createContext<"h1" | "h2">("h1");

export function Titulo({ children, className = "" }: { children: ReactNode; className?: string }) {
  const t = useTam();
  const H = useContext(NivelTitulo);
  return <H className={`m-0 font-serif font-normal leading-tight text-tinta ${t.titulo} ${className}`}>{children}</H>;
}

export function Nota({ children, className = "" }: { children: ReactNode; className?: string }) {
  const t = useTam();
  return <p className={`m-0 leading-relaxed text-tinta-suave ${t.chico} ${className}`}>{children}</p>;
}

export const Marca = ({ className = "" }: { className?: string }) => (
  <span className={`ses-marca inline-flex items-center justify-center w-7 h-7 rounded-full bg-verde-profundo text-white shadow ${className}`}>
    <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 6.2l2.2 2.2 4.8-4.9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

// Pie de cada escena: atrás, ayuda y la acción principal. Queda pegado
// abajo para que el pulgar lo encuentre siempre en el mismo lugar.
export function Pie({
  etiqueta,
  onClick,
  habilitado = true,
  tono = "principal",
  sinAtras = false,
  solo = false,
  compacto = false,
  onAtras,
  secundaria,
}: {
  etiqueta: string;
  onClick?: () => void;
  habilitado?: boolean;
  tono?: "principal" | "suave";
  sinAtras?: boolean;
  // En el juego: menos aire, para que el juego entre entero en la pantalla.
  compacto?: boolean;
  // Solo la acción principal, a lo ancho (portada y cierre).
  solo?: boolean;
  // Volver dentro de la misma pantalla (la pregunta o el paso anterior).
  onAtras?: (() => void) | null;
  // Una salida siempre a la vista («Terminamos»), más suave que la principal.
  secundaria?: { etiqueta: string; onClick: () => void };
}) {
  const { siguiente, anterior: pantallaAnterior, abrirAyuda, large } = useSesion();
  const anterior = onAtras === undefined ? pantallaAnterior : onAtras;
  const enGrupo = useContext(EnGrupo);
  const alto = large ? "min-h-[64px] text-[20px]" : "min-h-[56px] text-[17px]";
  if (enGrupo) return null;
  return (
    <div data-pie="" className={`sticky bottom-0 z-10 -mx-5 mt-auto px-5 pb-[max(18px,env(safe-area-inset-bottom))] ${compacto ? "pt-4 sm:mt-4 sm:pb-6" : "pt-6 sm:mt-10 sm:pb-10"} bg-gradient-to-t from-fondo-papel from-70% to-transparent`}>
      {secundaria && (
        <button
          type="button"
          onClick={secundaria.onClick}
          className={`mx-auto -mt-1 mb-1.5 flex items-center justify-center min-h-11 px-5 rounded-full border-0 bg-transparent font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer ${large ? "text-[19px]" : "text-[17px]"}`}
        >
          {secundaria.etiqueta}
        </button>
      )}
      <div className="flex items-center gap-2.5">
        {anterior && !sinAtras && !solo && (
          <button
            type="button"
            onClick={anterior}
            aria-label={onAtras ? "Volver a lo anterior" : "Volver a la pantalla anterior"}
            className={`shrink-0 ${large ? "w-16 h-16" : "w-14 h-14"} inline-flex items-center justify-center rounded-full border-[1.5px] border-borde bg-white text-tinta cursor-pointer hover:border-verde-serenidad`}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M12.5 4.5L7 10l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {abrirAyuda && !solo && (
          <button
            type="button"
            onClick={abrirAyuda}
            className={`shrink-0 ${alto} px-3.5 sm:px-5 inline-flex items-center gap-1.5 sm:gap-2 rounded-full border-[1.5px] border-verde-serenidad/50 bg-verde-tenue text-verde-profundo font-semibold cursor-pointer hover:bg-[#e6f0f0]`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.6M12 16.6v.1" />
            </svg>
            Ayuda
          </button>
        )}
        <button
          type="button"
          disabled={!habilitado}
          onClick={onClick ?? siguiente}
          className={`flex-1 min-w-0 ${alto} max-[400px]:px-2 px-4 sm:px-6 ${large ? "max-[400px]:text-[18px]" : ""} ${etiqueta.length > 15 ? "leading-tight [text-wrap:balance]" : "whitespace-nowrap"} rounded-full font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            tono === "principal" ? "border-0 bg-verde-profundo text-white hover:bg-tinta" : "border-[1.5px] border-borde bg-white text-tinta hover:border-verde-serenidad"
          }`}
        >
          {etiqueta}
        </button>
      </div>
    </div>
  );
}

// Escuchar lo que dice la pantalla (sin texto, para no sumar otra cosa que leer).
export function BotonVoz({ texto }: { texto: string }) {
  const [leyendo, setLeyendo] = useState(false);
  useEffect(() => {
    setLeyendo(false);
    detenerVoz();
  }, [texto]);
  useEffect(() => () => detenerVoz(), []);
  if (!lecturaDisponible || !texto) return null;
  return (
    <button
      type="button"
      aria-label={leyendo ? "Detener la lectura" : "Escuchar"}
      aria-pressed={leyendo}
      onClick={() => {
        if (leyendo) {
          detenerVoz();
          setLeyendo(false);
        } else {
          setLeyendo(true);
          leerEnVoz(texto, () => setLeyendo(false));
        }
      }}
      className={`shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-full border-[1.5px] cursor-pointer transition-colors ${
        leyendo ? "border-verde-profundo bg-verde-profundo text-white" : "border-borde bg-white text-verde-profundo hover:border-verde-serenidad"
      }`}
    >
      {leyendo ? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
          <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
        </svg>
      )}
    </button>
  );
}

// Panel que sube desde abajo (ayuda, parar).
export function Hoja({ titulo, onClose, children, tono = "normal" }: { titulo: string; onClose: () => void; children: ReactNode; tono?: "normal" | "alerta" }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const focoRef = useRef<HTMLDivElement>(null);
  useFocoAtrapado(focoRef);
  return (
    <div ref={focoRef} className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <button type="button" aria-label="Cerrar" onClick={onClose} className="modal-backdrop-in absolute inset-0 border-0 bg-tinta/45 cursor-pointer" />
      <div
        className={`ses-hoja relative w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] bg-white px-6 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] shadow-marco ${
          tono === "alerta" ? "border-t-[6px] border-semaforo-rojo" : ""
        }`}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-borde sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 mb-3">
          <h2 className="m-0 font-serif font-normal text-[26px] leading-tight text-tinta">{titulo}</h2>
          <BotonCerrar onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}
