import { useEffect, useState } from "react";

// «En 30 min» en un aviso del teléfono: la app se abre un momento y lo
// confirma con la hora, para que quede claro que el aviso vuelve.
export function AvisoPospuesto() {
  const [hora, setHora] = useState<string | null>(null);
  useEffect(() => {
    let t: number | undefined;
    const al = (e: Event) => {
      setHora((e as CustomEvent<{ hora: string }>).detail?.hora ?? null);
      window.clearTimeout(t);
      t = window.setTimeout(() => setHora(null), 5000);
    };
    window.addEventListener("avisos:pospuesto", al);
    return () => {
      window.removeEventListener("avisos:pospuesto", al);
      window.clearTimeout(t);
    };
  }, []);
  if (!hora) return null;
  return (
    <div role="status" className="aviso-sin-conexion fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none">
      <p className="m-0 max-w-md flex items-center gap-2.5 rounded-2xl bg-tinta text-white px-4 py-2.5 text-[14px] leading-snug shadow-elevada">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-mostaza-vital">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <span>Listo. Te avisamos de nuevo a las {hora}.</span>
      </p>
    </div>
  );
}
