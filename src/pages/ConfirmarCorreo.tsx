import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";
import { esNativa } from "../lib/plataforma";
import { useEmailLinkVerification } from "../lib/useEmailLinkVerification";
import { authErrorMessage, confirmEmailRedirect, emailIssue, PENDING_SIGNUP_EMAIL_KEY } from "../lib/authErrors";
import { AuthCard } from "../components/auth/AuthCard";
import { Button } from "../components/ui/Button";
import { FormField } from "../components/ui/FormField";

// Landing page for the "Confirmar mi correo" button in the signup email.
// The link itself proves who the person is — so instead of a login form
// asking for an email and password they just typed minutes ago, this page
// verifies the token, signs them in, and hands off to RouteGuard, which
// sends a brand-new account straight into the questionnaire (Fase 1.6: sin
// pantallas intermedias; el consentimiento está en la primera pantalla del
// cuestionario).
// La cuenta se creó en la app, pero el teléfono abrió el enlace en el
// navegador (por ejemplo, el navegador interno del correo). En Android se
// ofrece volver a la app con el mismo enlace, sin gastarlo acá: el enlace
// sirve una sola vez. Si la app no está, Android vuelve a esta página y
// sigue en el navegador.
const ANDROID_APP = "integramente.en.casa";
function enlaceALaApp(): string {
  const { host, pathname, search } = window.location;
  const volver = new URL(window.location.href);
  volver.searchParams.set("navegador", "1");
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=${ANDROID_APP};S.browser_fallback_url=${encodeURIComponent(volver.toString())};end`;
}

export function ConfirmarCorreo({ desdeApp = false }: { desdeApp?: boolean }) {
  const [enNavegador, setEnNavegador] = useState(() => new URLSearchParams(window.location.search).has("navegador"));
  const enAndroidWeb = !esNativa && /Android/i.test(navigator.userAgent);
  if (desdeApp && enAndroidWeb && !enNavegador && new URLSearchParams(window.location.search).has("token_hash")) {
    return (
      <AuthCard>
        <h1 className="font-serif font-normal text-[28px] leading-tight m-0 mb-3">Seguí en la app</h1>
        <p className="text-base leading-relaxed text-tinta-suave m-0 mb-6">
          Creaste tu cuenta en la app IntegraMente. Abrila para confirmar tu correo y seguir donde quedaste.
        </p>
        <div className="grid gap-3">
          <Button variant="principal" fullWidth onClick={() => window.location.assign(enlaceALaApp())}>
            Abrir la app
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setEnNavegador(true)}>
            Seguir en el navegador
          </Button>
        </div>
      </AuthCard>
    );
  }
  return <Confirmando />;
}

function Confirmando() {
  const navigate = useNavigate();
  const link = useEmailLinkVerification();
  const session = useSession();
  const signedIn = link.status === "ok" && session.status === "authed";

  useEffect(() => {
    if (signedIn) navigate("/app/login", { replace: true });
  }, [signedIn, navigate]);

  if (signedIn || link.status === "verifying" || (link.status === "ok" && session.status === "loading")) {
    return (
      <AuthCard>
        <div className="py-6 text-center">
          <span className="inline-block w-8 h-8 rounded-full border-[3px] border-beige-serenidad border-t-verde-serenidad motion-safe:animate-spin mb-4" />
          <p className="m-0 text-[16px] text-tinta-suave">{signedIn ? "¡Listo! Abriendo tu evaluación…" : "Confirmando tu correo…"}</p>
        </div>
      </AuthCard>
    );
  }

  return <EnlaceInvalido expired={link.status === "invalid" && link.expired} />;
}

function EnlaceInvalido({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(PENDING_SIGNUP_EMAIL_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const emailError = emailIssue(email);

  async function resend() {
    setTouched(true);
    if (emailError) return;
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: confirmEmailRedirect() } });
    setLoading(false);
    setMsg(
      error
        ? { ok: false, text: authErrorMessage(error, "No pudimos reenviarlo. Probá de nuevo en un minuto.") }
        : { ok: true, text: `Listo: te enviamos un enlace nuevo a ${email.trim()}.` },
    );
  }

  return (
    <AuthCard>
      <h1 className="font-serif font-normal text-[28px] sm:text-[32px] leading-tight m-0 mb-3">
        {expired ? "Este enlace ya se usó o venció" : "Este enlace no es válido"}
      </h1>
      <p className="text-base leading-relaxed text-tinta-suave m-0 mb-6">
        Si ya habías confirmado tu correo, simplemente iniciá sesión. Si no, te mandamos un enlace nuevo: solo funciona una vez y vence
        en una hora.
      </p>
      <div className="grid gap-4">
        <FormField
          label="Tu correo"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => email.trim() && setTouched(true)}
          error={touched ? (emailError ?? undefined) : undefined}
          placeholder="nombre@correo.com"
        />
        <Button variant="principal" fullWidth onClick={resend} disabled={loading}>
          {loading ? "Enviando…" : "Enviarme un enlace nuevo"}
        </Button>
        {msg && <p className={`m-0 text-[14px] ${msg.ok ? "text-semaforo-verde-texto" : "text-alerta-texto"}`}>{msg.text}</p>}
        <Link to="/ingresar" className="text-[15px] text-verde-profundo justify-self-start">
          Ya confirmé, iniciar sesión
        </Link>
      </div>
    </AuthCard>
  );
}
