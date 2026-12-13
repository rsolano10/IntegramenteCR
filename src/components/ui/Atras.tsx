// «Atrás», el mismo en toda la app: una palabra y el mismo ícono (‹). A
// dónde lleva, si hace falta decirlo, va en la etiqueta accesible
// (etiquetaAtras), no en el texto visible.
export function IconoAtras({ className = "" }: { className?: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function Atras() {
  return (
    <>
      <IconoAtras />
      <span>Atrás</span>
    </>
  );
}
