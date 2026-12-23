import { useState, useId } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppStore } from "../../lib/store";
import { supabase } from "../../lib/supabase";
import {
  authErrorMessage,
  confirmEmailRedirect,
  emailIssue,
  isUnconfirmedEmailError,
  PENDING_SIGNUP_EMAIL_KEY,
} from "../../lib/authErrors";
import { passwordIssue } from "../../lib/useChangePassword";
import { PasswordRequirements } from "../ui/PasswordRequirements";
import { PasswordInput } from "../ui/PasswordInput";
import { WhatsAppIcon } from "../ui/WhatsAppIcon";
import { IngresoSocial } from "./IngresoSocial";
import { whatsappHome } from "../../lib/landingContenido";

// The login/signup form — lifted out of Landing.tsx so it can render both
// inline on desktop (scrolled to from the hero CTAs) and as the sole
// content of a dedicated full-page route on mobile (see Ingresar.tsx).
// Not to be confused with AuthCard.tsx, the generic auth-page shell used by
// CompletarCuenta/ResetPassword — different component, same-sounding name.
// `defaultPara` llega de los botones "Empezar para…" del home: deja la
// modalidad elegida en el formulario (se puede cambiar) y viaja en los
// metadatos de la cuenta para que el cuestionario arranque con esa
// respuesta marcada (ver OnboardingStep.tsx). Sin él no se pregunta acá.
export type ParaQuien = "ser-querido" | "mi";

export function LoginSignupCard({
  defaultMode = "login",
  defaultPara,
  onModo,
}: {
  defaultMode?: "login" | "register";
  defaultPara?: ParaQuien;
  // Para que la pantalla cambie su titular al pasar a «Crear cuenta».
  onModo?: (m: "login" | "register") => void;
}) {
  const navigate = useNavigate();
  const email = useAppStore((s) => s.email);
  const setEmail = useAppStore((s) => s.setEmail);
  const authError = useAppStore((s) => s.authError);
  const setAuthError = useAppStore((s) => s.setAuthError);
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [nombre, setNombre] = useState("");
  const [para, setPara] = useState<ParaQuien | undefined>(defaultPara);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [signupSent, setSignupSent] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const isRegister = mode === "register";

  function switchMode(next: "login" | "register") {
    setMode(next);
    onModo?.(next);
    // Al cambiar de pestaña, los campos vuelven a estar sin tocar.
    setTouched({});
    setAuthError("");
    setSignupSent(false);
    setUnconfirmed(false);
    setResendMsg("");
  }

  // Errors only show once a field has been left with something written in
  // it (or on submit) — nobody wants to be told their email is invalid while
  // still typing it, nor that it's missing before writing anything. The
  // password checklist is the exception: it's guidance, not an error, so it
  // updates live from the first keystroke.
  const [touched, setTouched] = useState<{ nombre?: boolean; email?: boolean; password?: boolean }>({});
  const nombreError = !nombre.trim() ? "Escribí tu nombre." : nombre.trim().length < 3 ? "Escribí tu nombre completo." : null;
  const emailError = emailIssue(email);
  const passwordError = isRegister ? passwordIssue(password) : !password ? "Escribí tu contraseña." : null;
  const formValid = !emailError && !passwordError && (!isRegister || !nombreError);

  async function submit() {
    setAuthError("");
    setUnconfirmed(false);
    setResendMsg("");
    setTouched({ nombre: true, email: true, password: true });
    if (!formValid) return;
    if (isRegister) {
      setLoading(true);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { role: "familiar", nombre: nombre.trim(), ...(para && { para }) }, emailRedirectTo: confirmEmailRedirect() },
      });
      setLoading(false);
      if (error) {
        setAuthError(authErrorMessage(error, "No pudimos crear la cuenta. Intentá de nuevo en un momento."));
        return;
      }
      // With email confirmations on, Supabase answers a signup for an
      // already-confirmed address with a "success" whose user has no
      // identities (so the response can't be used to probe for accounts) —
      // that's the only signal that this person should log in instead.
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        setAuthError("Ese correo ya tiene una cuenta. Iniciá sesión en vez de crear una nueva.");
        return;
      }
      try {
        localStorage.setItem(PENDING_SIGNUP_EMAIL_KEY, email.trim());
      } catch {
        // only used to prefill a resend later — fine to lose
      }
      setSignupSent(true);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.session) {
      setLoading(false);
      if (isUnconfirmedEmailError(error)) {
        setUnconfirmed(true);
        setAuthError("Todavía no confirmaste tu correo: revisá tu bandeja de entrada.");
      } else {
        setAuthError(authErrorMessage(error, "No pudimos iniciar sesión: revisá tu correo y contraseña."));
      }
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.session.user.id)
      .single();
    setLoading(false);
    if (profileError || !profile) {
      setAuthError("No pudimos cargar tu cuenta. Intentá de nuevo.");
      return;
    }
    // RouteGuard (src/App.tsx) is the one place that knows whether this
    // account still needs onboarding/re-registration before going to its
    // normal role home — see Login.tsx for the same fix and why.
    navigate("/app/login");
  }

  async function resendSignup() {
    setResendMsg("");
    setResendLoading(true);
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: confirmEmailRedirect() } });
    setResendLoading(false);
    setResendMsg(error ? authErrorMessage(error, "No pudimos reenviarlo. Probá de nuevo en un minuto.") : "Te reenviamos el correo de confirmación.");
  }

  return (
    <>
      {/* Iniciar sesión / Crear cuenta: un indicador que se desliza. */}
      <div role="tablist" aria-label="Acceso" className="relative grid grid-cols-2 p-1 mb-5 lg:mb-7 rounded-full bg-white border border-borde shadow-[0_6px_18px_-14px_rgba(31,51,56,0.5)]">
        <span
          aria-hidden="true"
          className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-verde-profundo shadow-[0_8px_18px_-10px_rgba(63,106,112,0.9)] transition-transform duration-300 ease-out ${isRegister ? "translate-x-full" : "translate-x-0"}`}
        />
        {(["login", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`relative z-[1] min-h-11 rounded-full border-0 bg-transparent font-sans text-[15px] font-semibold cursor-pointer transition-colors duration-300 ${mode === m ? "text-white" : "text-tinta-suave hover:text-tinta"}`}
          >
            {m === "login" ? "Iniciar sesión" : "Crear cuenta"}
          </button>
        ))}
      </div>

      {isRegister && signupSent ? (
        <div className="text-center">
          <span aria-hidden="true" className="mx-auto mb-4 w-16 h-16 rounded-full bg-mostaza-vital/45 text-verde-profundo inline-flex items-center justify-center">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
            </svg>
          </span>
          <h1 className="font-serif font-normal text-[28px] leading-tight m-0 mb-2 text-tinta">Revisá tu correo</h1>
          <p className="m-0 mb-5 text-[15.5px] leading-relaxed text-tinta-suave">
            Te mandamos un enlace a <strong className="text-tinta break-all">{email}</strong>. Tocalo para activar tu cuenta y empezar.
          </p>
          <button
            type="button"
            onClick={resendSignup}
            disabled={resendLoading}
            className="inline-flex items-center justify-center min-h-11 px-5 rounded-full border-[1.5px] border-borde bg-white text-[14.5px] font-semibold text-verde-profundo cursor-pointer hover:border-verde-serenidad disabled:opacity-60 font-sans"
          >
            {resendLoading ? "Reenviando…" : "Reenviar el correo"}
          </button>
          {resendMsg && <p className="m-0 mt-2 text-[13px] text-tinta-tenue">{resendMsg}</p>}
          <p className="m-0 mt-6 pt-5 border-t border-borde-suave text-[13.5px] leading-relaxed text-tinta-tenue">
            ¿No te llega? Revisá la carpeta de correo no deseado o escribinos a <span className="text-verde-profundo font-semibold">programas.integramente@gmail.com</span>.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 lg:mb-6">
            <h1 className="m-0 font-serif font-normal text-[26px] lg:text-[28px] leading-tight text-tinta">{isRegister ? "Creá tu cuenta" : "Entrá a tu cuenta"}</h1>
            {/* En el celular y la app, directo al formulario. */}
            <p className="hidden lg:block m-0 mt-1.5 text-[15px] leading-relaxed text-tinta-suave">
              {isRegister ? "En un minuto: después te hacemos unas preguntas para armar el plan." : "Con Google o con el correo y la contraseña que usaste al registrarte."}
            </p>
          </div>

          <div className="grid gap-4 lg:gap-4.5">
            {isRegister && para && (
              <div className="grid gap-2">
                <span className="text-[14px] font-semibold text-tinta-suave">¿Para quién es la cuenta?</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { v: "ser-querido", t: "Acompaño a un ser querido", d: "M16 21v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" },
                      { v: "mi", t: "Para mí", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.8-3.8 4-6 8-6s7.2 2.2 8 6" },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      aria-pressed={para === o.v}
                      onClick={() => setPara(o.v)}
                      className={`text-left rounded-2xl border-[1.5px] px-3.5 py-3 grid gap-1.5 cursor-pointer font-sans transition-colors ${
                        para === o.v ? "border-verde-profundo bg-verde-tenue" : "border-borde bg-white hover:border-verde-serenidad"
                      }`}
                    >
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-verde-profundo" aria-hidden="true">
                        <path d={o.d} />
                      </svg>
                      <span className="text-[14px] font-semibold leading-snug text-tinta">{o.t}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <IngresoSocial para={isRegister ? para : undefined} onEntro={() => navigate("/app/login")} onError={setAuthError} />
            {isRegister && (
              <Campo
                etiqueta="Tu nombre completo"
                icono="persona"
                type="text"
                autoComplete="name"
                value={nombre}
                onChange={setNombre}
                onBlur={() => nombre.trim() && setTouched((t) => ({ ...t, nombre: true }))}
                error={touched.nombre ? nombreError : null}
                placeholder="Nombre y apellido"
              />
            )}
            <Campo
              etiqueta="Correo electrónico"
              icono="correo"
              type="email"
              autoComplete="email"
              value={email}
              onChange={setEmail}
              onBlur={() => email.trim() && setTouched((t) => ({ ...t, email: true }))}
              error={touched.email ? emailError : null}
              placeholder="nombre@correo.com"
            />
            <label className="grid gap-1.5">
              <span className="text-[14px] font-semibold text-tinta-suave">Contraseña</span>
              <span className="relative block">
                <IconoCampo tipo="candado" />
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  onBlur={() => password.trim() && setTouched((t) => ({ ...t, password: true }))}
                  onEnter={submit}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  invalid={!isRegister && !!touched.password && !!passwordError}
                  describedBy={!isRegister && touched.password && passwordError ? "login-password-error" : undefined}
                  placeholder={isRegister ? "Creá una contraseña" : "Tu contraseña"}
                  className={CAMPO}
                />
              </span>
              {isRegister ? (
                <PasswordRequirements password={password} />
              ) : (
                touched.password && passwordError && <span id="login-password-error" className="text-[13.5px] text-alerta-texto">{passwordError}</span>
              )}
            </label>

            {!isRegister && (
              <Link to="/olvide-password" className="-mt-1.5 justify-self-end text-[14px] font-semibold text-verde-profundo no-underline hover:underline">
                ¿Olvidaste tu contraseña?
              </Link>
            )}

            <button
              type="button"
              onClick={submit}
              disabled={loading}
              className="group inline-flex items-center justify-center gap-2 w-full min-h-14 rounded-full border-0 bg-verde-profundo text-white font-sans text-[17px] font-semibold cursor-pointer shadow-[0_14px_28px_-14px_rgba(63,106,112,0.95)] hover:bg-tinta transition-colors disabled:opacity-70"
            >
              {loading ? (
                <>
                  <span aria-hidden="true" className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin" />
                  {isRegister ? "Creando tu cuenta…" : "Entrando…"}
                </>
              ) : (
                <>
                  {isRegister ? "Crear cuenta y empezar" : "Entrar"}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </>
              )}
            </button>

            {authError && (
              <p role="alert" className="m-0 text-[14px] leading-relaxed text-alerta-texto bg-alerta border border-alerta-borde rounded-2xl px-4 py-3">
                {authError}
              </p>
            )}
            {unconfirmed && (
              <div className="grid gap-2 -mt-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={resendSignup}
                    disabled={resendLoading}
                    className="border-0 bg-transparent p-0 text-[14px] font-semibold text-verde-profundo underline decoration-dotted cursor-pointer disabled:opacity-60 font-sans"
                  >
                    {resendLoading ? "Reenviando…" : "Reenviar correo de confirmación"}
                  </button>
                  {resendMsg && <span className="text-[13px] text-tinta-tenue">{resendMsg}</span>}
                </div>
                <p className="m-0 text-[13px] leading-relaxed text-tinta-tenue">
                  ¿No te llega? Escribinos a <span className="text-verde-profundo font-semibold">programas.integramente@gmail.com</span> o llamanos al +506 8343 5772 (teléfono, no WhatsApp).
                </p>
              </div>
            )}
          </div>

          {/* Escritorio: cambiar de modo con texto y la tarjeta de pacientes. */}
          <p className="hidden lg:block m-0 mt-6 text-center text-[14.5px] text-tinta-suave">
            {isRegister ? "¿Ya tenés cuenta? " : "¿Primera vez? "}
            <button
              type="button"
              onClick={() => switchMode(isRegister ? "login" : "register")}
              className="border-0 bg-transparent p-0 font-sans text-[14.5px] font-semibold text-verde-profundo cursor-pointer hover:underline"
            >
              {isRegister ? "Iniciá sesión" : "Creá tu cuenta"}
            </button>
          </p>

          <a
            href={whatsappHome.accesoPaciente}
            target="_blank"
            rel="noreferrer"
            className="hidden lg:flex mt-6 items-center gap-3 rounded-2xl bg-white border border-borde px-4 py-3.5 no-underline hover:border-verde-serenidad transition-colors"
          >
            <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-full bg-[#e7f7ec] text-[#1fa855] inline-flex items-center justify-center">
              <WhatsAppIcon size={20} />
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold text-tinta">¿Ya sos paciente de IntegraMente?</span>
              <span className="block text-[13px] text-tinta-tenue">Escribinos y te ayudamos a entrar a tu cuenta.</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ml-auto shrink-0 text-tinta-tenue">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </a>

          {/* Celular y app: una sola línea, para que todo entre sin scroll. */}
          <p className="lg:hidden m-0 mt-5 text-center text-[13.5px] text-tinta-tenue">
            ¿Ya sos paciente?{" "}
            <a href={whatsappHome.accesoPaciente} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-verde-profundo no-underline">
              <WhatsAppIcon size={14} className="text-[#1fa855]" />
              Escribinos
            </a>
          </p>
        </>
      )}
    </>
  );
}

const CAMPO =
  "w-full min-h-14 pl-12 pr-12 rounded-2xl border-[1.5px] bg-white font-sans text-[17px] text-tinta placeholder:text-tinta-tenue/70 focus:border-verde-profundo transition-shadow";

function IconoCampo({ tipo }: { tipo: "correo" | "persona" | "candado" }) {
  const d =
    tipo === "correo"
      ? "M3.5 6.5l8.5 6.5 8.5-6.5M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
      : tipo === "persona"
        ? "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.8-3.8 4-6 8-6s7.2 2.2 8 6"
        : "M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM8 10V7a4 4 0 0 1 8 0v3";
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 z-[1] pointer-events-none text-tinta-tenue">
      <path d={d} />
    </svg>
  );
}

function Campo({
  etiqueta,
  icono,
  value,
  onChange,
  onBlur,
  error,
  type,
  autoComplete,
  placeholder,
}: {
  etiqueta: string;
  icono: "correo" | "persona";
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  error: string | null;
  type: string;
  autoComplete: string;
  placeholder: string;
}) {
  const id = useId();
  return (
    <label className="grid gap-1.5">
      <span className="text-[14px] font-semibold text-tinta-suave">{etiqueta}</span>
      <span className="relative block">
        <IconoCampo tipo={icono} />
        <input
          aria-describedby={error ? `${id}-error` : undefined}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          placeholder={placeholder}
          aria-invalid={!!error || undefined}
          className={`${CAMPO} ${error ? "border-semaforo-rojo bg-alerta" : "border-borde-control"}`}
        />
      </span>
      {error && (
        <span id={`${id}-error`} className="text-[13.5px] text-alerta-texto">
          {error}
        </span>
      )}
    </label>
  );
}
