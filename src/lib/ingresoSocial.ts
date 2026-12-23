import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { esNativa, plataforma } from "./plataforma";

// Entrar con Google o Apple.
// - Web: Google por redirección (Supabase → Google → /app/login). Apple en
//   la web necesita un Services ID y una clave de Apple que todavía no hay.
// - App: el ingreso nativo del teléfono (Google bloquea su pantalla dentro
//   de un WebView) y el token va a Supabase con signInWithIdToken. En el
//   iPhone, Apple primero (la App Store pide Apple si hay Google).
// A la vuelta, RouteGuard (App.tsx) lleva a consentimientos y cuestionario
// como con cualquier cuenta nueva.

export type Proveedor = "google" | "apple";

// IDs públicos de los clientes OAuth (no son secretos).
const GOOGLE_WEB = "171462535713-t1v5cn8fom9hgstt5tthdblqa5d1q9vv.apps.googleusercontent.com";
const GOOGLE_IOS = "171462535713-9h6u2cj537cu1c63eko5s8tks87mifm1.apps.googleusercontent.com";

export function proveedoresDisponibles(): Proveedor[] {
  if (esNativa && plataforma === "ios") return ["apple", "google"];
  return ["google"];
}

// «¿Para quién es la cuenta?» viaja en los metadatos del registro con
// correo. Con Google/Apple no hay formulario: se guarda acá antes de salir
// y se pasa a la cuenta al volver (aplicarDatosPendientes).
const CLAVE_PENDIENTE = "im-ingreso-social";

function guardarPendiente(para?: string) {
  try {
    if (para) localStorage.setItem(CLAVE_PENDIENTE, JSON.stringify({ para, t: Date.now() }));
    else localStorage.removeItem(CLAVE_PENDIENTE);
  } catch {
    // Sin almacenamiento: el cuestionario lo pregunta igual.
  }
}

export async function aplicarDatosPendientes(user: User) {
  let pendiente: { para?: string; t?: number } | null = null;
  try {
    pendiente = JSON.parse(localStorage.getItem(CLAVE_PENDIENTE) ?? "null");
    localStorage.removeItem(CLAVE_PENDIENTE);
  } catch {
    return;
  }
  // Solo si es de hace un rato (no de otra visita) y la cuenta no lo tiene.
  if (!pendiente?.para || Date.now() - (pendiente.t ?? 0) > 30 * 60_000) return;
  if (user.user_metadata?.para) return;
  await supabase.auth.updateUser({ data: { para: pendiente.para } });
}

// ¿La cuenta tiene contraseña? Las que entraron solo con Google/Apple no:
// para ellas «Cambiar contraseña» pasa a «Crear contraseña» (sin pedir la
// actual).
export function tieneContrasena(user: User | null | undefined): boolean {
  const proveedores = (user?.app_metadata?.providers as string[] | undefined) ?? [user?.app_metadata?.provider];
  return proveedores.includes("email");
}

function aleatorio(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

async function sha256(texto: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, "0")).join("");
}

// El usuario cerró la ventana de Google/Apple: no es un error que mostrar.
function cancelado(e: unknown): boolean {
  const m = String((e as { message?: string; code?: string })?.message ?? e).toLowerCase();
  const c = String((e as { code?: string })?.code ?? "").toLowerCase();
  return /cancel|1001|12501|dismiss|closed by user/.test(m) || /cancel/.test(c);
}

let inicializado: Promise<void> | null = null;
async function plugin() {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  inicializado ??= SocialLogin.initialize({
    google: { webClientId: GOOGLE_WEB, iOSClientId: GOOGLE_IOS, iOSServerClientId: GOOGLE_WEB, mode: "online" },
    apple: {},
  });
  await inicializado;
  return SocialLogin;
}

const ERROR_GENERAL = "No pudimos entrar. Probá de nuevo o entrá con tu correo y contraseña.";

// Devuelve un mensaje para mostrar, o null si entró (o si la persona cerró
// la ventana).
export async function ingresarCon(proveedor: Proveedor, para?: string): Promise<string | null> {
  guardarPendiente(para);
  if (!esNativa) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: proveedor,
      options: { redirectTo: `${window.location.origin}/app/login` },
    });
    return error ? ERROR_GENERAL : null;
  }
  try {
    const SocialLogin = await plugin();
    const nonce = aleatorio();
    const nonceHash = await sha256(nonce);
    if (proveedor === "google") {
      const r = await SocialLogin.login({
        provider: "google",
        options: { nonce: nonceHash, filterByAuthorizedAccounts: false },
      });
      const idToken = r.result.responseType === "online" ? r.result.idToken : null;
      if (!idToken) return ERROR_GENERAL;
      const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken, nonce });
      return error ? ERROR_GENERAL : null;
    }
    const r = await SocialLogin.login({ provider: "apple", options: { scopes: ["email", "name"], nonce: nonceHash } });
    const idToken = r.result.idToken;
    if (!idToken) return ERROR_GENERAL;
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: idToken, nonce });
    if (error || !data.user) return ERROR_GENERAL;
    // Apple manda el nombre solo la primera vez: se guarda ahora o nunca.
    const nombre = [r.result.profile.givenName, r.result.profile.familyName].filter(Boolean).join(" ").trim();
    if (nombre) {
      await supabase.auth.updateUser({ data: { full_name: nombre } });
      await supabase.from("profiles").update({ nombre }).eq("id", data.user.id);
    }
    return null;
  } catch (e) {
    return cancelado(e) ? null : ERROR_GENERAL;
  }
}
