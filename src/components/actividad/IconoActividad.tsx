import { imagenDeCategoria, type ResourceModulo } from "../../lib/modulos";

// La imagen de una actividad es la de su categoría (Atención y memoria,
// Gerontogimnasia, Movimiento…): la misma en Hoy, en Mi semana, en el
// tablero y en la portada de la sesión. Son ilustraciones propias con la
// línea gráfica de IntegraMente (las gotas del isotipo y su paleta), en
// public/categorias, generadas con scripts/categorias/generar.py.

export function IconoActividad({
  modulo,
  lado,
  apagado = false,
  redondez,
  juego = false,
  className = "",
}: {
  modulo: ResourceModulo | null | undefined;
  // Un juego en pantalla (extras.modo «interactiva»): su propia imagen de
  // baldosas, para reconocerlo de un vistazo entre las demás actividades.
  juego?: boolean;
  // Tamaño en px.
  lado: number;
  // Ya registrada: un poco más tenue, sin perder la imagen.
  apagado?: boolean;
  redondez?: number;
  className?: string;
}) {
  return (
    <img
      src={juego ? "/categorias/juego.svg" : imagenDeCategoria(modulo)}
      alt=""
      aria-hidden="true"
      width={lado}
      height={lado}
      draggable={false}
      className={`shrink-0 select-none shadow-[0_8px_18px_-12px_rgba(31,51,56,0.55)] ${apagado ? "saturate-[0.6] opacity-80" : ""} ${className}`}
      style={{ width: lado, height: lado, borderRadius: redondez ?? Math.round(lado * 0.28) }}
    />
  );
}
