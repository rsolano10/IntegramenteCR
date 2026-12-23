import { useState } from "react";
import { esNativa } from "../../lib/plataforma";
import { ingresarCon, proveedoresDisponibles, type Proveedor } from "../../lib/ingresoSocial";

// «Continuar con Apple / Google», arriba del formulario de correo. Sirve
// igual para entrar y para crear cuenta: si la cuenta no existe, se crea.
// Los colores y logos siguen las reglas de marca de Apple y de Google.
export function IngresoSocial({ para, onEntro, onError }: { para?: string; onEntro: () => void; onError: (m: string) => void }) {
  const [cargando, setCargando] = useState<Proveedor | null>(null);
  const proveedores = proveedoresDisponibles();

  async function entrar(p: Proveedor) {
    if (cargando) return;
    onError("");
    setCargando(p);
    const error = await ingresarCon(p, para);
    // En la web, sin error el navegador ya se va a Google: el botón sigue cargando.
    if (error || esNativa) setCargando(null);
    if (error) onError(error);
    else if (esNativa) onEntro();
  }

  return (
    <div className="grid gap-3">
      {proveedores.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => entrar(p)}
          disabled={!!cargando}
          className={`inline-flex items-center justify-center gap-2.5 w-full min-h-14 rounded-full font-sans text-[17px] font-semibold cursor-pointer transition-colors disabled:opacity-70 ${
            p === "apple" ? "border-0 bg-black text-white hover:bg-[#222]" : "border-[1.5px] border-borde bg-white text-tinta hover:border-verde-serenidad"
          }`}
        >
          {cargando === p ? (
            <span aria-hidden="true" className={`w-5 h-5 rounded-full border-2 motion-safe:animate-spin ${p === "apple" ? "border-white/40 border-t-white" : "border-borde border-t-verde-profundo"}`} />
          ) : p === "apple" ? (
            <LogoApple />
          ) : (
            <LogoGoogle />
          )}
          {p === "apple" ? "Continuar con Apple" : "Continuar con Google"}
        </button>
      ))}
      <div className="flex items-center gap-3 my-1 text-[13.5px] text-tinta-tenue" aria-hidden="true">
        <span className="h-px flex-1 bg-borde" />o con tu correo<span className="h-px flex-1 bg-borde" />
      </div>
    </div>
  );
}

function LogoGoogle() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function LogoApple() {
  return (
    <svg width="18" height="20" viewBox="0 0 814 1000" fill="currentColor" aria-hidden="true">
      <path d="M788 341c-6 4-108 62-108 190 0 148 130 200 134 202-1 3-21 72-69 142-43 62-88 124-156 124s-86-40-165-40c-77 0-104 41-166 41s-106-58-156-128C44 790 0 671 0 557c0-182 118-279 235-279 62 0 114 41 153 41 37 0 95-43 166-43 27 0 124 2 188 65zM554 160c29-35 50-83 50-131 0-7-1-14-2-19-48 2-104 32-138 72-27 31-52 79-52 128 0 7 1 15 2 17 3 1 8 1 13 1 43 0 97-29 127-68z" />
    </svg>
  );
}
