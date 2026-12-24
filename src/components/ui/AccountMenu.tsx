import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFocoAtrapado } from "../../lib/useFocoAtrapado";
import { createPortal } from "react-dom";
import { menuItemClass } from "./RowMenu";

export type IconoMenu = "cuenta" | "persona" | "datos" | "contacto" | "salir" | "medico" | "acompanan" | "herramientas";

// Íconos de línea, del mismo trazo que la barra inferior.
const ICONOS: Record<IconoMenu, ReactNode> = {
  cuenta: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" />
    </>
  ),
  persona: <path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4C19 15.6 12 20 12 20Z" />,
  datos: (
    <>
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  contacto: <path d="M5 6h14v10H9l-4 3V6Z" />,
  // Una olla: lo práctico de la casa.
  herramientas: (
    <>
      <path d="M5 11h14v5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-5Z" />
      <path d="M3 11h18M10 7.5c-1-1.3 1-2 0-3.5M14 7.5c-1-1.3 1-2 0-3.5" />
    </>
  ),
  salir: (
    <>
      <path d="M14 5h4v14h-4" />
      <path d="M10 8l-4 4 4 4M6 12h9" />
    </>
  ),
  medico: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M12 9v6M9 12h6" />
    </>
  ),
  acompanan: (
    <>
      <circle cx="9" cy="9" r="3" />
      <circle cx="16.5" cy="10" r="2.5" />
      <path d="M3.5 19c.9-2.8 3-4.3 5.5-4.3s4.6 1.5 5.5 4.3M15 15c2.2 0 4 1.2 5 3.5" />
    </>
  ),
};

function Icono({ nombre }: { nombre: IconoMenu }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {ICONOS[nombre]}
    </svg>
  );
}

export interface AccountMenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
  /** Título del grupo: se muestra antes del primer ítem de cada grupo. */
  seccion?: string;
  /** En el celular el menú es una hoja desde abajo, con ícono en cada opción. */
  icono?: IconoMenu;
}

export function AccountMenu({
  initials,
  foto,
  name,
  subtitle,
  badge,
  items,
  etiqueta,
  cambio,
}: {
  initials: string;
  /** La foto que subió la persona; sin foto, las iniciales. */
  foto?: string | null;
  name: string;
  subtitle: string;
  /** Distintivo del rol (p. ej. «Administrador»): anillo mostaza en el avatar y etiqueta junto al nombre. */
  badge?: string;
  items: AccountMenuItem[];
  /** Si viene, el botón muestra solo el avatar y esta etiqueta (la familia: el nombre de la persona del programa). */
  etiqueta?: string;
  /** Cambiar de persona (familiar con varias): el encabezado del menú se vuelve un selector. */
  cambio?: { opciones: { id: string; texto: string }[]; onElegir: (id: string) => void; onNuevo?: () => void };
}) {
  const [open, setOpen] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const puedeCambiar = !!cambio && (cambio.opciones.length > 0 || !!cambio.onNuevo);
  // El menú abierto se comporta como ventana (WCAG 2.4.3): el foco entra,
  // Tab no se va a la pantalla de atrás y al cerrar vuelve al botón. En
  // celular es la hoja de abajo; desde 640 px, el desplegable.
  const hojaRef = useRef<HTMLDivElement>(null);
  const desplegableRef = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(false);
  useFocoAtrapado(hojaRef, open && !ancho);
  useFocoAtrapado(desplegableRef, open && ancho);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const contenido = (enHoja: boolean) => (
    <>
      {puedeCambiar ? (
        // Con varias personas: el encabezado cambia entre ellas.
        <div className="border-b border-borde-suave bg-campo">
          <button
            type="button"
            onClick={() => setCambiando((v) => !v)}
            aria-expanded={cambiando}
            className={`w-full block ${enHoja ? "px-5" : "px-4"} py-3.5 border-0 bg-transparent text-left cursor-pointer hover:bg-borde-suave/50 font-sans`}
          >
            <span className="flex items-center justify-between gap-2 text-base font-semibold text-tinta">
              <span className="min-w-0 truncate">{name}</span>
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`shrink-0 text-verde-profundo transition-transform ${cambiando ? "rotate-180" : ""}`}>
                <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="block text-base text-tinta-tenue">{subtitle}</span>
            <span className="sr-only">. {cambio!.opciones.length > 0 ? "Cambiar de persona" : "Inscribir a otra persona"}</span>
          </button>
          {cambiando && (
            <div className="grid pb-2">
              {cambio!.opciones.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setCambiando(false);
                    cambio!.onElegir(o.id);
                  }}
                  className="flex items-center gap-2.5 px-4 py-2 border-0 bg-transparent text-left text-base text-tinta cursor-pointer hover:bg-white font-sans"
                >
                  <span className="w-7 h-7 shrink-0 rounded-full bg-beige-serenidad text-base font-bold inline-flex items-center justify-center">{o.texto.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 truncate">Familiar de {o.texto}</span>
                </button>
              ))}
              {cambio!.onNuevo && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setCambiando(false);
                    cambio!.onNuevo!();
                  }}
                  className="flex items-center gap-2.5 px-4 py-2 border-0 bg-transparent text-left text-base font-semibold text-verde-profundo cursor-pointer hover:bg-white font-sans"
                >
                  <span className="w-7 h-7 shrink-0 rounded-full border-[1.5px] border-dashed border-verde-serenidad inline-flex items-center justify-center text-base">+</span>
                  Inscribir a otra persona
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className={`${enHoja ? "px-5" : "px-4"} py-3.5 border-b border-borde-suave bg-campo`}>
          <p className="m-0 text-base font-semibold text-tinta">{name}</p>
          <p className="m-0 text-base text-tinta-tenue">{subtitle}</p>
          {badge && (
            <p className="m-0 mt-2">
              <BadgeRol texto={badge} />
            </p>
          )}
        </div>
      )}
      <div className="grid py-1.5">
        {items.map((item, i) => (
          <div key={item.label} className="contents">
          {item.seccion && item.seccion !== items[i - 1]?.seccion && (
            <p className={`m-0 px-4 pb-1 text-[14px] font-semibold tracking-[0.12em] uppercase text-tinta-tenue ${i > 0 ? "pt-3 mt-1.5 border-t border-borde-suave" : "pt-1.5"}`}>{item.seccion}</p>
          )}
          {!item.seccion && items[i - 1]?.seccion && <span aria-hidden="true" className="block mt-1.5 mb-1 border-t border-borde-suave" />}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              item.onClick();
            }}
            className={
              enHoja
                ? `w-full flex items-center gap-3.5 text-left min-h-[52px] px-5 font-sans text-[16.5px] border-0 bg-transparent cursor-pointer active:bg-campo ${item.danger ? "text-alerta-texto font-semibold" : "text-tinta"}`
                : menuItemClass(item.danger)
            }
          >
            {enHoja && item.icono && <span className={item.danger ? "text-alerta-texto" : "text-verde-profundo"}><Icono nombre={item.icono} /></span>}
            {item.label}
          </button>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setAncho(window.matchMedia("(min-width: 640px)").matches);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tour="cuenta"
        className="flex items-center gap-2.5 pl-1 pr-2.5 sm:pr-3.5 py-1 rounded-full border-[1.5px] border-borde bg-white cursor-pointer hover:border-verde-serenidad"
      >
        <span
          className={`w-11 h-11 rounded-full text-white flex items-center justify-center font-serif font-bold text-base sm:text-base shrink-0 ${badge ? "bg-tinta" : "bg-verde-profundo"}`}
          style={badge ? { boxShadow: "0 0 0 2px #fff, 0 0 0 4px var(--color-mostaza-vital)" } : undefined}
          title={badge}
        >
          {foto ? <img src={foto} alt="" className="w-full h-full rounded-full object-cover" /> : initials}
        </span>
        {etiqueta ? (
          // El primer nombre en la computadora; en el celular, solo la foto
          // o las iniciales (la pantalla es chica).
          <span className="hidden sm:block max-w-[7.5rem] truncate text-base font-semibold text-tinta">{etiqueta}</span>
        ) : (
          <span className="hidden sm:block text-left leading-tight">
            <span className="block text-base font-semibold text-tinta">{name}</span>
            {badge ? <BadgeRol texto={badge} /> : <span className="block text-[14px] text-tinta-tenue">{subtitle}</span>}
          </span>
        )}
        <span className="sr-only">{etiqueta ? `${etiqueta}, ` : ""}tu cuenta</span>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" className="shrink-0 text-tinta-tenue">
          <path d="M3.5 5.5 7 9l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <>
          {/* Escritorio y tablet: el menú desplegable de siempre. */}
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
            className="hidden sm:block fixed inset-0 z-30 cursor-default border-none bg-transparent p-0"
          />
          <div
            ref={desplegableRef}
            role="dialog"
            aria-label="Tu cuenta"
            className="hidden sm:block absolute right-0 top-[calc(100%+8px)] z-40 w-64 bg-white border border-borde rounded-2xl shadow-elevada overflow-hidden"
          >
            {contenido(false)}
          </div>
          {/* Celular: una hoja que sube desde abajo, al alcance del pulgar.
              Va directo al body: el encabezado (con desenfoque) encerraría
              un elemento fijo en su franja. */}
          {createPortal(
            <div className="sm:hidden fixed inset-0 z-50">
              <button type="button" aria-label="Cerrar menú" onClick={() => setOpen(false)} className="absolute inset-0 border-none bg-tinta/40 p-0 cursor-default" />
              <div ref={hojaRef} role="dialog" aria-modal="true" aria-label="Tu cuenta" className="hoja-menu fixed bottom-0 inset-x-0 bg-white rounded-t-[28px] shadow-elevada overflow-hidden pb-3">
                <span aria-hidden="true" className="block mx-auto mt-2.5 mb-1 w-10 h-1.5 rounded-full bg-borde" />
                {contenido(true)}
              </div>
            </div>,
            document.body,
          )}
        </>
      )}
    </div>
  );
}

export function BadgeRol({ texto }: { texto: string }) {
  return (
    <span className="inline-flex items-center gap-1 mt-0.5 h-[18px] px-1.5 rounded-md bg-tinta text-mostaza-vital text-[14px] font-extrabold tracking-[0.06em] uppercase">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" />
      </svg>
      {texto}
    </span>
  );
}
