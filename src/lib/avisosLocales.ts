import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";
import { HORIZONTE_DIAS, PREFERENCIAS_POR_DEFECTO, construirAvisos, pendientesDeHoy, type Aviso, type PersonaConPlanes, type Preferencias, type Servicios } from "./avisosPlan";
import { elegirPacienteActivo } from "./pacienteActivo";
import { hoyLocal, tocaMedir } from "./nutricion";
import type { NutricionPersona } from "./useNutricion";
import { estadoDelDia, type EstadoDia } from "./menuNutricion";
import { citaVigente, type Cita } from "./cita";
import { actualizarWidget, limpiarFueraDeLaApp, sincronizarCalendario } from "./integracionesNativas";

// Avisos del teléfono (app instalable): al abrir la app, al volver a ella y
// al registrar una actividad, el teléfono programa sus propios avisos con
// lo que sabe de las semanas publicadas: las actividades (con
// [Empezar] y [En 30 min]), el cierre del día y lo demás.
// El cálculo, con tests, está en avisosPlan.ts. Push queda para lo que
// cambia (push.ts) y WhatsApp se calla mientras la app avise.
// La web no usa nada de esto.

// Una categoría por tipo (Android: se silencia cada una desde Ajustes). El
// id «recordatorios» es el de siempre: conserva lo que cada quien eligió.
export const CANALES = [
  { id: "ayuda", name: "Pedidos de ayuda", description: "Cuando la persona que acompañás toca «Necesito ayuda».", importance: 5, visibility: 1 },
  { id: "recordatorios", name: "Actividades", description: "Las actividades del día y el cierre.", importance: 4, visibility: 1 },
  { id: "comida", name: "Comida y agua", description: "El recordatorio para anotar la comida y el agua.", importance: 3, visibility: 1 },
  { id: "cuenta", name: "Semana y cuenta", description: "Semana nueva, cambios, mensajes del equipo y tu cuenta.", importance: 4, visibility: 1 },
] as const;
const canalDe = (tipo: string | undefined) => (plataforma !== "android" ? undefined : tipo === "comida" ? "comida" : "recordatorios");
const POSPONER_MIN = 30;

// Se devuelve el módulo, nunca el complemento: un complemento de Capacitor
// devuelto desde una función async se toma como promesa (su «then» no
// existe en el teléfono) y la llamada fallaba en silencio.
async function modulo() {
  return import("@capacitor/local-notifications");
}

let iniciado = false;
let enCurso: Promise<void> | null = null;

// Qué se hace con los avisos, para saber si sirven (sin contenido).
export function registrarEventoAviso(origen: "local" | "push", tipo: string | undefined, accion: "abrir" | "empezar" | "posponer") {
  supabase.rpc("registrar_evento_aviso", { p_origen: origen, p_tipo: tipo ?? "otro", p_accion: accion }).then(
    () => {},
    () => {},
  );
}

type ExtraAviso = Aviso["extra"];

// Escucha los toques y botones de los avisos y la vuelta a la app (una sola vez).
async function iniciar() {
  if (iniciado) return;
  iniciado = true;
  const { LocalNotifications: LN } = await modulo();
  if (plataforma === "android") {
    for (const c of CANALES) await LN.createChannel({ ...c }).catch(() => {});
  }
  // Los botones. Los dos abren la app: así funcionan siempre, aunque el
  // teléfono la haya cerrado (un botón «de fondo» no siempre llega a correr).
  await LN.registerActionTypes({
    types: [
      {
        id: "actividad",
        actions: [
          { id: "empezar", title: "Empezar", foreground: true },
          { id: "posponer", title: `En ${POSPONER_MIN} min`, foreground: true },
        ],
      },
      { id: "actividad-simple", actions: [{ id: "empezar", title: "Empezar", foreground: true }] },
    ],
  }).catch(() => {});
  await LN.addListener("localNotificationActionPerformed", ({ actionId, notification }) => {
    const extra = notification.extra as ExtraAviso | undefined;
    if (actionId === "posponer") {
      registrarEventoAviso("local", extra?.tipo, "posponer");
      posponer(notification.title ?? "", notification.body ?? "", extra).catch(() => {});
      return;
    }
    registrarEventoAviso("local", extra?.tipo, actionId === "empezar" ? "empezar" : "abrir");
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user.id ?? null;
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

// «En 30 min»: el mismo aviso, media hora después. La app queda abierta con
// la confirmación (ver AvisoBreve).
async function posponer(titulo: string, cuerpo: string, extra: ExtraAviso | undefined) {
  const { LocalNotifications: LN } = await modulo();
  const at = new Date(Date.now() + POSPONER_MIN * 60_000);
  await LN.schedule({
    notifications: [
      {
        id: extra?.posponerId ?? Math.floor(Math.random() * 1_000_000_000),
        title: titulo.replace(/^(Ahora|En 15 minutos): /, ""),
        body: cuerpo,
        schedule: { at, allowWhileIdle: true },
        extra,
        actionTypeId: "actividad",
        threadIdentifier: extra?.patientId ? `persona-${extra.patientId}` : undefined,
        group: extra?.patientId ? `persona-${extra.patientId}` : undefined,
        channelId: canalDe(extra?.tipo),
        smallIcon: "ic_stat_aviso",
        iconColor: "#3f6a70",
      },
    ],
  });
  const hora = at.toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?a\.?\s?m\.?/i, " a.m.").replace(/\s?p\.?\s?m\.?/i, " p.m.");
  window.dispatchEvent(new CustomEvent("aviso:breve", { detail: { texto: `Listo. Te avisamos de nuevo a las ${hora}.`, icono: "reloj" } }));
}

interface PreferenciasServidor extends Preferencias {
  // Si la familia no tocó «Comida y agua», a quién se le recuerda (objetivo
  // de nutrición). Sin el dato, se recuerda a todas las personas.
  comida_personas?: Record<string, boolean>;
  avisos_participante: Record<string, boolean>;
  con_familia?: Record<string, boolean>;
}

// Lo que manda el servidor, con lo que falte por defecto.
export function leerPreferencias(p: Partial<Preferencias>): Preferencias {
  const d = PREFERENCIAS_POR_DEFECTO;
  return {
    resumen: p.resumen ?? d.resumen,
    actividad: p.actividad ?? d.actividad,
    cierre: p.cierre ?? d.cierre,
    comida: p.comida ?? d.comida,
    anticipacion: p.anticipacion === 15 ? 15 : 0,
    canal: p.canal ?? d.canal,
    silencio_desde: p.silencio_desde ?? d.silencio_desde,
    silencio_hasta: p.silencio_hasta ?? d.silencio_hasta,
    cierre_hora: p.cierre_hora ?? d.cierre_hora,
  };
}

// Con Nutrición activa, su próxima cita (undefined si no la tiene).
async function areaActiva(patientId: string, hoy: string): Promise<{ cita: Cita | null } | undefined> {
  const { data: area, error } = await supabase.from("nutricion_area").select("activa, proxima_consulta, proxima_hora").eq("patient_id", patientId).maybeSingle();
  if (error || !area?.activa) return undefined;
  return { cita: citaVigente(area.proxima_consulta, area.proxima_hora, hoy) };
}
// Cómo va el menú de hoy. Si falla la consulta no se avisa: mejor eso que
// pedir evaluar un día sin menú.
async function menuDeHoy(patientId: string, hoy: string): Promise<EstadoDia> {
  const [menus, elecciones, nut] = await Promise.all([
    supabase.from("menus_semana").select("semana, contenido").eq("patient_id", patientId).eq("estado", "aprobado").lte("semana", hoy).order("semana", { ascending: false }).limit(1),
    supabase.from("menu_elecciones").select("fecha, momento, opcion").eq("patient_id", patientId).eq("fecha", hoy),
    supabase.rpc("nutricion_persona", { p_patient: patientId }),
  ]);
  if (menus.error || elecciones.error || nut.error) return "sin_menu";
  const n = nut.data as NutricionPersona | null;
  return estadoDelDia(menus.data ?? [], { elecciones: elecciones.data ?? [], ingesta: n?.ingesta ?? [], agua: n?.agua ?? [] }, hoy).estado;
}

async function calcular(): Promise<{ avisos: Aviso[] | null; pendientesHoy: number; hechas: Set<string>; personas: PersonaConPlanes[]; ahora: Date }> {
  const [{ data: serv }, { data: pref }, { data: personas }] = await Promise.all([
    supabase.rpc("servicios_activos"),
    supabase.rpc("preferencias_avisos"),
    supabase.rpc("my_patients"),
  ]);
  const s = (serv ?? {}) as Servicios;
  const pr = (pref ?? null) as PreferenciasServidor | null;
  const prefs: Preferencias = pr ? leerPreferencias(pr) : PREFERENCIAS_POR_DEFECTO;
  const ahora = new Date();
  const conPlanes: PersonaConPlanes[] = [];
  for (const p of (personas ?? []) as { id: string; nombre: string; relation: string }[]) {
    const { data: planes } = await supabase
      .from("plans")
      .select("id, publish_at, origen, family_reviewed_at, plan_tasks(id, dia, hora, titulo, estado, duracion, media_resources(materiales))")
      .eq("patient_id", p.id)
      .eq("status", "published")
      .gte("publish_at", new Date(ahora.getTime() - 9 * 86400_000).toISOString())
      .lte("publish_at", new Date(ahora.getTime() + (HORIZONTE_DIAS + 1) * 86400_000).toISOString())
      .order("publish_at", { ascending: true });
    // Para no recordar lo que ya está anotado (si falla, se recuerda igual).
    let comidaHoy: PersonaConPlanes["comidaHoy"];
    const nutricion = await areaActiva(p.id, hoyLocal(ahora));
    const menuHoy = nutricion && prefs.comida > 0 ? await menuDeHoy(p.id, hoyLocal(ahora)) : undefined;
    if (prefs.comida > 0 && !menuHoy && planes?.length) {
      const { data: nut } = await supabase.rpc("nutricion_persona", { p_patient: p.id });
      const n = nut as NutricionPersona | null;
      const hoy = hoyLocal(ahora);
      if (n) comidaHoy = { anotadas: n.ingesta.filter((x) => x.fecha === hoy).map((x) => x.comida), medir: tocaMedir(n.medidas, hoy) };
    }
    conPlanes.push({ ...p, comidaHoy, menuHoy, cita: nutricion?.cita, comida: pr?.comida_personas?.[p.id] ?? true, con_familia: pr?.con_familia?.[p.id] ?? false, avisos_participante: pr?.avisos_participante?.[p.id] ?? true, planes: (planes ?? []) as PersonaConPlanes["planes"] });
  }
  const hechas = new Set(
    conPlanes.flatMap((p) => p.planes.flatMap((pl) => (pl.plan_tasks ?? []).filter((t) => t.estado !== "pendiente" && t.estado !== "futuro").map((t) => t.id))),
  );
  return { avisos: construirAvisos(s, prefs, conPlanes, ahora), pendientesHoy: pendientesDeHoy(conPlanes, ahora), hechas, personas: conPlanes, ahora };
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

const CLAVE_TELEFONO = "avisos-telefono";
function idTelefono(): string {
  try {
    const x = localStorage.getItem(CLAVE_TELEFONO) ?? crypto.randomUUID();
    localStorage.setItem(CLAVE_TELEFONO, x);
    return x;
  } catch {
    return "sin-id";
  }
}
function contarProgramados(avisos: Aviso[], personas: PersonaConPlanes[]) {
  supabase
    .rpc("registrar_avisos_programados", {
      p_telefono: idTelefono(),
      p_planes: personas.flatMap((p) => p.planes.map((x) => x.id).filter(Boolean)),
      p_avisos: avisos.map((a) => ({ id: a.id, tipo: a.extra.tipo, at: a.at.toISOString(), tareas: a.extra.tareas ?? [] })),
    })
    .then(
      () => {},
      () => {},
    );
}

// Borra los avisos programados y los vuelve a programar con lo último.
export async function reprogramarAvisos() {
  if (!esNativa) return;
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      await iniciar();
      const { LocalNotifications: LN } = await modulo();
      const { avisos, pendientesHoy, hechas, personas, ahora } = await calcular();
      // Fuera de la app, con lo mismo: el widget «Hoy» (y Siri) y, si la
      // persona lo pidió, el calendario del teléfono.
      actualizarWidget(personas, ahora).catch(() => {});
      sincronizarCalendario(personas, ahora).catch(() => {});
      // El permiso se pide en el momento justo (la hoja de semana nueva o
      // Mi cuenta → Avisos), nunca de golpe al abrir la app.
      const permiso = await LN.checkPermissions();
      const conPermiso = permiso.display === "granted";
      // El servidor sabe así que este teléfono avisa (y WhatsApp se calla);
      // sin permiso, deja de contar como teléfono con avisos.
      import("./push").then(({ activarPush, olvidarPush }) => (conPermiso ? activarPush() : olvidarPush())).catch(() => {});
      if (conPermiso) await ponerNumeroIcono(pendientesHoy);
      // Se conservan los «En 30 min» que todavía no sonaron, salvo que esa
      // actividad ya esté registrada.
      const pendientes = await LN.getPending();
      const aCancelar = pendientes.notifications.filter((n) => {
        const extra = n.extra as ExtraAviso | undefined;
        if (!extra?.posponerId || extra.posponerId !== n.id) return true;
        const tarea = extra.ruta.match(/\/actividad\/([^/]+)\//)?.[1];
        return !!tarea && hechas.has(tarea);
      });
      if (aCancelar.length) await LN.cancel({ notifications: aCancelar.map((n) => ({ id: n.id })) });
      // Lo que este teléfono va a avisar y qué semanas conoce: para medir si
      // los avisos sirven, y para que el servidor avise una semana nueva
      // mientras nadie abre la app (push-notify-tick).
      contarProgramados(conPermiso ? (avisos ?? []) : [], personas);
      if (!avisos?.length || !conPermiso) return;
      await LN.schedule({
        notifications: avisos.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          schedule: { at: a.at, allowWhileIdle: true },
          extra: a.extra,
          actionTypeId: a.actionTypeId,
          threadIdentifier: a.grupo,
          group: a.grupo,
          channelId: canalDe(a.extra.tipo),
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
  await limpiarFueraDeLaApp().catch(() => {});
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

// Si el teléfono puede avisar de las actividades: null en la web o cuando
// la administración apagó los avisos de la app.
export async function estadoAvisos(): Promise<EstadoAvisos | null> {
  if (!esNativa) return null;
  try {
    const { data: serv } = await supabase.rpc("servicios_activos");
    if (((serv ?? {}) as Servicios).avisos_app !== "local") return null;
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
    // Reprogramar también registra el teléfono para los avisos del servidor.
    await reprogramarAvisos().catch(() => {});
    return "activos";
  } catch {
    return null;
  }
}
