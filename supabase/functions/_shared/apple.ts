// Sign in with Apple del lado del servidor: guardar el token de renovación
// al entrar y revocarlo al borrar la cuenta (requisito de la App Store).
// La clave .p8 vive en los secretos de las funciones (APPLE_P8, APPLE_KEY_ID,
// APPLE_TEAM_ID); el «client secret» que pide Apple se firma acá, en el
// momento, con el identificador que corresponda:
//   - com.integramentecr.app      (ingreso nativo en el iPhone)
//   - com.integramentecr.app.web  (ingreso por la página de Apple)
import type { createClient } from "npm:@supabase/supabase-js@2";

export const APPLE_APP = "com.integramentecr.app";
export const APPLE_WEB = "com.integramentecr.app.web";

const P8 = Deno.env.get("APPLE_P8") ?? "";
const KEY_ID = Deno.env.get("APPLE_KEY_ID") ?? "";
const TEAM_ID = Deno.env.get("APPLE_TEAM_ID") ?? "";

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const texto = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));

let clave: Promise<CryptoKey> | null = null;
function claveApple() {
  clave ??= (() => {
    const der = Uint8Array.from(atob(P8.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0));
    return crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  })();
  return clave;
}

async function clientSecret(clientId: string): Promise<string> {
  const ahora = Math.floor(Date.now() / 1000);
  const datos = `${texto({ alg: "ES256", kid: KEY_ID })}.${texto({ iss: TEAM_ID, iat: ahora, exp: ahora + 300, aud: "https://appleid.apple.com", sub: clientId })}`;
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await claveApple(), new TextEncoder().encode(datos));
  return `${datos}.${b64url(new Uint8Array(firma))}`;
}

export const appleConfigurado = () => Boolean(P8 && KEY_ID && TEAM_ID);

// Código de autorización (ingreso nativo) → token de renovación.
export async function canjearCodigo(code: string, clientId: string): Promise<string | null> {
  const r = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: await clientSecret(clientId), code, grant_type: "authorization_code" }),
  });
  if (!r.ok) return null;
  return ((await r.json()) as { refresh_token?: string }).refresh_token ?? null;
}

// Antes de borrar o cerrar una cuenta: si entró con Apple, se le avisa a
// Apple. Nunca frena la eliminación (si Apple no responde, se sigue).
export async function revocarApple(admin: ReturnType<typeof createClient>, profileId: string): Promise<boolean> {
  if (!appleConfigurado()) return false;
  const { data } = await admin.from("apple_tokens").select("refresh_token, client_id").eq("profile_id", profileId).maybeSingle();
  if (!data) return false;
  try {
    const r = await fetch("https://appleid.apple.com/auth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: data.client_id,
        client_secret: await clientSecret(data.client_id),
        token: data.refresh_token,
        token_type_hint: "refresh_token",
      }),
    });
    if (!r.ok) return false;
    await admin.from("apple_tokens").delete().eq("profile_id", profileId);
    return true;
  } catch {
    return false;
  }
}
