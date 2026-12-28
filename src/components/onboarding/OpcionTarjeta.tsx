import type { ReactNode } from "react";

// Tarjeta grande y tocable para una opción (simple o múltiple).
export function OpcionTarjeta({
  activa,
  multiple,
  compacta,
  disabled,
  onClick,
  children,
}: {
  activa: boolean;
  multiple: boolean;
  compacta?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role={multiple ? "checkbox" : "radio"}
      aria-checked={activa}
      disabled={disabled}
      onClick={onClick}
      className={`group w-full text-left flex items-center gap-4 ${compacta ? "min-h-[54px] px-4 py-2.5 rounded-[16px]" : "min-h-[64px] px-5 py-4 rounded-[20px]"} border-2 font-sans text-[16.5px] leading-snug cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 disabled:opacity-45 disabled:cursor-default ${
        activa
          ? "im-pop border-verde-serenidad bg-verde-tenue text-tinta font-semibold shadow-[0_10px_24px_-16px_rgba(63,106,112,.7)]"
          : "border-borde bg-white text-tinta hover:border-verde-serenidad hover:shadow-[0_8px_20px_-16px_rgba(31,51,56,.5)]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`shrink-0 w-7 h-7 flex items-center justify-center border-2 transition-colors ${multiple ? "rounded-lg" : "rounded-full"} ${
          activa ? "bg-verde-profundo border-verde-profundo text-white" : "border-borde-campo bg-white group-hover:border-verde-serenidad"
        }`}
      >
        {activa && (
          <svg className="im-check w-4 h-4" viewBox="0 0 24 24" fill="none">
            <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="min-w-0">{children}</span>
    </button>
  );
}
