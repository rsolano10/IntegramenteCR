// Correos de la mañana para la clínica. La invoca pg_cron a las 7:00 a.m. de
// Costa Rica (x-cron-secret):
//   - de lunes a viernes, lo pendiente del Panel (si no hay nada, no sale);
//   - a la administración, si queda poco saldo de Gemini;
//   - a quien tiene una tarea del equipo que vence mañana;
//   - el día 1, a quien refiere, los números de su mes.
// Solo cantidades y un enlace: ningún dato de salud ni nombre de paciente.
// Cada correo sale una vez (correos_clinica).
//
// Con { "simular": true } devuelve qué saldría, sin enviar ni anotar nada.
import { createClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { brandedEmail, escapeHtml, sendMail } from "../_shared/correo.ts";

const CRON_SECRET = Deno.env.get("CRON_SECRET");
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://encasa.integramentecr.com";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

type Resumen = Record<"riesgo" | "ayuda" | "aprobar" | "sin_semana" | "asignar" | "revisar" | "sin_registrar" | "cobrar" | "tareas_vencidas" | "recursos" | "mias", number>;

const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
const LINEAS: [keyof Resumen, string, string][] = [
  ["riesgo", "aviso de riesgo sin atender", "avisos de riesgo sin atender"],
  ["ayuda", "pedido de ayuda sin ver", "pedidos de ayuda sin ver"],
  ["sin_semana", "familia sin semana", "familias sin semana"],
  ["aprobar", "cuenta por aprobar", "cuentas por aprobar"],
  ["revisar", "semana por revisar", "semanas por revisar"],
  ["asignar", "próxima semana por armar", "próximas semanas por armar"],
  ["sin_registrar", "familia con 3 días o más sin registrar", "familias con 3 días o más sin registrar"],
  ["cobrar", "mensualidad por vencer", "mensualidades por vencer"],
  ["tareas_vencidas", "tarea del equipo vencida", "tareas del equipo vencidas"],
  ["recursos", "recurso por aprobar", "recursos por aprobar"],
];

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return new Response("No autorizado.", { status: 401 });
  const { simular = false } = (await req.json().catch(() => ({}))) as { simular?: boolean };
  const ctl = await controlServicios();
  const cr = new Date(Date.now() - 6 * 3600_000);
  const hoy = cr.toISOString().slice(0, 10);
  const manana = new Date(cr.getTime() + 86_400_000).toISOString().slice(0, 10);
  const salida: Record<string, unknown> = {};

  const parte = async (nombre: string, f: () => Promise<unknown>) => {
    try {
      salida[nombre] = await f();
    } catch (e) {
      console.error(nombre, e instanceof Error ? e.message : e);
      salida[nombre] = "error";
    }
  };
  // Una sola vez por clave. Si el correo falla, la clave se libera.
  const enviar = async (clave: string, perfil: string, asunto: string, titulo: string, html: string, boton: string, ruta: string): Promise<string> => {
    if (simular) return "saldría";
    const { data } = await admin.from("correos_clinica").upsert({ clave }, { onConflict: "clave", ignoreDuplicates: true }).select("clave");
    if (!data?.length) return "ya";
    const { data: u } = await admin.auth.admin.getUserById(perfil);
    const error = u?.user?.email ? await sendMail(u.user.email, `${asunto} · IntegraMente en Casa`, brandedEmail(titulo, html, { label: boton, url: `${SITE_URL}${ruta}` }), true) : "sin correo";
    if (error) {
      console.error("correo", clave.split("|")[0], error);
      await admin.from("correos_clinica").delete().eq("clave", clave);
      return "fallido";
    }
    return "enviado";
  };

  const { data: clinica } = await admin.from("profiles").select("id, es_admin").eq("role", "profesional").eq("is_active", true);

  await parte("panel", async () => {
    if (!ctl.correo_panel) return "apagado";
    if ([0, 6].includes(cr.getUTCDay())) return "fin de semana";
    const r: unknown[] = [];
    for (const p of clinica ?? []) {
      const { data, error } = await admin.rpc("resumen_diario_clinica", { p_profile: p.id });
      if (error) throw error;
      const x = data as Resumen | null;
      const lineas = LINEAS.filter(([k]) => (x?.[k] ?? 0) > 0).map(([k, uno, varios]) => n(x![k], uno, varios));
      // Los recursos por aprobar no apuran: solos, se recuerdan los lunes.
      const soloRecursos = lineas.length === 1 && !!x?.recursos && cr.getUTCDay() !== 1;
      if (!x || !lineas.length || soloRecursos) {
        r.push("nada");
        continue;
      }
      if (x.mias) lineas.push(`De todo eso, ${n(x.mias, "familia es tuya", "familias son tuyas")}`);
      r.push([await enviar(`panel|${hoy}|${p.id}`, p.id as string, "Hoy en la clínica", "Hoy en la clínica", `<ul style="margin:0;padding-left:20px;">${lineas.map((l) => `<li>${l}</li>`).join("")}</ul>`, "Abrir el Panel", "/app/profesional/panel"), ...lineas]);
    }
    return r;
  });

  await parte("saldo", async () => {
    const { data: s } = await admin.rpc("saldo_gemini_calculado");
    if (!s?.bajo) return s ? "alcanza" : "sin anotar";
    const r: string[] = [];
    // Uno por recarga anotada.
    for (const p of (clinica ?? []).filter((x) => x.es_admin))
      r.push(
        await enviar(
          `saldo|${s.fecha}|${p.id}`,
          p.id as string,
          "Queda poco saldo de Gemini",
          "Queda poco saldo de Gemini",
          `<p style="margin:0;">Quedan unos US$${String(s.saldo).replace(".", ",")}${s.dias != null ? `: alcanza para ${n(Number(s.dias), "día", "días")}` : ""}. Si se acaba, toda la IA de la app deja de responder. Recargalo en Google y anotá el saldo nuevo en Gastos.</p>`,
          "Abrir Administración",
          "/app/profesional/admin",
        ),
      );
    return r;
  });

  await parte("tareas", async () => {
    const { data, error } = await admin
      .from("tareas_equipo")
      .select("id, asignada_a, profiles!tareas_equipo_asignada_a_fkey(role, is_active)")
      .eq("vence", manana)
      .in("estado", ["pendiente", "en_curso"])
      .eq("archivada", false)
      .is("recordada_en", null)
      // Las que se pidieron hoy recién se avisaron.
      .lt("created_at", new Date(Date.now() - 12 * 3600_000).toISOString());
    if (error) throw error;
    const por = new Map<string, { ids: string[]; rol: string }>();
    for (const t of data ?? []) {
      const p = (Array.isArray(t.profiles) ? t.profiles[0] : t.profiles) as { role?: string; is_active?: boolean } | null;
      if (!t.asignada_a || p?.is_active === false) continue;
      const x = por.get(t.asignada_a as string) ?? { ids: [], rol: p?.role ?? "" };
      x.ids.push(t.id as string);
      por.set(t.asignada_a as string, x);
    }
    const r: string[] = [];
    for (const [perfil, { ids, rol }] of por) {
      const titulo = ids.length === 1 ? "Una tarea vence mañana" : `${ids.length} tareas vencen mañana`;
      const e = await enviar(`tareas|${hoy}|${perfil}`, perfil, titulo, titulo, `<p style="margin:0;">Está${ids.length === 1 ? "" : "n"} en tus tareas de la app.</p>`, "Ver mis tareas", rol === "equipo" ? "/app/equipo" : "/app/profesional/tareas");
      if (e === "enviado") await admin.from("tareas_equipo").update({ recordada_en: new Date().toISOString() }).in("id", ids);
      r.push(e);
    }
    return r;
  });

  await parte("referidores", async () => {
    if (!ctl.correo_referidor) return "apagado";
    if (!simular && cr.getUTCDate() !== 1) return "no toca";
    const hasta = `${hoy.slice(0, 7)}-01`;
    const d = new Date(`${hasta}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const desde = `${d.toISOString().slice(0, 7)}-01`;
    const mes = d.toLocaleDateString("es-CR", { month: "long", timeZone: "UTC" });
    const { data: refs } = await admin.from("profiles").select("id").eq("role", "referidor").eq("is_active", true);
    const r: unknown[] = [];
    for (const p of refs ?? []) {
      const { data: x, error } = await admin.rpc("resumen_mes_referidor", { p_referidor: p.id, p_desde: desde, p_hasta: hasta });
      if (error) throw error;
      // Quien todavía no refirió a nadie no recibe nada.
      if (!x?.total) continue;
      const lineas = [`${n(x.nuevos, "persona nueva", "personas nuevas")} en ${mes}`, `${n(x.activas, "activa", "activas")} hoy, de ${x.total} en total`, x.con_permiso ? `${n(x.con_permiso, "te da permiso para ver su resumen", "te dan permiso para ver su resumen")}` : ""].filter(Boolean);
      r.push([await enviar(`referidor|${desde}|${p.id}`, p.id as string, `Tus personas referidas en ${mes}`, `Tus personas referidas en ${escapeHtml(mes)}`, `<ul style="margin:0;padding-left:20px;">${lineas.map((l) => `<li>${l}</li>`).join("")}</ul>`, "Abrir tu perfil", "/app/referidor"), ...lineas]);
    }
    return r;
  });

  return Response.json(salida);
});
