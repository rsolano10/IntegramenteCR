import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";
import { HORIZONTE_DIAS, construirAvisos, type Aviso, type PersonaConPlanes, type Servicios } from "./avisosPlan";
import { elegirPacienteActivo } from "./pacienteActivo";

// Avisos locales de la app instalable: al abrir la app (o volver a ella, o
// registrar una actividad), el teléfono programa sus propios recordatorios
// con lo que ya sabe de las semanas publicadas. Mismos momentos y textos
// que WhatsApp: 8:00 a.m. y 2:45 p.m. con la siguiente actividad pendiente
// del día y 7:00 p.m. con qué preparar para mañana. El último día de la
// última semana, un respaldo para abrir la app y ver la próxima.
// Se usa en modo «local» y «ambos» (Administración → Servicios). La web no
// usa nada de esto.

const CANAL = "recordatorios";

// Se devuelve el módulo, nunca el complemento: un complemento de Capacitor
// devuelto desde una función async se toma como promesa (su «then» no
// existe en el teléfono) y la llamada fallaba en silencio.
async function modulo() {
  return import("@capacitor/local-notifications");
}

let iniciado = false;
let enCurso: Promise<void> | null = null;

// Escucha el toque en un aviso y la vuelta a la app (una sola vez).
async function iniciar() {
  if (iniciado) return;
  iniciado = true;
  const { LocalNotifications: LN } = await modulo();
  if (plataforma === "android") {
    await LN.createChannel({ id: CANAL, name: "Recordatorios de actividades", importance: 4, visibility: 1 }).catch(() => {});
  }
  await LN.addListener("localNotificationActionPerformed", ({ notification }) => {
    const extra = notification.extra as { ruta?: string; patientId?: string } | undefined;
    const uid = supabase.auth.getSession().then(({ data }) => data.session?.user.id ?? null);
    uid.then((u) => {
      if (u && extra?.patientId) elegirPacienteActivo(u, extra.patientId);
      if (extra?.ruta) irARuta(extra.ruta);
    });
  });
  const { App } = await import("@capacitor/app");
  await App.addListener("resume", () => {
    reprogramarAvisos().catch(() => {});
  });
  window.addEventListener("avisos:reprogramar", () => {
    reprogramarAvisos().catch(() => {});
  });
}

async function calcular(): Promise<Aviso[] | null> {
  const { data: serv } = await supabase.rpc("servicios_activos");
  const s = (serv ?? {}) as Servicios;
  if (s.avisos_app !== "local" && s.avisos_app !== "ambos") return null;
  const ahora = new Date();
  const { data: personas } = await supabase.rpc("my_patients");
  const conPlanes: PersonaConPlanes[] = [];
  for (const p of (personas ?? []) as { id: string; nombre: string; relation: string }[]) {
    const { data: planes } = await supabase
      .from("plans")
      .select("id, publish_at, plan_tasks(id, dia, hora, titulo, estado, media_resources(materiales))")
      .eq("patient_id", p.id)
      .eq("status", "published")
      .gte("publish_at", new Date(ahora.getTime() - 9 * 86400_000).toISOString())
      .lte("publish_at", new Date(ahora.getTime() + HORIZONTE_DIAS * 86400_000).toISOString())
      .order("publish_at", { ascending: true });
    conPlanes.push({ ...p, planes: (planes ?? []) as PersonaConPlanes["planes"] });
  }
  return construirAvisos(s, conPlanes, ahora);
}

// Borra los avisos programados y los vuelve a programar con lo último.
export async function reprogramarAvisos() {
  if (!esNativa) return;
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      await iniciar();
      const { LocalNotifications: LN } = await modulo();
      const avisos = await calcular();
      const pendientes = await LN.getPending();
      if (pendientes.notifications.length) await LN.cancel({ notifications: pendientes.notifications.map((n) => ({ id: n.id })) });
      if (!avisos?.length) return;
      let permiso = await LN.checkPermissions();
      if (permiso.display === "prompt" || permiso.display === "prompt-with-rationale") permiso = await LN.requestPermissions();
      if (permiso.display !== "granted") return;
      await LN.schedule({
        notifications: avisos.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          schedule: { at: a.at, allowWhileIdle: true },
          extra: a.extra,
          channelId: plataforma === "android" ? CANAL : undefined,
          smallIcon: "ic_stat_aviso",
          iconColor: "#3f6a70",
        })),
      });
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
}

// Al cerrar sesión: el teléfono deja de avisar lo de esta cuenta.
export async function borrarAvisos() {
  if (!esNativa) return;
  try {
    const { LocalNotifications: LN } = await modulo();
    const pendientes = await LN.getPending();
    if (pendientes.notifications.length) await LN.cancel({ notifications: pendientes.notifications.map((n) => ({ id: n.id })) });
  } catch {
    // Nada programado.
  }
}

// Para la web y el resto de la app: pedir que se reprogramen (por ejemplo,
// después de registrar una actividad). En la web no hace nada.
export function pedirReprogramarAvisos() {
  if (esNativa) window.dispatchEvent(new Event("avisos:reprogramar"));
}
