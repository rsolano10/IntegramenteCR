// En el área de Nutrición, el encabezado dice en qué área se está (el logo
// sobre el amarillo perdería su gota mostaza).
export function MarcaNutricion() {
  return (
    <span className="inline-flex items-center gap-2.5 text-tinta">
      <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-[22%_50%_50%_50%] bg-white">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 8.2c-1.6-1.5-6.5-1.6-6.5 4.2 0 4.3 2.6 7.6 4.6 7.6.9 0 1.2-.5 1.9-.5s1 .5 1.9.5c2 0 4.6-3.3 4.6-7.6 0-5.8-4.9-5.7-6.5-4.2Z" />
          <path d="M12 8.2c0-2.4 1.1-4 3.2-4.7" />
        </svg>
      </span>
      <span className="font-serif text-[23px] leading-none">Nutrición</span>
    </span>
  );
}
