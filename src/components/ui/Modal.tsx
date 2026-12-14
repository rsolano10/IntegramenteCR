import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useBodyScrollLock } from "../../lib/useBodyScrollLock";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { BotonCerrar } from "./BotonCerrar";
import { AspectoPagina, EnPagina, useEnPagina } from "./enPagina";

const EXIT_MS = 150;

type PropsModal = {
  onClose: () => void;
  children: ReactNode;
  className?: string;
  tone?: "default" | "danger";
  size?: "md" | "lg" | "xl";
  bare?: boolean;
};

// Dentro de una página (EnPagina): el mismo contenido, en una tarjeta de la
// página, sin velo ni ✕ (se sale con «Atrás»).
export function Modal(props: PropsModal) {
  const enPagina = useEnPagina();
  if (enPagina) {
    return (
      <div className={`min-w-0 bg-white rounded-[28px] border border-borde overflow-hidden ${props.bare ? "p-0" : "p-6 sm:p-7"}`}>
        <EnPagina.Provider value={false}>{props.children}</EnPagina.Provider>
      </div>
    );
  }
  return <ModalFlotante {...props} />;
}

function ModalFlotante({
  onClose,
  children,
  className = "",
  tone = "default",
  size = "md",
  bare = false,
}: {
  onClose: () => void;
  children: ReactNode;
  className?: string;
  // "danger" softens the destructive-action treatment that used to be a
  // bare `className` hack (a stark 2px solid red border) into a single
  // shared, hairline-bordered variant — DeleteConfirmModal
  // pair it with their own warning-icon medallion in the title.
  tone?: "default" | "danger";
  // "lg" is for forms/content too dense for the 520px default (patient and
  // account detail, media resources, plan assignment) — a pure width swap,
  // every modal's internal layout already wraps responsively.
  size?: "md" | "lg" | "xl";
  // No inner padding — for modals that draw their own full-bleed header
  // (MiPerfilModal). The × floats over the corner instead of in the flow.
  bare?: boolean;
}) {
  useBodyScrollLock();
  const [closing, setClosing] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useFocoAtrapado(panel);

  // Backdrop click / Escape / the × all funnel through this instead of
  // calling onClose directly, so the exit animation below gets to play
  // before the parent actually unmounts us.
  function requestClose() {
    setClosing(true);
  }

  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(onClose, EXIT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") requestClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const sizeClass = size === "xl" ? "sm:max-w-[1000px]" : size === "lg" ? "sm:max-w-[700px]" : "sm:max-w-[520px]";
  const toneClass = tone === "danger" ? "border-[1.5px] border-alerta-borde" : "";

  return (
    <div
      className={`fixed inset-0 z-40 bg-tinta/45 backdrop-blur-[3px] flex items-end sm:items-center justify-center p-0 sm:p-5 ${closing ? "modal-backdrop-out" : "modal-backdrop-in"}`}
      onClick={requestClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${sizeClass} max-h-[85vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl ${bare ? "p-0" : "p-6 sm:p-7"} shadow-elevada ${toneClass} ${closing ? "modal-panel-out" : "modal-panel-in"} ${className}`}
      >
        {(() => {
          const BOTON = (
          <BotonCerrar onClick={requestClose} className={bare ? "absolute top-3 right-3 sm:top-4 sm:right-4 shadow-sm" : "float-right -mt-1 -mr-1 ml-3"} />
          );
          return bare ? (
            // Ventana sin márgenes: el ✕ queda fijo arriba aunque se baje.
            <div className="sticky top-0 z-30 h-0">{BOTON}</div>
          ) : (
            BOTON
          );
        })()}
        <AspectoPagina.Provider value={false}>
          <EnPagina.Provider value={false}>{children}</EnPagina.Provider>
        </AspectoPagina.Provider>
      </div>
    </div>
  );
}
