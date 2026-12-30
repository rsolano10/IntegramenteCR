// Un aviso del servidor al teléfono de una cuenta, una sola vez por clave:
//   - respeta las horas de silencio de la cuenta (queda en cola y sale a la
//     mañana), salvo lo urgente («Necesito ayuda»);
//   - si falla, push-notify-tick lo reintenta (hasta 3 veces en total).
// Todo queda en push_log.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { enviarPush, type Push } from "./push.ts";

export const CR_OFFSET_HOURS = 6; // America/Costa_Rica, fijo todo el año
export const MAX_INTENTOS = 3;
export type TipoPush = "semana" | "cambio" | "ayuda" | "mensaje" | "demo" | "cuenta" | "recordatorio" | "pago";
export type Resultado = "enviado" | "en_cola" | "fallido" | "sin_telefono" | "ya";

export interface AvisoServidor {
  profileId: string;
  patientId: string;
  tipo: TipoPush;
  clave: string;
  push: Push;
  urgente?: boolean;
  // No antes de este momento (los cambios de la semana se juntan).
  desde?: Date;
}
export interface Fila {
  id: string;
  profile_id: string;
  patient_id: string | null;
  tipo: TipoPush;
  payload: Push;
  intentos: number;
}

// La próxima hora en que esta cuenta acepta avisos (si es ahora, `t`).
async function fueraDeSilencio(admin: SupabaseClient, profileId: string, t: Date): Promise<Date> {
  const { data } = await admin.from("preferencias_avisos").select("silencio_desde, silencio_hasta").eq("profile_id", profileId).maybeSingle();
  const desde = (data?.silencio_desde as number | undefined) ?? 21;
  const hasta = (data?.silencio_hasta as number | undefined) ?? 7;
  const pared = new Date(t.getTime() - CR_OFFSET_HOURS * 3600_000);
  const h = pared.getUTCHours();
  if (h >= hasta && h < desde) return t;
  return new Date(Date.UTC(pared.getUTCFullYear(), pared.getUTCMonth(), pared.getUTCDate() + (h >= desde ? 1 : 0), hasta + CR_OFFSET_HOURS));
}

export async function avisar(admin: SupabaseClient, a: AvisoServidor): Promise<Resultado> {
  const ahora = new Date();
  const pedido = a.desde && a.desde > ahora ? a.desde : ahora;
  const cuando = a.urgente ? pedido : await fueraDeSilencio(admin, a.profileId, pedido);
  const { data, error } = await admin
    .from("push_log")
    .upsert(
      { profile_id: a.profileId, patient_id: a.patientId, tipo: a.tipo, clave: a.clave, estado: "pendiente", enviar_desde: cuando.toISOString(), payload: { ...a.push, tipo: a.tipo, patientId: a.patientId } },
      { onConflict: "profile_id,tipo,clave", ignoreDuplicates: true },
    )
    .select("id, profile_id, patient_id, tipo, payload, intentos");
  if (error) {
    console.error("avisar", error.message);
    return "fallido";
  }
  const fila = data?.[0] as Fila | undefined;
  if (!fila) return "ya";
  if (cuando > new Date()) return "en_cola";
  return entregar(admin, fila);
}

export async function entregar(admin: SupabaseClient, fila: Fila): Promise<Resultado> {
  // Se reserva primero: dos corridas a la vez no lo mandan dos veces.
  const { data: mia } = await admin.from("push_log").update({ estado: "enviando" }).eq("id", fila.id).in("estado", ["pendiente", "fallido"]).select("id");
  if (!mia?.length) return "ya";
  const { data: tokens } = await admin.from("push_tokens").select("token, plataforma").eq("profile_id", fila.profile_id);
  let ok = false;
  let sinConf = true;
  let error: string | null = null;
  let validos = 0;
  for (const t of tokens ?? []) {
    const r = await enviarPush(t.plataforma as string, t.token as string, fila.payload);
    if (r.ok) ok = true;
    else {
      error = r.error;
      if (r.error !== "sin_configurar") sinConf = false;
      if (r.tokenInvalido) await admin.from("push_tokens").delete().eq("token", t.token);
      else validos++;
    }
  }
  const estado = ok ? "enviado" : validos === 0 ? "sin_telefono" : sinConf ? "sin_configurar" : "fallido";
  await admin
    .from("push_log")
    .update({ estado, error: ok ? null : error, intentos: fila.intentos + 1, ...(estado === "fallido" ? {} : { payload: null }) })
    .eq("id", fila.id);
  return estado === "sin_configurar" ? "fallido" : estado;
}
