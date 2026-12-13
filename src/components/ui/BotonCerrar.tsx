// El botón para cerrar una hoja o ventana, el mismo en todas: 48 × 48 px,
// círculo blanco con borde visible (borde-control, 3:1 o más contra el
// blanco de la hoja) y una X gruesa en tinta.
export function BotonCerrar({ onClick, etiqueta = "Cerrar", className = "" }: { onClick: () => void; etiqueta?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className={`shrink-0 w-12 h-12 inline-flex items-center justify-center rounded-full border-2 border-borde-control bg-white text-tinta cursor-pointer transition-colors hover:bg-campo hover:border-tinta-suave focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-verde-profundo ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </button>
  );
}
