import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";

// Avisos push de la app instalable. Solo dentro de la app y solo si el build
// lo activa (VITE_PUSH_NATIVO=1): Android necesita el archivo de Firebase
// (android/app/google-services.json) y iOS la capacidad «Push Notifications»
// en Xcode; sin eso, registrar el teléfono fallaría.
// La web no usa nada de esto.
export const pushDisponible = esNativa && import.meta.env.VITE_PUSH_NATIVO === "1";
const CLAVE = "push-token";

let iniciado = false;

// Pide permiso (una vez), registra el teléfono para la cuenta y, al tocar un
// aviso, abre la actividad.
export async function activarPush() {
  if (!pushDisponible || iniciado) return;
  // En modo «local» (Administración) no hace falta registrar el teléfono.
  const { data: serv } = await supabase.rpc("servicios_activos");
  const modo = (serv as { avisos_app?: string } | null)?.avisos_app;
  if (modo !== "push" && modo !== "ambos") return;
  iniciado = true;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  await PushNotifications.addListener("registration", async ({ value }) => {
    try {
      localStorage.setItem(CLAVE, value);
    } catch {
      // Sin almacenamiento: igual se registra.
    }
    await supabase.rpc("registrar_push_token", { p_token: value, p_plataforma: plataforma });
  });
  await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const ruta = (notification.data as { ruta?: string } | undefined)?.ruta;
    if (ruta) irARuta(ruta);
  });
  if (plataforma === "android") {
    await PushNotifications.createChannel({ id: "recordatorios", name: "Recordatorios de actividades", importance: 4, visibility: 1 }).catch(() => {});
  }
  let permiso = await PushNotifications.checkPermissions();
  if (permiso.receive === "prompt" || permiso.receive === "prompt-with-rationale") permiso = await PushNotifications.requestPermissions();
  if (permiso.receive === "granted") await PushNotifications.register();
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
