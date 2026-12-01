import { esNativa, plataforma } from "./plataforma";
import { irARuta } from "./nativo";
import { supabase } from "./supabase";

// Avisos push de la app instalable. Solo dentro de la app:
//   - iPhone: activo (la app ya tiene la capacidad y las claves de Apple
//     están en Supabase); VITE_PUSH_NATIVO=0 lo apaga.
//   - Android: solo con VITE_PUSH_NATIVO=1, porque necesita el archivo de
//     Firebase (android/app/google-services.json); sin él, la app se cierra.
// La web no usa nada de esto.
const flagPush = import.meta.env.VITE_PUSH_NATIVO;
export const pushDisponible = esNativa && (plataforma === "ios" ? flagPush !== "0" : flagPush === "1");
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
      const ruta = (notification.data as { ruta?: string } | undefined)?.ruta;
      if (ruta) irARuta(ruta);
    });
    if (plataforma === "android") {
      await PushNotifications.createChannel({ id: "recordatorios", name: "Recordatorios de actividades", importance: 4, visibility: 1 }).catch(() => {});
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
