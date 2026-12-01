import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../ui/Logo";
import { GotasMarca } from "./GotasMarca";
import { esNativa } from "../../lib/plataforma";

// La pantalla de acceso (ingreso, registro, contraseña): un panel de marca
// en verde profundo con las tres gotas del isotipo que se juntan (la
// familia, la persona y el equipo) y el formulario al lado. En el celular y
// en la app, el panel queda arriba (detrás de la hora y la batería) y el
// formulario sube como una hoja. Igual en la web y en la app.
const PARTES = [
  { color: "#f3c272", texto: "Tu familia" },
  { color: "#ebe6ce", texto: "La persona que acompañás" },
  { color: "#5a989e", texto: "El equipo profesional" },
];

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
    <div data-pantalla-completa="" className="min-h-[100dvh] bg-verde-profundo lg:bg-fondo-papel lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Panel de marca */}
      <aside className="relative overflow-hidden bg-verde-profundo text-white px-6 sm:px-10 pt-[calc(env(safe-area-inset-top,0px)+22px)] pb-16 lg:pb-14 lg:pt-14 lg:px-14 lg:sticky lg:top-0 lg:h-[100dvh] flex flex-col">
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-verde-serenidad/35" />
        <div aria-hidden="true" className="absolute -left-20 bottom-[-9rem] w-72 h-72 rounded-full bg-mostaza-vital/15 lg:bottom-[-6rem]" />
        <div className="relative flex items-center justify-between">
          {esNativa ? logo : (
            <Link to="/" aria-label="IntegraMente en Casa, ir al inicio" className="no-underline">
              {logo}
            </Link>
          )}
        </div>

        <div className="relative mt-6 lg:mt-0 lg:flex-1 lg:flex lg:flex-col lg:justify-center lg:items-start grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 lg:gap-0">
          <GotasMarca tamano={104} className="order-2 lg:hidden" />
          <GotasMarca tamano={300} className="hidden lg:block lg:-ml-4 lg:mb-6" />
          <div className="order-1 min-w-0">
            <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.18em] text-[#cfe2e2]">IntegraMente en Casa</p>
            <h1 className="m-0 mt-2 font-serif font-normal text-[30px] sm:text-[36px] lg:text-[52px] leading-[1.05] text-balance">{titulo}</h1>
            <p className="m-0 mt-3 max-w-[30rem] text-[15px] lg:text-[17px] leading-relaxed text-[#e1ecec]">{bajada}</p>
          </div>
        </div>

        {/* Lo que se integra: las tres gotas, con nombre. */}
        <ul className="relative m-0 mt-8 p-0 list-none hidden sm:flex flex-wrap gap-2 lg:mt-10">
          {PARTES.map((p) => (
            <li key={p.texto} className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-2 text-[13.5px] font-semibold">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
              {p.texto}
            </li>
          ))}
        </ul>
      </aside>

      {/* El formulario: una hoja que sube en el celular, una tarjeta al lado en escritorio. */}
      <main className="hoja-sube relative -mt-8 lg:mt-0 rounded-t-[32px] lg:rounded-none bg-fondo-papel px-5 sm:px-8 pt-7 sm:pt-9 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] lg:px-14 lg:py-14 flex lg:items-center lg:justify-center min-h-[62dvh]">
        <div className="w-full max-w-[440px] mx-auto">
          <div aria-hidden="true" className="mx-auto mb-6 h-1.5 w-11 rounded-full bg-borde lg:hidden" />
          <div className="lg:bg-white lg:border lg:border-borde lg:rounded-[30px] lg:p-10 lg:shadow-elevada">{children}</div>
          {pie && <div className="mt-6">{pie}</div>}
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
