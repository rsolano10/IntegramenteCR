import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BotonVolver } from "../ui/BotonVolver";
import { useInicioCuenta } from "../../lib/cuenta";

// Páginas de la cuenta (Mi cuenta, Perfil de …, Contactanos, Mis datos y
// permisos…). Son pantallas de la app, no ventanas: título grande sobre el
// fondo papel, secciones con subtítulo y su contenido en tarjetas blancas
// agrupadas (como los ajustes del teléfono, con la tipografía y los colores
// de la marca). Sin pestañas: todo a la vista, de arriba abajo.

// La forma de la marca: la gota del isotipo (un círculo con una esquina en
// punta, arriba a la izquierda). Se usa en avatares, íconos y marcas.
export const FORMA_GOTA = "rounded-[22%_50%_50%_50%]";

// Los tres tonos del isotipo: serenidad (el equipo), mostaza (la familia) y
// arena (la persona). Cada sección lleva uno: su gotita junto al subtítulo y
// los íconos de sus filas.
export type Tono = "serenidad" | "mostaza" | "arena";
const TONOS: Record<Tono, { marca: string; icono: string }> = {
  serenidad: { marca: "bg-verde-serenidad", icono: "bg-seccion-fria text-verde-profundo" },
  mostaza: { marca: "bg-mostaza-vital", icono: "bg-aviso text-aviso-texto" },
  arena: { marca: "bg-seccion-arena", icono: "bg-pastilla-fondo text-tinta-suave" },
};
const TonoSeccion = createContext<Tono>("serenidad");

export interface Dato {
  etiqueta: string;
  valor: ReactNode;
}

// Página de la cuenta. Arriba, la portada de la marca (la misma caja verde de
// Hoy, con las gotas del isotipo de fondo): una figura, el título y, si
// sirven, los datos de un vistazo. Debajo, las secciones.
export function PaginaAjustes({
  titulo,
  bajada,
  etiqueta,
  figura,
  datos,
  accion,
  children,
}: {
  titulo: string;
  bajada?: ReactNode;
  etiqueta?: string;
  figura?: ReactNode;
  datos?: (Dato | false | null | undefined)[];
  accion?: ReactNode;
  children: ReactNode;
}) {
  const inicio = useInicioCuenta();
  const visibles = (datos ?? []).filter((d): d is Dato => !!d);
  return (
    <div className="im-in max-w-[680px] mx-auto px-5 pt-3 pb-24 sm:px-8 sm:pt-6 grid grid-cols-[minmax(0,1fr)]">
      <BotonVolver respaldo={inicio} />
      <header
        className="relative overflow-hidden mt-3 mb-10 rounded-caja px-5 py-6 sm:px-7 sm:py-7 text-white shadow-media"
        style={{ backgroundImage: "linear-gradient(140deg, #4f7d83 0%, #3f6a70 55%, #2f5459 100%)" }}
      >
        <GotasFondo />
        <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
          {figura && <div className="shrink-0">{figura}</div>}
          <div className="min-w-0">
            {etiqueta && <p className="m-0 mb-1 text-base font-semibold text-[#e6f0f0]">{etiqueta}</p>}
            <h1 className="m-0 font-serif font-normal text-titulo sm:text-portada leading-[1.1] text-white break-words">{titulo}</h1>
            {bajada && <p className="m-0 mt-1.5 text-lectura leading-relaxed text-white/85 max-w-[34em]">{bajada}</p>}
          </div>
        </div>
        {visibles.length > 0 && (
          <dl className="relative m-0 mt-5 grid grid-cols-2 gap-2.5 sm:flex max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
            {visibles.map((d) => (
              <div key={d.etiqueta} className="rounded-fila bg-white/10 ring-1 ring-white/15 px-4 py-3 min-w-0 sm:flex-1">
                <dt className="text-base font-semibold text-[#e6f0f0]">{d.etiqueta}</dt>
                <dd className="m-0 mt-0.5 font-serif text-tarjeta leading-tight text-white break-words">{d.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        {accion && <div className="relative mt-5">{accion}</div>}
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-11">{children}</div>
    </div>
  );
}

// Las tres gotas del isotipo, grandes y suaves, en la esquina de la portada.
function GotasFondo() {
  const gota = "M0 0H50A50 50 0 1 1 0 50Z";
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 200 200" className="absolute -right-10 -top-12 w-[190px] h-[190px] sm:w-[230px] sm:h-[230px] opacity-[0.18] pointer-events-none">
      <g transform="rotate(-8 100 100)">
        <path d={gota} transform="translate(104 104) rotate(180) scale(0.92)" fill="#6a969c" />
        <path d={gota} transform="translate(116 104) rotate(-90) scale(0.66)" fill="#ebe6ce" />
        <path d={gota} transform="translate(96 116) rotate(90) scale(0.66)" fill="#f4d096" />
      </g>
    </svg>
  );
}

// Figura de la portada: una ilustración dentro de una gota translúcida.
export function FiguraGota({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className={`w-[72px] h-[72px] sm:w-20 sm:h-20 ${FORMA_GOTA} bg-white/12 ring-1 ring-white/20 inline-flex items-center justify-center`}>
      {children}
    </span>
  );
}

// Una sección de la página: subtítulo serif, una línea que la explica y su
// contenido.
export function Seccion({ titulo, descripcion, tono = "serenidad", children }: { titulo: string; descripcion?: ReactNode; tono?: Tono; children: ReactNode }) {
  const id = useId();
  return (
    <TonoSeccion.Provider value={tono}>
      <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className={`mt-[9px] w-3.5 h-3.5 shrink-0 ${FORMA_GOTA} ${TONOS[tono].marca}`} />
          <div className="min-w-0">
            <h2 id={id} className="m-0 font-serif font-normal text-seccion leading-tight text-tinta">
              {titulo}
            </h2>
            {descripcion && <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">{descripcion}</p>}
          </div>
        </div>
        {children}
      </section>
    </TonoSeccion.Provider>
  );
}

// Tarjeta blanca con filas separadas por una línea fina.
export function Grupo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-caja border border-borde divide-y divide-borde-suave overflow-hidden ${className}`}>{children}</div>;
}

// Un bloque con aire dentro de un Grupo (formularios, textos).
export function Bloque({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`px-5 py-5 sm:px-6 ${className}`}>{children}</div>;
}

// Una fila: título, detalle y, a la derecha, un valor o una acción. Con `to`
// es un enlace a otra pantalla (con su flecha).
export function Fila({ titulo, detalle, icono, lado, to, href, onClick }: { titulo: ReactNode; detalle?: ReactNode; icono?: ReactNode; lado?: ReactNode; to?: string; href?: string; onClick?: () => void }) {
  const tono = useContext(TonoSeccion);
  const contenido = (
    <>
      {icono && (
        <span aria-hidden="true" className={`w-11 h-11 shrink-0 ${FORMA_GOTA} ${TONOS[tono].icono} inline-flex items-center justify-center`}>
          {icono}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-lectura font-semibold leading-snug text-tinta">{titulo}</span>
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
  if (to) return <Link to={to} onClick={onClick} className={`${clase} no-underline hover:bg-campo`}>{contenido}</Link>;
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
      <label className={`block ${disabled ? "opacity-60" : "cursor-pointer"}`}>
        <span className="flex items-start justify-between gap-4">
          <span className="min-w-0 text-lectura font-semibold leading-snug text-tinta">{titulo}</span>
          <span className="relative shrink-0">
            <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
            <span className="block w-[52px] h-[30px] rounded-full bg-borde-control peer-checked:bg-verde-profundo transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-verde-serenidad/60" />
            <span className="absolute top-[3px] left-[3px] w-6 h-6 rounded-full bg-white shadow transition-transform peer-checked:translate-x-[22px]" />
          </span>
        </span>
        <span className="block mt-1 text-base leading-relaxed text-tinta-suave">{detalle}</span>
      </label>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

// El texto legal de un permiso, a un toque: arriba va su resumen.
export function TextoCompleto({ de, texto }: { de: string; texto: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="-mt-3 -mb-2.5">
      <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className="min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
        {abierto ? "Ocultar el texto completo" : "Leer el texto completo"}
        <span className="sr-only">: {de}</span>
      </button>
      {abierto && <p className="m-0 mt-1 mb-2.5 rounded-campo border border-borde bg-campo px-4 py-3.5 text-base leading-relaxed text-tinta">{texto}</p>}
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
      <div className="flex items-center justify-between gap-3 rounded-fila bg-tinta text-white pl-5 pr-2 py-2 shadow-alta">
        <p className="m-0 text-base min-w-0">{error ? <span className="text-mostaza-vital">{error}</span> : cambios ? "Tenés cambios sin guardar" : "✓ Cambios guardados"}</p>
        {cambios && (
          <button
            type="button"
            onClick={onGuardar}
            disabled={guardando}
            className="shrink-0 min-h-12 px-5 rounded-fila border-0 bg-mostaza-vital text-tinta font-semibold text-base cursor-pointer disabled:opacity-60 font-sans"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        )}
      </div>
    </div>
  );
}
