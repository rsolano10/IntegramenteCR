// Después de entrar con Apple, la app manda lo que Apple le dio para poder
// revocarlo si algún día se borra la cuenta (ver _shared/apple.ts):
//   - iPhone: {code} → se canjea con Apple por el token de renovación.
//   - Web: {refresh_token} → Supabase ya lo canjeó (provider_refresh_token).
// Solo guarda; si falla, la persona igual entró.
import { createClient } from "npm:@supabase/supabase-js@2";
import { APPLE_APP, APPLE_WEB, appleConfigurado, canjearCodigo } from "../_shared/apple.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado." }, 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data: who } = await userClient.auth.getUser();
  const user = who?.user;
  if (!user) return json({ error: "No autenticado." }, 401);
  const proveedores = (user.app_metadata?.providers as string[] | undefined) ?? [];
  if (!proveedores.includes("apple")) return json({ error: "La cuenta no entró con Apple." }, 400);
  if (!appleConfigurado()) return json({ ok: false });

  let body: { code?: string; refresh_token?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido." }, 400);
  }
  let refresh: string | null = null;
  let clientId = APPLE_APP;
  if (body.code) refresh = await canjearCodigo(String(body.code), APPLE_APP);
  else if (body.refresh_token) {
    refresh = String(body.refresh_token);
    clientId = APPLE_WEB;
  }
  if (!refresh) return json({ ok: false });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await admin
    .from("apple_tokens")
    .upsert({ profile_id: user.id, refresh_token: refresh, client_id: clientId, actualizado: new Date().toISOString() });
  return json({ ok: !error });
});
