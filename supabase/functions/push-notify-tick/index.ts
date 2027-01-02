// Avisos del servidor a la app instalable. Lo invoca pg_cron cada 10 minutos
// (x-cron-secret) y, al instante, la base cuando alguien toca «Necesito
// ayuda» ({ pedidoAyuda }). Los recordatorios con hora los programa cada
// teléfono (src/lib/avisosLocales.ts). Acá:
//   - lo que quedó en cola (de noche) o falló: se manda o se reintenta;
//   - el día en que empieza una semana: que ya está lista;
//   - un mensaje del equipo sobre la semana;
//   - la semana gratis: dos días antes y el último día;
//   - la mensualidad: tres días antes de que venza;
//   - una semana nueva que el teléfono todavía no conoce (nadie abrió la
//     app): un recordatorio por día, a la hora de la primera actividad.
// Lo de la semana gratis, el mensaje del equipo y el pedido de ayuda van por
// correo si la cuenta no tiene un teléfono con avisos.
import { planDeFecha } from "../_shared/planVigente.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { avisar, CR_OFFSET_HOURS, entregar, MAX_INTENTOS, type AvisoServidor, type Fila } from "../_shared/avisar.ts";
import { cuentasConWhatsapp } from "../_shared/avisosApp.ts";
import { controlServicios } from "../_shared/control.ts";
import { brandedEmail, escapeHtml, sendMail } from "../_shared/correo.ts";
import { pushConfigurado } from "../_shared/push.ts";

const CRON_SECRET = Deno.env.get("CRON_SECRET");
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://encasa.integramentecr.com";
const DIAS_BY_WEEKDAY = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const HORA = 3600_000;
const DIA = 24 * HORA;

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// Mismas reglas que whatsapp-notify-tick (este runtime no importa de ahí).
type Answers = Record<string, string | string[]>;
function nombreConTratamiento(a: Answers, fallback: string): string {
  const nombre = typeof a.nombre_participante === "string" ? (a.nombre_participante.trim().split(/\s+/)[0] ?? "") : "";
  if (!nombre) return fallback.trim().split(/\s+/)[0] || fallback;
  if (a.tratamiento_preferido === "don_dona") return `${a.tratamiento_genero === "dona" ? "doña" : "don"} ${nombre}`;
  return nombre;
}
async function persona(patientId: string): Promise<{ nombre: string; avisosParticipante: boolean }> {
  const [{ data: p }, { data: ans }] = await Promise.all([
    admin.from("patients").select("nombre, avisos_participante").eq("id", patientId).maybeSingle(),
    admin.from("onboarding_answers").select("answers").eq("patient_id", patientId).maybeSingle(),
  ]);
  return { nombre: nombreConTratamiento((ans?.answers ?? {}) as Answers, (p?.nombre as string) ?? "la persona"), avisosParticipante: p?.avisos_participante !== false };
}
const enPared = (d: Date) => new Date(d.getTime() - CR_OFFSET_HOURS * HORA);
const fechaCR = (d: Date) => enPared(d).toISOString().slice(0, 10);

// La familia; si la persona hizo la cuenta para sí misma, ella.
async function responsables(patientId: string): Promise<{ id: string; propia: boolean }[]> {
  const { data } = await admin.from("patient_links").select("profile_id, relation, profiles!inner(is_active)").eq("patient_id", patientId).in("relation", ["familiar_admin", "participante"]).eq("profiles.is_active", true);
  const fam = (data ?? []).filter((l) => l.relation === "familiar_admin");
  return (fam.length ? fam : (data ?? [])).map((l) => ({ id: l.profile_id as string, propia: l.relation === "participante" }));
}

// Al teléfono; si la cuenta no tiene uno con avisos, por correo.
async function avisarOCorreo(a: AvisoServidor, porCorreo: boolean, correo: { asunto: string; titulo: string; html: string; boton: string }, siempre = false): Promise<string> {
  let r: string;
  if (porCorreo) {
    const { data } = await admin
      .from("push_log")
      .upsert({ profile_id: a.profileId, patient_id: a.patientId, tipo: a.tipo, clave: a.clave, estado: "sin_telefono" }, { onConflict: "profile_id,tipo,clave", ignoreDuplicates: true })
      .select("id");
    r = data?.length ? "sin_telefono" : "ya";
  } else r = await avisar(admin, a);
  if (r !== "sin_telefono" && !(siempre && r === "fallido")) return r;
  const { data: u } = await admin.auth.admin.getUserById(a.profileId);
  const email = u?.user?.email;
  if (!email) return "sin_correo";
  const error = await sendMail(email, `${correo.asunto} · IntegraMente en Casa`, brandedEmail(correo.titulo, correo.html, { label: correo.boton, url: `${SITE_URL}${a.push.ruta}` }), siempre);
  if (error) console.error("correo", a.tipo, error);
  return error ? "correo_fallido" : "correo";
}

// «Necesito ayuda»: a toda la familia, a cualquier hora, haya elegido el
// canal que haya elegido y aunque los otros avisos estén apagados.
async function pedidoDeAyuda(id: string) {
  const { data: pedido } = await admin.from("pedidos_ayuda").select("id, patient_id, visto_at, created_at").eq("id", id).maybeSingle();
  if (!pedido || pedido.visto_at) return { nota: "sin pedido" };
  const patientId = pedido.patient_id as string;
  const { nombre } = await persona(patientId);
  const quienes = (await responsables(patientId)).filter((x) => !x.propia);
  return Promise.all(
    quienes.map((q) =>
      avisarOCorreo(
        {
          profileId: q.id,
          patientId,
          tipo: "ayuda",
          clave: pedido.id as string,
          urgente: true,
          push: { titulo: `${nombre} pidió ayuda`, cuerpo: "Tocó «Necesito ayuda» en la app. Llamá o acercate a ver qué necesita.", ruta: "/app/hoy" },
        },
        false,
        {
          asunto: `${nombre} pidió ayuda`,
          titulo: `${escapeHtml(nombre)} pidió ayuda`,
          html: `<p style="margin:0;">Tocó «Necesito ayuda» en la app. Llamá o acercate a ver qué necesita.</p>`,
          boton: "Abrir la app",
        },
        true,
      ),
    ),
  );
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return new Response("No autorizado.", { status: 401 });
  const cuerpo = (await req.json().catch(() => ({}))) as { pedidoAyuda?: string };
  if (cuerpo.pedidoAyuda) return Response.json({ ayuda: await pedidoDeAyuda(cuerpo.pedidoAyuda) });

  const resumen: Record<string, number> = {};
  const contar = (tipo: string, r: string) => {
    if (r !== "ya") resumen[`${tipo}:${r}`] = (resumen[`${tipo}:${r}`] ?? 0) + 1;
  };
  const ctl = await controlServicios();
  const conf = pushConfigurado();
  const conPush = ctl.push_activo !== false && (conf.android || conf.ios);
  const ahora = new Date();
  const hoy = fechaCR(ahora);
  const hora = enPared(ahora).getUTCHours();
  // Una parte que falla no frena a las otras.
  const parte = async (nombre: string, f: () => Promise<void>) => {
    try {
      await f();
    } catch (e) {
      console.error(nombre, e instanceof Error ? e.message : e);
      contar(nombre, "error");
    }
  };

  // Lo que estaba en cola y lo que falló. «Necesito ayuda», también con los
  // avisos apagados.
  await parte("cola", async () => {
    let q = admin
      .from("push_log")
      .select("id, profile_id, patient_id, tipo, payload, intentos")
      .in("estado", ["pendiente", "fallido"])
      .not("payload", "is", null)
      .lt("intentos", MAX_INTENTOS)
      .lte("enviar_desde", ahora.toISOString())
      .gte("created_at", new Date(ahora.getTime() - 36 * HORA).toISOString())
      .order("enviar_desde")
      .limit(200);
    if (!conPush) q = q.eq("tipo", "ayuda");
    const { data } = await q;
    for (const f of (data ?? []) as Fila[]) contar(f.tipo, await entregar(admin, f));
  });

  // Quién tiene un teléfono con la app y eligió que avise la app.
  const { data: tokens } = await admin.from("push_tokens").select("profile_id, profiles!inner(is_active)").eq("profiles.is_active", true);
  const conTelefono = new Set(conPush ? (tokens ?? []).map((t) => t.profile_id as string) : []);
  for (const id of await cuentasConWhatsapp(admin, [...conTelefono])) conTelefono.delete(id);

  // La semana gratis: quedan dos días, y el último (desde las 10 a.m.).
  if (hora >= 10 && hora < 20)
    await parte("demo", async () => {
      const { data } = await admin
        .from("patients")
        .select("id, demo_fin")
        .is("pagada_desde", null)
        .is("rechazada_en", null)
        .gt("demo_fin", ahora.toISOString())
        .lte("demo_fin", new Date(ahora.getTime() + 2 * DIA).toISOString());
      for (const p of data ?? []) {
        const fin = new Date(p.demo_fin as string);
        const ultimo = fin.getTime() - ahora.getTime() <= DIA;
        const cuando = fechaCR(fin) === hoy ? "hoy" : "mañana";
        const titulo = ultimo ? `Tu semana gratis termina ${cuando}` : "Te quedan dos días de la semana gratis";
        const texto = "Si querés seguir, podés activar el programa desde la app. Si no, no hay nada que cancelar.";
        for (const q of await responsables(p.id as string))
          contar(
            "demo",
            await avisarOCorreo(
              { profileId: q.id, patientId: p.id as string, tipo: "demo", clave: `${p.id}|${p.demo_fin}|${ultimo ? 1 : 2}`, push: { titulo, cuerpo: texto, ruta: `${q.propia ? "/app/participante/hoy" : "/app/hoy"}?avisos=1` } },
              !conTelefono.has(q.id),
              { asunto: titulo, titulo, html: `<p style="margin:0;">${texto}</p>`, boton: "Abrir la app" },
            ),
          );
      }
    });

  // La mensualidad vence en los próximos tres días: un aviso por período.
  if (ctl.aviso_pago && hora >= 10 && hora < 20)
    await parte("pago", async () => {
      const { data } = await admin
        .from("patients")
        .select("id, pagado_hasta")
        .is("rechazada_en", null)
        .gte("pagado_hasta", hoy)
        .lte("pagado_hasta", fechaCR(new Date(ahora.getTime() + 3 * DIA)));
      for (const p of data ?? []) {
        const dia = new Date(`${p.pagado_hasta}T12:00:00Z`).toLocaleDateString("es-CR", { day: "numeric", month: "long", timeZone: "UTC" });
        const titulo = p.pagado_hasta === hoy ? "Tu mensualidad vence hoy" : `Tu mensualidad vence el ${dia}`;
        const texto = "Podés pagarla por SINPE Móvil o transferencia. Si ya la pagaste, no hace falta hacer nada.";
        for (const q of await responsables(p.id as string))
          contar(
            "pago",
            await avisarOCorreo(
              { profileId: q.id, patientId: p.id as string, tipo: "pago", clave: `${p.id}|${p.pagado_hasta}`, push: { titulo, cuerpo: texto, ruta: q.propia ? "/app/participante/hoy" : "/app/hoy" } },
              !conTelefono.has(q.id),
              { asunto: titulo, titulo, html: `<p style="margin:0;">${texto}</p>`, boton: "Abrir la app" },
            ),
          );
      }
    });

  // El equipo revisó la semana y dejó un mensaje (en las últimas 2 horas).
  await parte("mensaje", async () => {
    const { data } = await admin
      .from("plans")
      .select("id, patient_id")
      .not("feedback_mensaje", "is", null)
      .gte("reviewed_at", new Date(ahora.getTime() - 2 * HORA).toISOString());
    for (const pl of data ?? []) {
      const { nombre } = await persona(pl.patient_id as string);
      for (const q of await responsables(pl.patient_id as string)) {
        const cuerpo = q.propia ? "Es sobre tu semana. Tocá para leerlo." : `Es sobre la semana de ${nombre}. Tocá para leerlo.`;
        contar(
          "mensaje",
          await avisarOCorreo(
            { profileId: q.id, patientId: pl.patient_id as string, tipo: "mensaje", clave: pl.id as string, push: { titulo: "El equipo te dejó un mensaje", cuerpo, ruta: `${q.propia ? "/app/participante" : "/app"}/resumen?plan=${pl.id}` } },
            !conTelefono.has(q.id),
            { asunto: "El equipo te dejó un mensaje", titulo: "El equipo te dejó un mensaje", html: `<p style="margin:0;">${q.propia ? "Es sobre tu semana." : `Es sobre la semana de ${escapeHtml(nombre)}.`} Podés leerlo en la app.</p>`, boton: "Leer el mensaje" },
          ),
        );
      }
    }
  });

  // Nutrición: la nutricionista aprobó un menú o un resumen, o confirmó una
  // medición (en las últimas 2 horas). Uno por persona y por día.
  await parte("nutricion", async () => {
    const desde = new Date(ahora.getTime() - 2 * HORA).toISOString();
    const [menus, resumenes, mediciones] = await Promise.all([
      admin.from("menus_semana").select("patient_id").eq("estado", "aprobado").gte("aprobado_en", desde),
      admin.from("resumenes_nutricion").select("patient_id").eq("estado", "aprobado").gte("aprobado_en", desde),
      admin.from("composicion_corporal").select("patient_id").eq("estado", "confirmada").gte("confirmada_en", desde),
    ]);
    const conMenu = new Set((menus.data ?? []).map((x) => x.patient_id as string));
    const personas = new Set([...conMenu, ...[...(resumenes.data ?? []), ...(mediciones.data ?? [])].map((x) => x.patient_id as string)]);
    for (const patientId of personas) {
      const { data: activa } = await admin.rpc("nutricion_activa", { p_patient: patientId });
      if (!activa) continue;
      const { nombre } = await persona(patientId);
      const titulo = conMenu.has(patientId) ? "Hay un menú nuevo" : "Hay novedades en Mediciones";
      for (const q of await responsables(patientId)) {
        const cuerpo = q.propia ? "Lo preparó tu nutricionista. Tocá para verlo." : `Lo preparó la nutricionista de ${nombre}. Tocá para verlo.`;
        contar(
          "nutricion",
          await avisarOCorreo(
            { profileId: q.id, patientId, tipo: "mensaje", clave: `nutricion|${patientId}|${hoy}`, push: { titulo, cuerpo, ruta: `${q.propia ? "/app/participante" : "/app"}/nutricion/${conMenu.has(patientId) ? "menu" : "mediciones"}` } },
            !conTelefono.has(q.id),
            { asunto: titulo, titulo, html: `<p style="margin:0;">Está en la app, en Herramientas, dentro de Nutrición.</p>`, boton: "Abrir la app" },
          ),
        );
      }
    }
  });

  if (!conTelefono.size) return Response.json(resumen);

  // Las semanas en curso de cada cuenta con teléfono.
  const ids = [...conTelefono];
  const [{ data: links }, { data: telefonos }, { data: prefs }] = await Promise.all([
    admin.from("patient_links").select("patient_id, profile_id, relation").in("profile_id", ids).in("relation", ["familiar_admin", "participante"]),
    admin.from("avisos_telefonos").select("profile_id, planes, actualizado_en").in("profile_id", ids),
    admin.from("preferencias_avisos").select("profile_id, actividad").in("profile_id", ids),
  ]);
  const sinActividad = new Set((prefs ?? []).filter((p) => p.actividad === false).map((p) => p.profile_id as string));

  await parte("semana", async () => {
    for (const link of links ?? []) {
      const profileId = link.profile_id as string;
      const patientId = link.patient_id as string;
      const propia = link.relation === "participante";
      const { data: plans } = await admin
        .from("plans")
        .select("id, publish_at, origen")
        .eq("patient_id", patientId)
        .eq("status", "published")
        .lte("publish_at", ahora.toISOString())
        .gte("publish_at", new Date(ahora.getTime() - 8 * DIA).toISOString())
        .order("publish_at", { ascending: false });
      if (!plans?.length) continue;
      const { nombre, avisosParticipante } = await persona(patientId);
      // El teléfono del participante: solo si la familia dejó sus avisos encendidos.
      if (propia && !avisosParticipante) continue;

      for (const pl of plans) {
        if (ctl.app_semana === false || fechaCR(new Date(pl.publish_at as string)) !== hoy) continue;
        contar(
          "semana",
          await avisar(admin, {
            profileId,
            patientId,
            tipo: "semana",
            clave: `${patientId}|${pl.id}`,
            push: { titulo: propia ? "Tu semana ya está lista" : `La semana de ${nombre} ya está lista`, cuerpo: "Tocá para ver las actividades de estos días.", ruta: propia ? "/app/participante/hoy" : "/app/plan", reprogramar: true },
          }),
        );
      }

      // El teléfono no conoce esta semana (nadie abrió la app desde que se
      // publicó): avisa el servidor. Solo versiones que informan qué conocen,
      // y como mucho una semana: después queda la invitación semanal.
      const suyos = (telefonos ?? []).filter((t) => t.profile_id === profileId);
      const ultimaVez = Math.max(0, ...suyos.map((t) => new Date(t.actualizado_en as string).getTime()));
      if (!suyos.length || ctl.app_actividad === false || sinActividad.has(profileId) || ahora.getTime() - ultimaVez > 7 * DIA) continue;
      const vigente = planDeFecha(plans as { id: string; publish_at: string; origen: string | null }[], hoy, ahora);
      const nuevos = plans.filter((pl) => pl.id === vigente?.id && !suyos.some((t) => ((t.planes as string[]) ?? []).includes(pl.id as string)));
      if (!nuevos.length) continue;
      const { data: tareas } = await admin.from("plan_tasks").select("id, plan_id, dia, hora, titulo").in("plan_id", nuevos.map((p) => p.id)).in("estado", ["pendiente", "futuro"]);
      const deHoy = (tareas ?? [])
        .filter((t) => {
          const inicio = enPared(new Date(nuevos.find((p) => p.id === t.plan_id)!.publish_at as string));
          const dif = (DIAS_BY_WEEKDAY.indexOf(t.dia as string) - inicio.getUTCDay() + 7) % 7;
          return new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate() + dif)).toISOString().slice(0, 10) === hoy && /^\d{2}:\d{2}/.test((t.hora as string) ?? "");
        })
        .sort((a, b) => ((a.hora as string) < (b.hora as string) ? -1 : 1));
      if (!deHoy.length) continue;
      const [hh, mm] = (deHoy[0].hora as string).split(":").map(Number);
      const desde = Date.parse(`${hoy}T00:00:00Z`) + (CR_OFFSET_HOURS + hh) * HORA + mm * 60_000;
      if (ahora.getTime() < desde || ahora.getTime() > desde + HORA) continue;
      const una = deHoy.length === 1;
      contar(
        "recordatorio",
        await avisar(admin, {
          profileId,
          patientId,
          tipo: "recordatorio",
          clave: `${patientId}|${hoy}`,
          push: {
            titulo: una ? `Ahora: ${deHoy[0].titulo}` : propia ? `Hoy: ${deHoy.length} actividades` : `Hoy con ${nombre}: ${deHoy.length} actividades`,
            cuerpo: una ? (propia ? "Tocá para empezar." : `Con ${nombre}. Tocá para empezar.`) : `La primera es «${deHoy[0].titulo}».`,
            ruta: una ? `${propia ? "/app/participante/actividad" : "/app/hoy/actividad"}/${deHoy[0].id}` : propia ? "/app/participante/hoy" : "/app/hoy",
            reprogramar: true,
          },
        }),
      );
    }
  });
  return Response.json(resumen);
});
