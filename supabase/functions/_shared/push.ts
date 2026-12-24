// Notificaciones push de la app instalable, sin SDKs:
//   - Android: Firebase Cloud Messaging (HTTP v1), con la cuenta de servicio
//     en el secreto FCM_SERVICE_ACCOUNT (el JSON completo).
//   - iOS: Apple Push Notification service directo, con la clave .p8 en
//     APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID y APNS_TOPIC (el bundle id).
//     APNS_PRODUCTION=1 para la app de la tienda (TestFlight también usa
//     producción); sin eso, el entorno de desarrollo (Xcode).
// Sin esos secretos no se envía nada (devuelve "sin_configurar").

export interface Push {
  titulo: string;
  cuerpo: string;
  // Ruta de la app a la que lleva el toque (/app/hoy/actividad/…).
  ruta?: string;
  // Qué aviso es (para medir los toques): semana, cambio.
  tipo?: string;
  // De quién es: con varias personas a cargo, la app abre la que corresponde.
  patientId?: string;
  // La app reprograma sus avisos al recibirlo (si está abierta).
  reprogramar?: boolean;
  // Silencioso: no se muestra; solo cancela los avisos del teléfono con
  // estos ids (iPhone, también con la app cerrada; ver AppDelegate.swift).
  silencioso?: boolean;
  cancelar?: number[];
}

// La categoría de Android (las mismas que crea la app, avisosLocales.ts).
const canalDe = (p: Push) => (p.tipo === "ayuda" ? "ayuda" : p.tipo === "recordatorio" ? "recordatorios" : "cuenta");

// Los datos que viajan con el aviso (FCM exige textos).
function datosDe(p: Push): Record<string, string> {
  const d: Record<string, string> = {};
  if (p.ruta) d.ruta = p.ruta;
  if (p.tipo) d.tipo = p.tipo;
  if (p.patientId) d.patientId = p.patientId;
  if (p.reprogramar) d.reprogramar = "1";
  return d;
}
export type ResultadoPush = { ok: true } | { ok: false; error: string; tokenInvalido?: boolean };

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const pemABytes = (pem: string) => {
  const limpio = pem.replace(/-----[^-]+-----/g, "").replace(/\\n/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(limpio), (c) => c.charCodeAt(0));
};

// ─── Android (FCM v1) ───
let fcmToken: { valor: string; vence: number } | null = null;
async function tokenFcm(cuenta: { client_email: string; private_key: string }): Promise<string> {
  if (fcmToken && fcmToken.vence > Date.now() + 60_000) return fcmToken.valor;
  const ahora = Math.floor(Date.now() / 1000);
  const cabecera = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const datos = b64url(JSON.stringify({ iss: cuenta.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 }));
  const clave = await crypto.subtle.importKey("pkcs8", pemABytes(cuenta.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", clave, new TextEncoder().encode(`${cabecera}.${datos}`));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cabecera}.${datos}.${b64url(firma)}` }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description ?? "FCM: no se pudo autenticar");
  fcmToken = { valor: j.access_token, vence: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return fcmToken.valor;
}

async function enviarAndroid(token: string, p: Push): Promise<ResultadoPush> {
  const crudo = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!crudo) return { ok: false, error: "sin_configurar" };
  const cuenta = JSON.parse(crudo) as { project_id: string; client_email: string; private_key: string };
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenFcm(cuenta)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: p.silencioso
        ? { token, data: { ...datosDe(p), reprogramar: "1", cancelar: (p.cancelar ?? []).join(",") }, android: { priority: "normal" } }
        : {
            token,
            notification: { title: p.titulo, body: p.cuerpo },
            data: datosDe(p),
            android: { priority: "high", notification: { color: "#3f6a70", channel_id: canalDe(p) } },
          },
    }),
  });
  if (r.ok) return { ok: true };
  const j = await r.json().catch(() => null);
  const estado = j?.error?.status as string | undefined;
  return { ok: false, error: j?.error?.message ?? `HTTP ${r.status}`, tokenInvalido: r.status === 404 || estado === "NOT_FOUND" || estado === "UNREGISTERED" || estado === "INVALID_ARGUMENT" };
}

// ─── iOS (APNs) ───
let apnsJwt: { valor: string; creado: number } | null = null;
async function jwtApns(): Promise<string | null> {
  const p8 = Deno.env.get("APNS_KEY_P8");
  const kid = Deno.env.get("APNS_KEY_ID");
  const team = Deno.env.get("APNS_TEAM_ID");
  if (!p8 || !kid || !team) return null;
  // Apple pide renovarlo entre 20 y 60 minutos.
  if (apnsJwt && Date.now() - apnsJwt.creado < 40 * 60_000) return apnsJwt.valor;
  const cabecera = b64url(JSON.stringify({ alg: "ES256", kid }));
  const datos = b64url(JSON.stringify({ iss: team, iat: Math.floor(Date.now() / 1000) }));
  const clave = await crypto.subtle.importKey("pkcs8", pemABytes(p8), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, clave, new TextEncoder().encode(`${cabecera}.${datos}`));
  apnsJwt = { valor: `${cabecera}.${datos}.${b64url(firma)}`, creado: Date.now() };
  return apnsJwt.valor;
}

async function enviarIos(token: string, p: Push): Promise<ResultadoPush> {
  const jwt = await jwtApns();
  const topic = Deno.env.get("APNS_TOPIC") ?? "com.integramentecr.app";
  if (!jwt) return { ok: false, error: "sin_configurar" };
  // La app de TestFlight y la tienda usa el entorno de producción; la
  // instalada desde Xcode, el de desarrollo. Se prueba primero el que dice
  // APNS_PRODUCTION y, si Apple no reconoce el teléfono ahí, el otro.
  const prod = Deno.env.get("APNS_PRODUCTION") === "1";
  const hosts = prod ? ["api.push.apple.com", "api.sandbox.push.apple.com"] : ["api.sandbox.push.apple.com", "api.push.apple.com"];
  let ultimo: ResultadoPush = { ok: false, error: "sin_envio" };
  for (const host of hosts) {
    const r = await fetch(`https://${host}/3/device/${token}`, {
      method: "POST",
      headers: p.silencioso
        ? { authorization: `bearer ${jwt}`, "apns-topic": topic, "apns-push-type": "background", "apns-priority": "5", "Content-Type": "application/json" }
        : { authorization: `bearer ${jwt}`, "apns-topic": topic, "apns-push-type": "alert", "apns-priority": "10", "Content-Type": "application/json" },
      body: JSON.stringify(
        p.silencioso
          ? { aps: { "content-available": 1 }, reprogramar: "1", cancelar: (p.cancelar ?? []).map(String) }
          : { aps: { alert: { title: p.titulo, body: p.cuerpo }, sound: "default", "thread-id": p.tipo ?? "avisos", ...(p.tipo === "ayuda" ? { "interruption-level": "time-sensitive" } : {}) }, ...datosDe(p) },
      ),
    });
    if (r.ok) return { ok: true };
    const j = await r.json().catch(() => null);
    const razon = j?.reason as string | undefined;
    ultimo = { ok: false, error: razon ?? `HTTP ${r.status}`, tokenInvalido: r.status === 410 || razon === "BadDeviceToken" || razon === "Unregistered" };
    // Solo un teléfono de otro entorno justifica probar el siguiente.
    if (razon !== "BadDeviceToken") return ultimo;
  }
  return ultimo;
}

export function pushConfigurado(): { android: boolean; ios: boolean } {
  return { android: !!Deno.env.get("FCM_SERVICE_ACCOUNT"), ios: !!(Deno.env.get("APNS_KEY_P8") && Deno.env.get("APNS_KEY_ID") && Deno.env.get("APNS_TEAM_ID")) };
}

export async function enviarPush(plataforma: string, token: string, p: Push): Promise<ResultadoPush> {
  try {
    return plataforma === "ios" ? await enviarIos(token, p) : await enviarAndroid(token, p);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
