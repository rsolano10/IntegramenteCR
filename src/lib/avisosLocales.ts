import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";
import { HORIZONTE_DIAS, construirAvisos, pendientesDeHoy, type Aviso, type PersonaConPlanes, type Servicios } from "./avisosPlan";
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

async function calcular(): Promise<{ avisos: Aviso[] | null; pendientesHoy: number }> {
  const { data: serv } = await supabase.rpc("servicios_activos");
  const s = (serv ?? {}) as Servicios;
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
  return { avisos: construirAvisos(s, conPlanes, ahora), pendientesHoy: pendientesDeHoy(conPlanes, ahora) };
}

// El número en el ícono de la app: lo que queda sin registrar hoy. Se
// actualiza al abrir la app, al volver a ella y al registrar.
async function ponerNumeroIcono(n: number) {
  try {
    const { Badge } = await import("@capawesome/capacitor-badge");
    if (n > 0) await Badge.set({ count: n });
    else await Badge.clear();
  } catch {
    // Sin número en el ícono (no es grave).
  }
}

// Borra los avisos programados y los vuelve a programar con lo último.
export async function reprogramarAvisos() {
  if (!esNativa) return;
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      await iniciar();
      const { LocalNotifications: LN } = await modulo();
      const { avisos, pendientesHoy } = await calcular();
      // El permiso se pide en el momento justo (la hoja de semana nueva o
      // Mi cuenta → Avisos), nunca de golpe al abrir la app.
      const permiso = await LN.checkPermissions();
      if (permiso.display === "granted") await ponerNumeroIcono(pendientesHoy);
      const pendientes = await LN.getPending();
      if (pendientes.notifications.length) await LN.cancel({ notifications: pendientes.notifications.map((n) => ({ id: n.id })) });
      if (!avisos?.length) return;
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
  await ponerNumeroIcono(0);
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

export type EstadoAvisos = "activos" | "sin-pedir" | "bloqueados";

// Si el teléfono puede avisar de las actividades: null en la web o cuando la
// clínica no usa avisos en el teléfono (Administración → Servicios).
export async function estadoAvisos(): Promise<EstadoAvisos | null> {
  if (!esNativa) return null;
  try {
    const { data: serv } = await supabase.rpc("servicios_activos");
    const modo = ((serv ?? {}) as Servicios).avisos_app;
    if (modo !== "local" && modo !== "ambos" && modo !== "push") return null;
    const { LocalNotifications: LN } = await modulo();
    const p = await LN.checkPermissions();
    if (p.display === "granted") return "activos";
    if (p.display === "denied") return "bloqueados";
    return "sin-pedir";
  } catch {
    return null;
  }
}

// «Sí, avisame»: pide el permiso del teléfono y programa los avisos.
export async function activarAvisos(): Promise<EstadoAvisos | null> {
  if (!esNativa) return null;
  try {
    const { LocalNotifications: LN } = await modulo();
    let p = await LN.checkPermissions();
    if (p.display === "prompt" || p.display === "prompt-with-rationale") p = await LN.requestPermissions();
    if (p.display !== "granted") return p.display === "denied" ? "bloqueados" : "sin-pedir";
    await reprogramarAvisos().catch(() => {});
    // El mismo permiso sirve para los avisos del servidor: registrar el teléfono.
    import("./push").then(({ activarPush }) => activarPush()).catch(() => {});
    return "activos";
  } catch {
    return null;
  }
}
