import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

// «Deslizar hacia abajo para recargar», como en las apps del teléfono: en
// lo más alto de la pantalla, tirar hacia abajo vuelve a traer los datos.
// Solo con el dedo (celular y app); con mouse no hace nada.
const UMBRAL = 72;
const MAXIMO = 110;

export function RecargarAlDeslizar({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [tiron, setTiron] = useState(0);
  const [recargando, setRecargando] = useState(false);
  const inicio = useRef<number | null>(null);
  const actual = useRef(0);

  useEffect(() => {
    function alTocar(e: TouchEvent) {
      if (recargando || window.scrollY > 0 || e.touches.length !== 1) return;
      // Dentro de una ventana o de algo que se desplaza solo, no.
      if ((e.target as HTMLElement | null)?.closest("[role=dialog], [data-sin-recarga]")) return;
      inicio.current = e.touches[0]!.clientY;
    }
    function alMover(e: TouchEvent) {
      if (inicio.current === null) return;
      const dy = e.touches[0]!.clientY - inicio.current;
      if (dy <= 0 || window.scrollY > 0) {
        actual.current = 0;
        setTiron(0);
        return;
      }
      // Con resistencia, como en iOS.
      const t = Math.min(MAXIMO, dy * 0.5);
      actual.current = t;
      setTiron(t);
    }
    async function alSoltar() {
      if (inicio.current === null) return;
      inicio.current = null;
      if (actual.current >= UMBRAL) {
        setRecargando(true);
        setTiron(UMBRAL * 0.75);
        try {
          await qc.invalidateQueries({ type: "active" });
        } finally {
          setRecargando(false);
          setTiron(0);
          actual.current = 0;
        }
      } else {
        actual.current = 0;
        setTiron(0);
      }
    }
    window.addEventListener("touchstart", alTocar, { passive: true });
    window.addEventListener("touchmove", alMover, { passive: true });
    window.addEventListener("touchend", alSoltar);
    window.addEventListener("touchcancel", alSoltar);
    return () => {
      window.removeEventListener("touchstart", alTocar);
      window.removeEventListener("touchmove", alMover);
      window.removeEventListener("touchend", alSoltar);
      window.removeEventListener("touchcancel", alSoltar);
    };
  }, [qc, recargando]);

  const listo = tiron >= UMBRAL || recargando;
  return (
    <div className="relative">
      <div
        aria-hidden={!recargando}
        role="status"
        className="absolute inset-x-0 top-0 flex justify-center pointer-events-none"
        style={{ opacity: Math.min(1, tiron / (UMBRAL * 0.6)), transform: `translateY(${tiron * 0.4 - 36}px)` }}
      >
        <span className="w-9 h-9 rounded-full bg-white border border-borde shadow-elevada flex items-center justify-center text-verde-profundo">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            className={recargando ? "motion-safe:animate-spin" : ""}
            style={recargando ? undefined : { transform: `rotate(${(tiron / UMBRAL) * 270}deg)` }}
          >
            <path d="M20 12a8 8 0 1 1-2.3-5.6" />
            <path d="M20 4v4h-4" />
          </svg>
          <span className="sr-only">{recargando ? "Actualizando" : listo ? "Soltá para actualizar" : ""}</span>
        </span>
      </div>
      <div style={tiron ? { transform: `translateY(${tiron}px)`, transition: inicio.current === null ? "transform 200ms ease-out" : undefined } : { transition: "transform 200ms ease-out" }}>
        {children}
      </div>
    </div>
  );
}
