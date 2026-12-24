// Mantiene al día los avisos programados en los teléfonos cuando algo
// cambia fuera de ese teléfono (rediseño de avisos, 2026-12-02):
//   - «registro»: alguien de la familia (o el participante) registró una
//     actividad. A los otros teléfonos vinculados a esa persona les llega
//     un push silencioso que cancela el aviso de esa actividad (en iPhone,
//     también con la app cerrada; ver AppDelegate.swift).
//   - «cambio»: la clínica agregó o quitó actividades de una semana ya
//     publicada. Lo quitado se cancela en silencio, y los cambios que la
//     familia ya podía ver llegan juntos en un aviso «Cambió la semana»
//     (lo entrega push-notify-tick, fuera de las horas de silencio).
// Sin contenido clínico en el push: solo títulos de la app y los ids.
import { createClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { enviarPush, type Push } from "../_shared/push.ts";
import { idActividad, idPospuesto } from "../_shared/avisosIds.ts";
import { cuentasConWhatsapp } from "../_shared/avisosApp.ts";
import { avisar } from "../_shared/avisar.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

interface Entrada {
  accion?: "registro" | "cambio";
  taskId?: string;
  // El teléfono que registró: a ese no hace falta avisarle.
  token?: string | null;
  patientId?: string;
  quitadas?: string[];
  agregadas?: number;
  // De las quitadas, cuántas ya veía la familia.
  visibles?: number;
}

const JUNTAR_MIN = 10;
function textoCambio(agregadas: number, quitadas: number): string {
  const mas = agregadas === 1 ? "se agregó una actividad" : `se agregaron ${agregadas} actividades`;
  const menos = quitadas === 1 ? "se quitó una actividad" : `se quitaron ${quitadas} actividades`;
  const t = [agregadas > 0 ? mas : "", quitadas > 0 ? menos : ""].filter(Boolean).join(" y ");
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}. Tocá para ver cómo quedó.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado." }, 401);
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return json({ error: "No autenticado." }, 401);
  let e: Entrada;
  try {
    e = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido." }, 400);
  }

  const ctl = await controlServicios();
  if (ctl.push_activo === false) return json({ ok: true, nota: "Avisos de la app apagados" });
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Todos los teléfonos de las cuentas vinculadas a la persona.
  async function telefonos(patientId: string) {
    const { data: links } = await admin.from("patient_links").select("profile_id, relation").eq("patient_id", patientId);
    const ids = [...new Set((links ?? []).map((l) => l.profile_id as string))];
    if (!ids.length) return { tokens: [], participantes: new Set<string>() };
    const { data: tokens } = await admin.from("push_tokens").select("token, plataforma, profile_id").in("profile_id", ids);
    const participantes = new Set((links ?? []).filter((l) => l.relation === "participante").map((l) => l.profile_id as string));
    return { tokens: (tokens ?? []) as { token: string; plataforma: string; profile_id: string }[], participantes };
  }

  async function mandar(tokens: { token: string; plataforma: string }[], p: Push) {
    let enviados = 0;
    for (const t of tokens) {
      const r = await enviarPush(t.plataforma, t.token, p);
      if (r.ok) enviados++;
      else if (r.tokenInvalido) await admin.from("push_tokens").delete().eq("token", t.token);
    }
    return enviados;
  }

  if (e.accion === "registro") {
    if (!e.taskId) return json({ error: "Falta la actividad." }, 400);
    const { data: tarea } = await admin.from("plan_tasks").select("id, estado, plans!inner(patient_id)").eq("id", e.taskId).maybeSingle();
    const plan = tarea ? (Array.isArray(tarea.plans) ? tarea.plans[0] : tarea.plans) : null;
    const patientId = plan?.patient_id as string | undefined;
    if (!tarea || !patientId) return json({ error: "Actividad inexistente." }, 404);
    const { data: vinculo } = await admin.from("patient_links").select("profile_id").eq("patient_id", patientId).eq("profile_id", user.id).limit(1);
    if (!vinculo?.length) return json({ error: "Sin acceso." }, 403);
    // Solo si de verdad quedó registrada.
    if (tarea.estado === "pendiente" || tarea.estado === "futuro") return json({ ok: true, enviados: 0 });
    const { tokens } = await telefonos(patientId);
    const otros = tokens.filter((t) => t.token !== e.token);
    const enviados = await mandar(otros, { titulo: "", cuerpo: "", silencioso: true, cancelar: [idActividad(patientId, tarea.id as string), idPospuesto(patientId, tarea.id as string)] });
    return json({ ok: true, enviados });
  }

  if (e.accion === "cambio") {
    if (!e.patientId) return json({ error: "Falta la persona." }, 400);
    const { data: caller } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (caller?.role !== "profesional" && caller?.role !== "equipo") return json({ error: "Solo el equipo clínico." }, 403);
    const { tokens, participantes } = await telefonos(e.patientId);
    let enviados = 0;
    const quitadas = (e.quitadas ?? []).filter((x) => typeof x === "string");
    if (quitadas.length) {
      enviados += await mandar(tokens, { titulo: "", cuerpo: "", silencioso: true, cancelar: quitadas.flatMap((id) => [idActividad(e.patientId!, id), idPospuesto(e.patientId!, id)]) });
    }
    const n = Math.max(0, Math.floor(e.agregadas ?? 0));
    const q = Math.max(0, Math.floor(e.visibles ?? 0));
    // Con la app abierta, lo agregado entra en los avisos al instante.
    if (n > 0) enviados += await mandar(tokens, { titulo: "", cuerpo: "", silencioso: true, cancelar: [] });
    if ((n > 0 || q > 0) && ctl.app_semana) {
      const cuentas = [...new Set(tokens.map((t) => t.profile_id))];
      const [conWa, { data: pac }] = await Promise.all([
        cuentasConWhatsapp(admin, cuentas),
        admin.from("patients").select("nombre, avisos_participante").eq("id", e.patientId).maybeSingle(),
      ]);
      const primer = ((pac?.nombre as string) ?? "").split(" ")[0] || "la persona";
      const desde = new Date(Date.now() + JUNTAR_MIN * 60_000);
      for (const id of cuentas) {
        const propia = participantes.has(id);
        if (conWa.has(id) || (propia && pac?.avisos_participante === false)) continue;
        // El equipo suele hacer varios cambios seguidos: se suman en un solo
        // aviso, 10 minutos después del último.
        const { data: previa } = await admin
          .from("push_log")
          .select("id, payload, enviar_desde")
          .eq("profile_id", id)
          .eq("patient_id", e.patientId)
          .eq("tipo", "cambio")
          .eq("estado", "pendiente")
          .limit(1)
          .maybeSingle();
        const antes = (previa?.payload ?? {}) as { agregadas?: number; quitadas?: number };
        const agregadas = (antes.agregadas ?? 0) + n;
        const quitadasN = (antes.quitadas ?? 0) + q;
        const push = {
          titulo: propia ? "Cambió tu semana" : `Cambió la semana de ${primer}`,
          cuerpo: textoCambio(agregadas, quitadasN),
          ruta: propia ? "/app/participante/hoy" : "/app/plan",
          reprogramar: true,
          agregadas,
          quitadas: quitadasN,
        };
        if (previa) {
          const cuando = new Date(Math.max(desde.getTime(), new Date(previa.enviar_desde as string).getTime()));
          const { data: sumada } = await admin
            .from("push_log")
            .update({ payload: { ...push, tipo: "cambio", patientId: e.patientId }, enviar_desde: cuando.toISOString() })
            .eq("id", previa.id)
            .eq("estado", "pendiente")
            .select("id");
          if (sumada?.length) continue;
        }
        await avisar(admin, { profileId: id, patientId: e.patientId, tipo: "cambio", clave: `${e.patientId}|${crypto.randomUUID()}`, push, desde });
      }
    }
    return json({ ok: true, enviados });
  }

  return json({ error: "Acción desconocida." }, 400);
});
