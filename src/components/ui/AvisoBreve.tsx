import { useEffect, useState } from "react";

// Un aviso breve arriba, que se va solo: confirma algo que pasó sin una
// pantalla extra (una actividad registrada, un aviso pospuesto). Se pide
// con avisoBreve() (src/lib/avisoBreve.ts).
export function AvisoBreve() {
  const [aviso, setAviso] = useState<{ texto: string; icono: "listo" | "reloj" } | null>(null);
  useEffect(() => {
    let t: number | undefined;
    const al = (e: Event) => {
      const d = (e as CustomEvent<{ texto: string; icono: "listo" | "reloj" }>).detail;
      if (!d?.texto) return;
      setAviso(d);
      window.clearTimeout(t);
      t = window.setTimeout(() => setAviso(null), 4500);
    };
    window.addEventListener("aviso:breve", al);
    return () => {
      window.removeEventListener("aviso:breve", al);
      window.clearTimeout(t);
    };
  }, []);
  if (!aviso) return null;
  return (
    <div role="status" className="aviso-sin-conexion fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none">
      <p className="m-0 max-w-md flex items-center gap-2.5 rounded-2xl bg-tinta text-white px-4 py-2.5 text-[15px] leading-snug shadow-elevada">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-mostaza-vital">
          {aviso.icono === "reloj" ? (
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </>
          ) : (
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          )}
        </svg>
        <span>{aviso.texto}</span>
      </p>
    </div>
  );
}
