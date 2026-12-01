// Avisos push de la app instalable, invocado por pg_cron cada 10 minutos
// (x-cron-secret). Desde el rediseño de avisos (2026-12-02), push es solo
// para lo que cambia; los recordatorios con hora los programa cada teléfono
// (src/lib/avisosLocales.ts). Acá queda:
//   - el día en que empieza una semana: que ya está lista (si no se avisó
//     ya al publicarla ese mismo día, ver admin-accounts).
// Los cambios de la clínica y las actividades registradas por otra persona
// salen al momento desde avisos-sync. Su propio registro (push_log).
// Apagado desde Administración (push_activo o app_semana), para quien
// eligió WhatsApp, o sin las claves de Apple/Google, no envía.
import { createClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { enviarPush, pushConfigurado, type Push } from "../_shared/push.ts";
import { cuentasConWhatsapp } from "../_shared/avisosApp.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET");

const CR_OFFSET_HOURS = 6;
const QUIET_HOUR_START = 7;
const QUIET_HOUR_END = 21;

// Mismas reglas que whatsapp-notify-tick (este runtime no importa de ahí).
type Answers = Record<string, string | string[]>;
function nombreConTratamiento(a: Answers, fallback: string): string {
  const nombre = typeof a.nombre_participante === "string" ? (a.nombre_participante.trim().split(/\s+/)[0] ?? "") : "";
  if (!nombre) return fallback.trim().split(/\s+/)[0] || fallback;
  if (a.tratamiento_preferido === "don_dona") return `${a.tratamiento_genero === "dona" ? "doña" : "don"} ${nombre}`;
  return nombre;
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return new Response("No autorizado.", { status: 401 });
  const resumen = { personas: 0, enviados: 0, fallidos: 0, sin_configurar: 0 };
  const ctl = await controlServicios();
  if (ctl.push_activo === false || ctl.app_semana === false) return Response.json({ ...resumen, nota: "Aviso de semana nueva apagado desde Administración" });
  const conf = pushConfigurado();
  if (!conf.android && !conf.ios) return Response.json({ ...resumen, nota: "Push sin configurar (faltan las claves de Apple/Google)" });

  const ahora = new Date();
  const pared = new Date(ahora.getTime() - CR_OFFSET_HOURS * 3600 * 1000);
  if (pared.getUTCHours() < QUIET_HOUR_START || pared.getUTCHours() >= QUIET_HOUR_END) return Response.json({ ...resumen, nota: "fuera de horario" });
  const hoy = new Date(Date.UTC(pared.getUTCFullYear(), pared.getUTCMonth(), pared.getUTCDate())).toISOString().slice(0, 10);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: tokens } = await admin.from("push_tokens").select("token, plataforma, profile_id, profiles!inner(is_active)").eq("profiles.is_active", true);
  const porPersona = new Map<string, { token: string; plataforma: string }[]>();
  for (const t of tokens ?? []) porPersona.set(t.profile_id as string, [...(porPersona.get(t.profile_id as string) ?? []), { token: t.token as string, plataforma: t.plataforma as string }]);
  const conWhatsapp = await cuentasConWhatsapp(admin, [...porPersona.keys()]);

  async function yaEnviado(profileId: string, clave: string) {
    const { data } = await admin.from("push_log").select("id").eq("profile_id", profileId).eq("tipo", "semana").eq("clave", clave).limit(1);
    return !!data?.length;
  }

  async function enviar(profileId: string, patientId: string, clave: string, p: Push) {
    let ok = false;
    let error: string | null = null;
    let sinConf = true;
    for (const d of porPersona.get(profileId) ?? []) {
      const r = await enviarPush(d.plataforma, d.token, p);
      if (r.ok) {
        ok = true;
        sinConf = false;
      } else {
        if (r.error !== "sin_configurar") sinConf = false;
        error = r.error;
        if (r.tokenInvalido) await admin.from("push_tokens").delete().eq("token", d.token);
      }
    }
    const estado = ok ? "enviado" : sinConf ? "sin_configurar" : "fallido";
    await admin.from("push_log").insert({ profile_id: profileId, patient_id: patientId, tipo: "semana", clave, estado, error: ok ? null : error });
    if (estado === "enviado") resumen.enviados++;
    else if (estado === "fallido") resumen.fallidos++;
    else resumen.sin_configurar++;
  }

  for (const [profileId] of porPersona) {
    if (conWhatsapp.has(profileId)) continue;
    resumen.personas++;
    const { data: links } = await admin.from("patient_links").select("patient_id, relation").eq("profile_id", profileId).in("relation", ["familiar_admin", "participante"]);
    for (const link of links ?? []) {
      const patientId = link.patient_id as string;
      const esPropia = link.relation === "participante";
      const { data: plans } = await admin
        .from("plans")
        .select("id, publish_at, patients(nombre, avisos_participante)")
        .eq("patient_id", patientId)
        .eq("status", "published")
        .lte("publish_at", ahora.toISOString())
        .gte("publish_at", new Date(ahora.getTime() - 2 * 86400 * 1000).toISOString());
      for (const pl of plans ?? []) {
        const primerDia = new Date(new Date(pl.publish_at as string).getTime() - CR_OFFSET_HOURS * 3600 * 1000).toISOString().slice(0, 10);
        if (primerDia !== hoy) continue;
        const pr = Array.isArray(pl.patients) ? pl.patients[0] : pl.patients;
        // El teléfono del participante: solo si la familia dejó sus avisos encendidos.
        if (esPropia && pr?.avisos_participante === false) continue;
        const clave = `${patientId}|${pl.id}`;
        if (await yaEnviado(profileId, clave)) continue;
        const { data: ans } = await admin.from("onboarding_answers").select("answers").eq("patient_id", patientId).maybeSingle();
        const persona = nombreConTratamiento((ans?.answers ?? {}) as Answers, (pr?.nombre as string) ?? "la persona");
        await enviar(profileId, patientId, clave, {
          titulo: esPropia ? "Tu semana ya está lista" : `La semana de ${persona} ya está lista`,
          cuerpo: "Tocá para ver las actividades de estos días.",
          ruta: esPropia ? "/app/participante/hoy" : "/app/hoy",
          tipo: "semana",
          reprogramar: true,
        });
      }
    }
  }
  return Response.json(resumen);
});
