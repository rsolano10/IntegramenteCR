import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../ui/Logo";
import { GotasMarca } from "./GotasMarca";
import { esNativa } from "../../lib/plataforma";

// La pantalla de acceso (ingreso, registro, contraseña): un panel de marca
// en verde profundo con las tres gotas del isotipo que se juntan (la
// familia, la persona y el equipo) y el formulario al lado. En el celular y
// en la app, el panel queda arriba (detrás de la hora y la batería) y el
// formulario sube como una hoja. Igual en la web y en la app.

export function PantallaAcceso({
  titulo,
  bajada,
  children,
  pie,
}: {
  titulo: ReactNode;
  bajada: ReactNode;
  children: ReactNode;
  // Debajo de la tarjeta (confianza, contacto).
  pie?: ReactNode;
}) {
  // App: la hora y la batería en blanco sobre el panel oscuro; al salir,
  // vuelven a oscuras (el resto de la app es claro).
  useEffect(() => {
    if (!esNativa) return;
    let activo = true;
    import("@capacitor/status-bar")
      .then(({ StatusBar, Style }) => {
        if (activo) StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      })
      .catch(() => {});
    return () => {
      activo = false;
      import("@capacitor/status-bar")
        .then(({ StatusBar, Style }) => {
          StatusBar.setStyle({ style: Style.Light }).catch(() => {});
        })
        .catch(() => {});
    };
  }, []);
  const logo = (
    <span className="inline-flex items-center rounded-full bg-white px-3.5 py-2 shadow-[0_8px_24px_-14px_rgba(0,0,0,0.5)]">
      <Logo size="sm" />
    </span>
  );
  return (
    <div data-pantalla-completa="" className="min-h-[100dvh] flex flex-col bg-verde-profundo lg:bg-fondo-papel lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Panel de marca. En el celular y la app, solo la marca (quien abre la
          app ya sabe qué es): las gotas y el nombre, compacto, para que el
          formulario sea lo primero que se ve. */}
      <aside className="relative overflow-hidden bg-verde-profundo text-white px-6 sm:px-10 pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-10 lg:pb-14 lg:pt-14 lg:px-14 lg:sticky lg:top-0 lg:h-[100dvh] flex flex-col">
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-verde-serenidad/35" />
        <div aria-hidden="true" className="absolute -left-20 bottom-[-9rem] w-72 h-72 rounded-full bg-mostaza-vital/15 lg:bottom-[-6rem]" />

        {/* Celular y app */}
        {(() => {
          const marca = (
            <>
              <GotasMarca tamano={54} />
              <span className="block mt-1.5 font-serif text-[22px] leading-none tracking-[-0.01em] text-white">IntegraMente</span>
              <span className="block mt-1 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[#cfe2e2]">en Casa</span>
            </>
          );
          const cls = "relative flex flex-col items-center text-center lg:hidden";
          return esNativa ? (
            <div className={cls}>{marca}</div>
          ) : (
            <Link to="/" aria-label="IntegraMente en Casa, ir al inicio" className={`${cls} no-underline self-center`}>
              {marca}
            </Link>
          );
        })()}

        {/* Escritorio */}
        <div className="relative hidden lg:flex items-center justify-between">
          {esNativa ? logo : (
            <Link to="/" aria-label="IntegraMente en Casa, ir al inicio" className="no-underline">
              {logo}
            </Link>
          )}
        </div>
        <div className="relative hidden lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:items-start">
          <GotasMarca tamano={300} className="-ml-4 mb-6" />
          <div className="min-w-0">
            <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.18em] text-[#cfe2e2]">IntegraMente en Casa</p>
            <h1 className="m-0 mt-2 font-serif font-normal text-[52px] leading-[1.05] text-balance min-h-[1.05em]">{titulo}</h1>
            <p className="m-0 mt-3 max-w-[30rem] min-h-[3.25em] text-[17px] leading-relaxed text-[#e1ecec]">{bajada}</p>
          </div>
        </div>

      </aside>

      {/* El formulario: una hoja que sube en el celular, una tarjeta al lado en escritorio. */}
      <main className="hoja-sube relative -mt-7 lg:mt-0 rounded-t-[30px] lg:rounded-none bg-fondo-papel px-5 sm:px-8 pt-5 sm:pt-7 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] lg:px-14 lg:pt-16 lg:pb-14 flex-1 flex lg:items-start lg:justify-center">
        <div className="w-full max-w-[440px] mx-auto">
          <AltoSuave className="lg:bg-white lg:border lg:border-borde lg:rounded-[30px] lg:shadow-elevada">
            <div className="lg:p-10">{children}</div>
          </AltoSuave>
          {/* La línea de confianza, en escritorio (en el celular, sin scroll). */}
          {pie && <div className="hidden lg:block mt-6">{pie}</div>}
        </div>
      </main>
    </div>
  );
}

// La línea de confianza de abajo.
export function ConfianzaAcceso() {
  return (
    <ul className="m-0 p-0 list-none flex flex-wrap justify-center gap-x-5 gap-y-2 text-[12.5px] text-tinta-tenue">
      <li className="inline-flex items-center gap-1.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="10" width="16" height="11" rx="2.5" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
        Tus datos protegidos (Ley 8968)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" />
        </svg>
        Equipo profesional en Costa Rica
      </li>
    </ul>
  );
}

// La tarjeta cambia de alto con una transición (al pasar de «Iniciar
// sesión» a «Crear cuenta»), sin que nada salte. Solo en escritorio: en el
// celular el formulario es parte de la hoja y crece hacia abajo.
function AltoSuave({ children, className = "" }: { children: ReactNode; className?: string }) {
  const interior = useRef<HTMLDivElement>(null);
  const [alto, setAlto] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = interior.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const escritorio = window.matchMedia("(min-width: 1024px)");
    const medir = () => setAlto(escritorio.matches ? el.offsetHeight : null);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    escritorio.addEventListener("change", medir);
    return () => {
      ro.disconnect();
      escritorio.removeEventListener("change", medir);
    };
  }, []);
  return (
    <div
      className={`${className} ${alto !== null ? "overflow-hidden transition-[height] duration-300 ease-out motion-reduce:transition-none" : ""}`}
      style={alto !== null ? { height: alto + 2 } : undefined}
    >
      <div ref={interior}>{children}</div>
    </div>
  );
}
