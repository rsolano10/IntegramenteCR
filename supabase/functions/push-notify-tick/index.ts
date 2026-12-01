// Avisos push de la app instalable (modo «push» o «ambos» en Administración;
// en «local» los programa cada teléfono), invocado por pg_cron cada 10 minutos
// (x-cron-secret). Los mismos momentos que los recordatorios de WhatsApp,
// para quien tiene la app con los avisos permitidos:
//   - 8:00 a.m. y 2:45 p.m.: la siguiente actividad pendiente de hoy;
//   - 7:00 p.m.: qué preparar para mañana;
//   - el día en que empieza una semana: que ya está lista.
// Su propio registro (push_log): no interfiere con WhatsApp. Apagado desde
// Administración (push_activo) o sin las claves de Apple/Google, no envía.
import { createClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { enviarPush, pushConfigurado, type Push } from "../_shared/push.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET");

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const CR_OFFSET_HOURS = 6;
const QUIET_HOUR_START = 7;
const QUIET_HOUR_END = 21;
const MOMENTOS = [
  { id: "manana", hora: 8, minuto: 0 },
  { id: "tarde", hora: 14, minuto: 45 },
] as const;
const VENTANA_MIN = 60;

// Mismas reglas que whatsapp-notify-tick (este runtime no importa de ahí).
type Answers = Record<string, string | string[]>;
function nombreConTratamiento(a: Answers, fallback: string): string {
  const nombre = typeof a.nombre_participante === "string" ? (a.nombre_participante.trim().split(/\s+/)[0] ?? "") : "";
  if (!nombre) return fallback.trim().split(/\s+/)[0] || fallback;
  if (a.tratamiento_preferido === "don_dona") return `${a.tratamiento_genero === "dona" ? "doña" : "don"} ${nombre}`;
  return nombre;
}
function fechaDeTarea(publishAt: string, dia: string): string | null {
  const objetivo = DIAS.indexOf(dia);
  if (objetivo < 0) return null;
  const inicio = new Date(new Date(publishAt).getTime() - CR_OFFSET_HOURS * 3600 * 1000);
  const offset = (objetivo - inicio.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate() + offset)).toISOString().slice(0, 10);
}
function materialesSimples(lista: string[]): string {
  const cortos = [
    ...new Set(
      lista
        .flatMap((m) => m.split("\n"))
        .map((m) => m.split(/[:(.]/)[0].trim().replace(/;$/, ""))
        .flatMap((m) => m.split(/;\s*/))
        .map((m) => m.trim())
        .filter((m) => m.length > 0)
        .map((m) => (m.length > 45 ? m.split(",")[0].trim() : m))
        .map((m) => (m.length > 45 ? m.slice(0, 45).replace(/[\s,]+\S*$/, "") : m))
        .map((m) => m.charAt(0).toLowerCase() + m.slice(1)),
    ),
  ].slice(0, 3);
  if (cortos.length <= 1) return cortos[0] ?? "";
  return `${cortos.slice(0, -1).join(", ")} y ${cortos[cortos.length - 1]}`;
}
const horaLegible = (hhmm: string) => {
  const [hh, mm] = hhmm.split(":").map(Number);
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
};

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return new Response("No autorizado.", { status: 401 });
  const resumen = { personas: 0, enviados: 0, fallidos: 0, sin_configurar: 0 };
  const ctl = await controlServicios();
  if (ctl.push_activo === false) return Response.json({ ...resumen, nota: "Push apagado desde Administración" });
  // En modo local cada teléfono programa sus avisos; en «ambos», el servidor
  // solo avisa la semana nueva (los recordatorios ya están en el teléfono).
  if (ctl.avisos_app_modo === "local") return Response.json({ ...resumen, nota: "Avisos locales: el servidor no manda push" });
  const soloSemana = ctl.avisos_app_modo === "ambos";
  const conf = pushConfigurado();
  if (!conf.android && !conf.ios) return Response.json({ ...resumen, nota: "Push sin configurar (faltan las claves de Apple/Google)" });

  const ahora = new Date();
  const pared = new Date(ahora.getTime() - CR_OFFSET_HOURS * 3600 * 1000);
  if (pared.getUTCHours() < QUIET_HOUR_START || pared.getUTCHours() >= QUIET_HOUR_END) return Response.json({ ...resumen, nota: "fuera de horario" });
  const hoy0 = new Date(Date.UTC(pared.getUTCFullYear(), pared.getUTCMonth(), pared.getUTCDate()));
  const hoy = hoy0.toISOString().slice(0, 10);
  const manana = new Date(hoy0.getTime() + 86400 * 1000).toISOString().slice(0, 10);
  const prepUtc = new Date(hoy0.getTime() + (19 + CR_OFFSET_HOURS) * 3600 * 1000);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: tokens } = await admin.from("push_tokens").select("token, plataforma, profile_id, profiles!inner(is_active)").eq("profiles.is_active", true);
  const porPersona = new Map<string, { token: string; plataforma: string }[]>();
  for (const t of tokens ?? []) porPersona.set(t.profile_id as string, [...(porPersona.get(t.profile_id as string) ?? []), { token: t.token as string, plataforma: t.plataforma as string }]);

  async function yaEnviado(profileId: string, tipo: string, clave: string) {
    const { data } = await admin.from("push_log").select("id").eq("profile_id", profileId).eq("tipo", tipo).eq("clave", clave).limit(1);
    return !!data?.length;
  }
  async function enviar(profileId: string, patientId: string, tipo: "start" | "prep" | "semana", clave: string, p: Push) {
    const dispositivos = porPersona.get(profileId) ?? [];
    let ok = false;
    let error: string | null = null;
    let sinConf = true;
    for (const d of dispositivos) {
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
    await admin.from("push_log").insert({ profile_id: profileId, patient_id: patientId, tipo, clave, estado, error: ok ? null : error });
    if (estado === "enviado") resumen.enviados++;
    else if (estado === "fallido") resumen.fallidos++;
    else resumen.sin_configurar++;
  }

  for (const [profileId] of porPersona) {
    resumen.personas++;
    const { data: links } = await admin.from("patient_links").select("patient_id, relation").eq("profile_id", profileId).in("relation", ["familiar_admin", "participante"]);
    for (const link of links ?? []) {
      const patientId = link.patient_id as string;
      const esPropia = link.relation === "participante";
      const { data: plans } = await admin
        .from("plans")
        .select("id, publish_at, patients(nombre)")
        .eq("patient_id", patientId)
        .eq("status", "published")
        .lte("publish_at", new Date(ahora.getTime() + 2 * 86400 * 1000).toISOString())
        .gte("publish_at", new Date(ahora.getTime() - 9 * 86400 * 1000).toISOString())
        .order("publish_at", { ascending: true });
      if (!plans?.length) continue;
      const pr = Array.isArray(plans[0].patients) ? plans[0].patients[0] : plans[0].patients;
      const { data: ans } = await admin.from("onboarding_answers").select("answers").eq("patient_id", patientId).maybeSingle();
      const persona = nombreConTratamiento((ans?.answers ?? {}) as Answers, (pr?.nombre as string) ?? "la persona");
      const con = esPropia ? "" : ` con ${persona}`;
      const inicioRuta = esPropia ? "/app/participante/hoy" : "/app/hoy";

      // Semana nueva: el día en que empieza.
      for (const pl of plans) {
        const inicio = new Date(pl.publish_at as string);
        const primerDia = new Date(inicio.getTime() - CR_OFFSET_HOURS * 3600 * 1000).toISOString().slice(0, 10);
        if (!ctl.wa_semana || primerDia !== hoy || inicio > ahora) continue;
        const clave = `${patientId}|${pl.id}`;
        if (await yaEnviado(profileId, "semana", clave)) continue;
        await enviar(profileId, patientId, "semana", clave, {
          titulo: esPropia ? "Tu semana ya está lista" : `La semana de ${persona} ya está lista`,
          cuerpo: "Tocá para ver las actividades de estos días.",
          ruta: inicioRuta,
        });
      }

      const porPlan = new Map(plans.map((p) => [p.id as string, p.publish_at as string]));
      const { data: crudas } = await admin
        .from("plan_tasks")
        .select("id, plan_id, dia, hora, titulo, estado, media_resources(materiales)")
        .in("plan_id", [...porPlan.keys()])
        .order("sort_order", { ascending: true });
      const tareas = (crudas ?? []).map((t) => ({ ...t, fecha: fechaDeTarea(porPlan.get(t.plan_id as string)!, t.dia as string) }));

      if (soloSemana) continue;

      // Noche anterior: qué preparar.
      if (ctl.wa_noche && ahora >= prepUtc) {
        const clave = `${patientId}|${hoy}`;
        if (!(await yaEnviado(profileId, "prep", clave))) {
          const mats = tareas
            .filter((t) => t.fecha === manana)
            .map((t) => {
              const r = Array.isArray(t.media_resources) ? t.media_resources[0] : t.media_resources;
              return (r?.materiales as string | null | undefined)?.trim();
            })
            .filter((m): m is string => !!m);
          const texto = materialesSimples(mats);
          if (texto) await enviar(profileId, patientId, "prep", clave, { titulo: "Para mañana", cuerpo: `Dejá a mano: ${texto}.`, ruta: inicioRuta });
        }
      }

      // Mañana y tarde: la siguiente actividad pendiente de hoy.
      const pendientes = tareas
        .filter((t) => t.fecha === hoy && /^\d{2}:\d{2}$/.test((t.hora as string) ?? "") && (t.estado === "pendiente" || t.estado === "futuro"))
        .sort((x, y) => ((x.hora as string) < (y.hora as string) ? -1 : 1));
      for (const m of MOMENTOS) {
        if ((m.id === "manana" && !ctl.wa_manana) || (m.id === "tarde" && !ctl.wa_tarde) || pendientes.length === 0) continue;
        const momento = new Date(Date.UTC(hoy0.getUTCFullYear(), hoy0.getUTCMonth(), hoy0.getUTCDate(), m.hora + CR_OFFSET_HOURS, m.minuto));
        if (ahora < momento || ahora.getTime() >= momento.getTime() + VENTANA_MIN * 60 * 1000) continue;
        const clave = `${patientId}|${hoy}|${m.id}`;
        if (await yaEnviado(profileId, "start", clave)) continue;
        const hhmm = `${String(m.hora).padStart(2, "0")}:${String(m.minuto).padStart(2, "0")}`;
        const t = pendientes.find((x) => (x.hora as string) >= hhmm) ?? pendientes[pendientes.length - 1];
        await enviar(profileId, patientId, "start", clave, {
          titulo: `Hoy a las ${horaLegible(t.hora as string)}`,
          cuerpo: `«${t.titulo}»${con}. Tocá para empezar.`,
          ruta: `${esPropia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${t.id}/pasos`,
        });
      }
    }
  }
  return Response.json(resumen);
});
