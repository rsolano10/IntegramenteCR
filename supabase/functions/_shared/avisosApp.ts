// Un solo canal por persona y por momento: si la cuenta tiene un teléfono
// con los avisos de la app activos (permiso dado y la app abierta en los
// últimos días), los recordatorios salen del teléfono y WhatsApp se calla.
// Si eligió WhatsApp en Mi cuenta → Avisos, o hace días que no abre la
// app, WhatsApp vuelve solo.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export const DIAS_APP_ACTIVA = 3;

export async function cuentasConAppActiva(admin: SupabaseClient, profileIds: string[], appEncendida: boolean): Promise<Set<string>> {
  if (!appEncendida || profileIds.length === 0) return new Set();
  const desde = new Date(Date.now() - DIAS_APP_ACTIVA * 86400_000).toISOString();
  const [{ data: tokens }, { data: prefs }] = await Promise.all([
    admin.from("push_tokens").select("profile_id").in("profile_id", profileIds).gte("actualizado_en", desde),
    admin.from("preferencias_avisos").select("profile_id, canal").in("profile_id", profileIds),
  ]);
  const conWhatsapp = new Set((prefs ?? []).filter((p) => p.canal === "whatsapp").map((p) => p.profile_id as string));
  return new Set((tokens ?? []).map((t) => t.profile_id as string).filter((id) => !conWhatsapp.has(id)));
}

// Al revés: quién eligió WhatsApp (a esa cuenta no se le manda push de semana).
export async function cuentasConWhatsapp(admin: SupabaseClient, profileIds: string[]): Promise<Set<string>> {
  if (profileIds.length === 0) return new Set();
  const { data } = await admin.from("preferencias_avisos").select("profile_id").in("profile_id", profileIds).eq("canal", "whatsapp");
  return new Set((data ?? []).map((p) => p.profile_id as string));
}
