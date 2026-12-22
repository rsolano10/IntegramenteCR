import { esMovimiento } from "../../lib/movimiento/simon/def";
import { PortadaSimon } from "../actividades/movimiento/PortadaSimon";
import type { ReactNode } from "react";
import { ClockIcon, MediaKindIcon, RepeatIcon } from "./Icons";
import { ModuloIcon } from "./ModuloIcon";
import {
  moduloLabel,
  moduloTheme,
  nivelCognitivoShort,
  nivelMotorClass,
  nivelMotorLabel,
  resourceUrl,
  tipoLabel,
  type MediaResource,
} from "../../lib/mediaResources";
import { esInteractivo } from "../../lib/clasificarNumeros";

const tagClass = "inline-flex items-center px-2 py-0.5 rounded-full bg-beige-serenidad text-tinta text-[14px] font-semibold";

// Shared visual for "one resource" — used by the clinic's own library
// (Biblioteca.tsx, with a RowMenu of actions) and the family's read-only
// catalog (familiar/Actividades.tsx, with onClick instead) so the same
// content doesn't read as two different products depending on who's
// looking at it. `actions` and `onClick` are both optional and mutually
// exclusive in practice — a card never needs both at once.
export function ResourceCard({
  resource: r,
  actions,
  onClick,
}: {
  resource: MediaResource;
  actions?: ReactNode;
  onClick?: () => void;
}) {
  const url = resourceUrl(r);
  // Los videos muestran su miniatura real (el póster), no solo el color del módulo.
  const poster = r.poster_path ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/media-resources/${r.poster_path}` : null;
  const imagen = r.media_kind === "imagen" && url ? url : poster;
  const hasImage = !!imagen;
  const theme = moduloTheme[r.modulo];
  const conCamara = esMovimiento(r.extras);

  return (
    <div
      // Con el mouse se toca toda la tarjeta; con teclado y lector, el título
      // es el botón (sin botones anidados: el menú ⋯ queda aparte).
      onClick={onClick}
      className={`group relative flex flex-col rounded-[22px] border overflow-hidden transition-all duration-200 ${
        r.activo ? "border-borde bg-white" : "border-borde-suave bg-campo/60 opacity-70"
      } ${onClick ? "cursor-pointer hover:-translate-y-[3px] hover:shadow-elevada" : "hover:shadow-[0_20px_44px_-32px_rgba(31,51,56,0.5)]"}`}
    >
      <div
        className="relative h-32 shrink-0 overflow-hidden"
        style={hasImage ? undefined : { backgroundImage: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}
      >
        {conCamara ? (
          <div className="absolute inset-0 [&>div]:h-full [&>div]:rounded-none [&_svg]:h-full [&_svg]:w-full [&_svg]:object-cover">
            <PortadaSimon conEtiqueta={false} />
          </div>
        ) : hasImage ? (
          <img
            src={imagen!}
            alt={r.titulo}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <ModuloIcon
            modulo={r.modulo}
            className="absolute -right-3 -bottom-5 w-24 h-24 text-white opacity-20 rotate-[-6deg]"
          />
        )}

        <span
          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full text-white text-[14px] font-semibold uppercase tracking-[0.04em] backdrop-blur-sm ${theme.chip}`}
        >
          <ModuloIcon modulo={r.modulo} className="w-3 h-3 text-white" />
          {moduloLabel[r.modulo]}
        </span>

        {/* Movimiento con cámara (Simón dice). */}
        {conCamara && (
          <span className="absolute top-[38px] left-2.5 inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full bg-white/90 text-tinta text-[14px] font-semibold uppercase tracking-[0.04em] backdrop-blur-sm">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 8a2 2 0 0 1 2-2h2.5l1.5-2h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <circle cx="12" cy="12.5" r="3.5" />
            </svg>
            Con cámara
          </span>
        )}
        {/* Actividad con juego en pantalla: mismo estilo que el módulo, más sutil. */}
        {esInteractivo(r.extras) && (
          <span className="absolute top-[38px] left-2.5 inline-flex items-center gap-1 pl-1.5 pr-2.5 py-1 rounded-full bg-white/85 text-tinta text-[14px] font-semibold uppercase tracking-[0.04em] backdrop-blur-sm">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.6-2.2L4.2 15.6a1.5 1.5 0 0 1 2.3-1.9L9 16" />
            </svg>
            Juego
          </span>
        )}

        {actions ? (
          <div
            className="absolute top-2 right-2 rounded-full bg-white/90 shadow-sm backdrop-blur-sm"
            onClick={(e) => e.stopPropagation()}
          >
            {actions}
          </div>
        ) : (
          r.codigo && (
            <span className="absolute top-2.5 right-2.5 px-2 py-1 rounded-full bg-tinta/50 text-white text-[14px] font-mono tracking-wide backdrop-blur-sm">
              {r.codigo}
            </span>
          )
        )}

        {!hasImage && r.media_kind && (
          <span className="absolute bottom-2.5 left-2.5 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-tinta shadow-sm">
            <MediaKindIcon kind={r.media_kind} className="w-4 h-4" />
          </span>
        )}

        {!r.activo && (
          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-tinta/70 text-white text-[14px] font-semibold backdrop-blur-sm">
            Inactivo
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5 p-4 flex-1">
        <p className="m-0 text-[14px] uppercase tracking-[0.08em] text-tinta-tenue font-semibold">{tipoLabel[r.tipo]}</p>
        <h3 className="m-0 font-serif font-normal text-[18px] leading-snug text-tinta line-clamp-2">
          {onClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="text-left bg-transparent border-0 p-0 m-0 font-[inherit] text-[inherit] leading-[inherit] cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verde-profundo"
            >
              {r.titulo}
            </button>
          ) : (
            r.titulo
          )}
        </h3>
        {r.detalle && <p className="m-0 text-base text-tinta-suave leading-snug line-clamp-2">{r.detalle}</p>}

        <div className="flex flex-wrap items-center gap-1.5 mt-auto pt-2.5">
          {(r.niveles_motores ?? []).map((nm) => (
            <span key={nm} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[14px] font-semibold ${nivelMotorClass[nm]}`}>
              {nivelMotorLabel[nm]}
            </span>
          ))}
          {(r.niveles_cognitivos ?? []).slice(0, 2).map((nc) => (
            <span key={nc} className={tagClass}>
              {nivelCognitivoShort[nc]}
            </span>
          ))}
        </div>

        {(r.duracion || r.frecuencia) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-borde-suave text-base text-tinta-tenue">
            {r.duracion && (
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="text-verde-serenidad" />
                {r.duracion}
              </span>
            )}
            {r.frecuencia && (
              <span className="inline-flex items-center gap-1">
                <RepeatIcon className="text-verde-serenidad" />
                {r.frecuencia}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
