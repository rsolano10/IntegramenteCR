import { useId, type InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function FormField({ label, error, className = "", ...rest }: Props) {
  const id = useId();
  return (
    <label className="grid grid-cols-1 gap-2 text-base font-semibold text-tinta-suave">
      {label}
      <input
        className={`w-full min-w-0 min-h-[52px] px-4 rounded-xl border-[1.5px] font-sans text-[17px] text-tinta bg-campo ${
          error ? "border-semaforo-rojo bg-alerta" : "border-borde-control focus:border-verde-profundo"
        } ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...rest}
      />
      {error && (
        <span id={`${id}-error`} className="text-base font-normal text-alerta-texto">
          {error}
        </span>
      )}
    </label>
  );
}
