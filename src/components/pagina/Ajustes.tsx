import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BotonVolver } from "../ui/BotonVolver";
import { useInicioCuenta } from "../../lib/cuenta";

// Páginas de la cuenta (Mi cuenta, Perfil de …, Contactanos, Mis datos y
// permisos…). Son pantallas de la app, no ventanas: título grande sobre el
// fondo papel, secciones con subtítulo y su contenido en tarjetas blancas
// agrupadas (como los ajustes del teléfono, con la tipografía y los colores
// de la marca). Sin pestañas: todo a la vista, de arriba abajo.

export function PaginaAjustes({ titulo, bajada, children }: { titulo: string; bajada?: ReactNode; children: ReactNode }) {
  const inicio = useInicioCuenta();
  return (
    <div className="im-in max-w-[680px] mx-auto px-5 pt-3 pb-24 sm:px-8 sm:pt-6 grid grid-cols-[minmax(0,1fr)]">
      <BotonVolver respaldo={inicio} />
      <header className="mt-2 lg:mt-3 mb-8">
        <h1 className="m-0 font-serif font-normal text-[32px] sm:text-[38px] leading-[1.1] text-tinta">{titulo}</h1>
        {bajada && <p className="m-0 mt-2 text-[17px] leading-relaxed text-tinta-suave max-w-[34em]">{bajada}</p>}
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10">{children}</div>
    </div>
  );
}

// Una sección de la página: subtítulo serif, una línea que la explica y su
// contenido.
export function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <h2 id={id} className="m-0 font-serif font-normal text-[24px] leading-tight text-tinta">
          {titulo}
        </h2>
        {descripcion && <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">{descripcion}</p>}
      </div>
      {children}
    </section>
  );
}

// Tarjeta blanca con filas separadas por una línea fina.
export function Grupo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-[22px] border border-borde divide-y divide-borde-suave overflow-hidden ${className}`}>{children}</div>;
}

// Un bloque con aire dentro de un Grupo (formularios, textos).
export function Bloque({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`px-5 py-5 sm:px-6 ${className}`}>{children}</div>;
}

// Una fila: título, detalle y, a la derecha, un valor o una acción. Con `to`
// es un enlace a otra pantalla (con su flecha).
export function Fila({ titulo, detalle, icono, lado, to, href }: { titulo: ReactNode; detalle?: ReactNode; icono?: ReactNode; lado?: ReactNode; to?: string; href?: string }) {
  const contenido = (
    <>
      {icono && (
        <span aria-hidden="true" className="w-11 h-11 shrink-0 rounded-full bg-verde-tenue text-verde-profundo inline-flex items-center justify-center">
          {icono}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold leading-snug text-tinta">{titulo}</span>
        {detalle && <span className="block mt-0.5 text-base leading-relaxed text-tinta-suave break-words">{detalle}</span>}
      </span>
      {lado && <span className="shrink-0">{lado}</span>}
      {(to || href) && (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-verde-serenidad">
          <path d="M7.5 4.5L13 10l-5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </>
  );
  const clase = "flex items-center gap-4 min-h-[68px] px-5 sm:px-6 py-4";
  if (to) return <Link to={to} className={`${clase} no-underline hover:bg-campo`}>{contenido}</Link>;
  if (href)
    return (
      <a href={href} className={`${clase} no-underline hover:bg-campo`}>
        {contenido}
      </a>
    );
  return <div className={clase}>{contenido}</div>;
}

// Fila con interruptor (toda la fila se puede tocar). `children`: una opción
// más que aparece debajo, dentro de la misma fila (fuera del label, para que
// tocarla no cambie el interruptor).
export function FilaInterruptor({ titulo, detalle, checked, disabled = false, onChange, children }: { titulo: string; detalle: ReactNode; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; children?: ReactNode }) {
  return (
    <div className="px-5 sm:px-6 py-4.5">
      <label className={`flex items-start justify-between gap-4 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
        <span className="min-w-0">
          <span className="block text-[17px] font-semibold leading-snug text-tinta">{titulo}</span>
          <span className="block mt-1 text-base leading-relaxed text-tinta-suave">{detalle}</span>
        </span>
        <span className="relative shrink-0 mt-0.5">
          <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
          <span className="block w-[52px] h-[30px] rounded-full bg-borde-campo peer-checked:bg-verde-profundo transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-verde-serenidad/60" />
          <span className="absolute top-[3px] left-[3px] w-6 h-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-[22px]" />
        </span>
      </label>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

// Campo de un formulario de la página.
export function Campo({ label, ayuda, error, children }: { label: string; ayuda?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="grid grid-cols-1 gap-2 text-base font-semibold text-tinta">
      {label}
      {children}
      {error ? (
        <span role="alert" className="text-base font-normal text-alerta-texto">
          {error}
        </span>
      ) : ayuda ? (
        <span className="text-base font-normal leading-relaxed text-tinta-suave">{ayuda}</span>
      ) : null}
    </label>
  );
}


// Barra de guardar: aparece abajo, pegada a la pantalla, solo cuando hay
// cambios (o para confirmar que se guardaron).
export function BarraGuardar({ estado, onGuardar }: { estado: { cambios: boolean; guardando: boolean; guardado: boolean; error: string }; onGuardar: () => void }) {
  const { cambios, guardando, guardado, error } = estado;
  if (!cambios && !guardado && !error) return null;
  return (
    <div className="sticky z-10 bottom-[calc(env(safe-area-inset-bottom)+12px)] -mt-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-tinta text-white pl-5 pr-2 py-2 shadow-[0_18px_40px_-18px_rgba(31,51,56,0.8)]">
        <p className="m-0 text-base min-w-0">{error ? <span className="text-mostaza-vital">{error}</span> : cambios ? "Tenés cambios sin guardar" : "✓ Cambios guardados"}</p>
        {cambios && (
          <button
            type="button"
            onClick={onGuardar}
            disabled={guardando}
            className="shrink-0 min-h-12 px-5 rounded-2xl border-0 bg-mostaza-vital text-tinta font-semibold text-base cursor-pointer disabled:opacity-60 font-sans"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        )}
      </div>
    </div>
  );
}
