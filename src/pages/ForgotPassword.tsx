import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { AuthCard } from "../components/auth/AuthCard";
import { origenPublico } from "../lib/plataforma";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim()) return;
    setLoading(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${origenPublico()}/restablecer-contrasena`,
    });
    // Deliberately shown regardless of whether the email has an account —
    // Supabase already avoids leaking that either way, and the copy below
    // is worded to match ("si tiene una cuenta con nosotros...").
    setLoading(false);
    setSent(true);
  }

  return (
    <AuthCard titulo="Volvamos a entrar" bajada="Te mandamos un enlace para crear una contraseña nueva. Tus datos y tu programa siguen como estaban.">
      {!sent ? (
        <>
          <h2 className="font-serif font-normal text-[28px] leading-tight m-0 mb-2 text-tinta">¿Olvidaste tu contraseña?</h2>
          <p className="text-[15px] leading-relaxed text-tinta-suave m-0 mb-6">Escribí el correo con el que te registraste y te mandamos las instrucciones.</p>
          <div className="grid gap-4.5">
            <label className="grid gap-1.5">
              <span className="text-[14px] font-semibold text-tinta-suave">Correo electrónico</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && email.trim() && submit()}
                autoComplete="email"
                placeholder="nombre@correo.com"
                className="w-full min-h-14 px-4 rounded-2xl border-[1.5px] border-borde-campo bg-white font-sans text-[17px] text-tinta outline-none focus:border-verde-profundo focus:ring-4 focus:ring-verde-serenidad/15"
              />
            </label>
            <button
              type="button"
              onClick={submit}
              disabled={loading || !email.trim()}
              className="inline-flex items-center justify-center w-full min-h-14 rounded-full border-0 bg-verde-profundo text-white font-sans text-[17px] font-semibold cursor-pointer shadow-[0_14px_28px_-14px_rgba(63,106,112,0.95)] hover:bg-tinta disabled:opacity-60"
            >
              {loading ? "Enviando…" : "Enviar instrucciones"}
            </button>
          </div>
        </>
      ) : (
        <div className="text-center">
          <span aria-hidden="true" className="mx-auto mb-4 w-16 h-16 rounded-full bg-mostaza-vital/45 text-verde-profundo inline-flex items-center justify-center">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
            </svg>
          </span>
          <h2 className="font-serif font-normal text-[28px] leading-tight m-0 mb-2 text-tinta">Revisá tu correo</h2>
          <p className="text-[15.5px] leading-relaxed text-tinta-suave m-0">
            Si <strong className="text-tinta break-all">{email}</strong> tiene una cuenta con nosotros, le enviamos un enlace para crear una contraseña nueva. Puede tardar unos minutos.
          </p>
        </div>
      )}
      <Link to="/app/login" className="mt-6 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-verde-profundo no-underline hover:underline">
        <span aria-hidden="true">‹</span> Volver a iniciar sesión
      </Link>
    </AuthCard>
  );
}
