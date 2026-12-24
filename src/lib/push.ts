import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";
import { elegirPacienteActivo } from "./pacienteActivo";

// Avisos push de la app instalable. Solo dentro de la app, en iPhone
// (capacidad en App.entitlements, claves de Apple en Supabase) y en Android
// (android/app/google-services.json de Firebase; sin ese archivo la app se
// cerraría al registrarse). VITE_PUSH_NATIVO=0 los apaga.
// La web no usa nada de esto.
export const pushDisponible = esNativa && import.meta.env.VITE_PUSH_NATIVO !== "0";
const CLAVE = "push-token";

let iniciado = false;

// Registra el teléfono para la cuenta (si ya dio permiso de avisos) y, al
// tocar un aviso, abre la actividad. Nunca pide el permiso: eso pasa en el
// momento justo (la hoja de semana nueva o Mi cuenta → Avisos, ver
// activarAvisos en avisosLocales.ts, que vuelve a llamar acá). El servidor
// decide qué manda según el modo de Administración; tener el teléfono
// registrado no envía nada por sí solo.
export async function activarPush() {
  if (!pushDisponible) return;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const permiso = await PushNotifications.checkPermissions();
  if (permiso.receive !== "granted") return;
  if (!iniciado) {
    iniciado = true;
    await PushNotifications.addListener("registration", async ({ value }) => {
      try {
        localStorage.setItem(CLAVE, value);
      } catch {
        // Sin almacenamiento: igual se registra.
      }
      await supabase.rpc("registrar_push_token", { p_token: value, p_plataforma: plataforma });
    });
    await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const datos = notification.data as { ruta?: string; tipo?: string; patientId?: string } | undefined;
      import("./avisosLocales").then(({ registrarEventoAviso }) => registrarEventoAviso("push", datos?.tipo, "abrir")).catch(() => {});
      // Con varias personas a cargo: primero la persona del aviso, después la pantalla.
      supabase.auth
        .getSession()
        .then(({ data }) => {
          const u = data.session?.user.id;
          if (u && datos?.patientId) elegirPacienteActivo(u, datos.patientId);
        })
        .catch(() => {})
        .finally(() => {
          if (datos?.ruta) irARuta(datos.ruta);
        });
    });
    // Con la app abierta: un cambio de la semana (o una actividad que otra
    // persona registró) reprograma los avisos del teléfono al instante. Con
    // la app cerrada, el iPhone cancela en silencio el aviso de esa
    // actividad (AppDelegate.swift) y el resto se reprograma al abrirla.
    await PushNotifications.addListener("pushNotificationReceived", (notification) => {
      const datos = notification.data as { reprogramar?: string | boolean } | undefined;
      if (datos?.reprogramar) window.dispatchEvent(new Event("avisos:reprogramar"));
    });
    if (plataforma === "android") {
      const { CANALES } = await import("./avisosLocales");
      for (const c of CANALES) await PushNotifications.createChannel({ ...c }).catch(() => {});
    }
  }
  await PushNotifications.register();
}

// Al cerrar sesión: este teléfono deja de recibir los avisos de la cuenta.
export async function olvidarPush() {
  if (!pushDisponible) return;
  let token: string | null = null;
  try {
    token = localStorage.getItem(CLAVE);
  } catch {
    token = null;
  }
  if (!token) return;
  await Promise.race([supabase.rpc("quitar_push_token", { p_token: token }), new Promise((r) => setTimeout(r, 1500))]);
}
