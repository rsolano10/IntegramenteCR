// Mantiene al día los avisos programados en los teléfonos cuando algo
// cambia fuera de ese teléfono (rediseño de avisos, 2026-12-02):
//   - «registro»: alguien de la familia (o el participante) registró una
//     actividad. A los otros teléfonos vinculados a esa persona les llega
//     un push silencioso que cancela el aviso de esa actividad (en iPhone,
//     también con la app cerrada; ver AppDelegate.swift).
//   - «cambio»: la clínica agregó o quitó actividades de una semana ya
//     publicada. Lo quitado se cancela en silencio; lo agregado (si no se
//     avisó ya con mensaje) llega como aviso visible «Cambió la semana».
// Sin contenido clínico en el push: solo títulos de la app y los ids.
import { createClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { enviarPush, type Push } from "../_shared/push.ts";
import { idActividad, idPospuesto } from "../_shared/avisosIds.ts";
import { cuentasConWhatsapp } from "../_shared/avisosApp.ts";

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
    if (n > 0 && ctl.app_semana) {
      const [conWa, { data: pac }] = await Promise.all([
        cuentasConWhatsapp(admin, [...new Set(tokens.map((t) => t.profile_id))]),
        admin.from("patients").select("nombre, avisos_participante").eq("id", e.patientId).maybeSingle(),
      ]);
      const primer = ((pac?.nombre as string) ?? "").split(" ")[0] || "la persona";
      const que = n === 1 ? "Se agregó una actividad" : `Se agregaron ${n} actividades`;
      for (const t of tokens) {
        if (conWa.has(t.profile_id)) continue;
        const propia = participantes.has(t.profile_id);
        if (propia && pac?.avisos_participante === false) continue;
        enviados += await mandar([t], {
          titulo: propia ? "Cambió tu semana" : `Cambió la semana de ${primer}`,
          cuerpo: `${que}. Tocá para ver la semana.`,
          ruta: propia ? "/app/participante/hoy" : "/app/hoy",
          tipo: "cambio",
          reprogramar: true,
        });
      }
    }
    return json({ ok: true, enviados });
  }

  return json({ error: "Acción desconocida." }, 400);
});
