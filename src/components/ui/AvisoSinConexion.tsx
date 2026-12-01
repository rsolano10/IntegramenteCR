import { useEffect, useState } from "react";

// Sin señal: una franja discreta arriba que dice qué se puede hacer igual.
// En la app instalable se ve lo último que se cargó (queda guardado en el
// teléfono); registrar necesita conexión, así que se dice sin vueltas.
export function AvisoSinConexion() {
  const [enLinea, setEnLinea] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  if (enLinea) return null;
  return (
    <div role="status" className="aviso-sin-conexion fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none">
      <p className="m-0 max-w-md flex items-center gap-2.5 rounded-2xl bg-tinta text-white px-4 py-2.5 text-[14px] leading-snug shadow-elevada">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-mostaza-vital">
          <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M12 19h.01M3 3l18 18" />
        </svg>
        <span>Sin conexión. Ves lo último que se cargó; para registrar una actividad hace falta señal.</span>
      </p>
    </div>
  );
}
