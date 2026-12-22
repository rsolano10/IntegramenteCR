import { Capacitor } from "@capacitor/core";

// ¿Corre dentro de la app instalable (iOS/Android) o en el navegador? En la
// web todo sigue exactamente igual; lo nativo se activa solo dentro de la app.
export const esNativa = Capacitor.isNativePlatform();
export const plataforma = Capacitor.getPlatform() as "web" | "ios" | "android";

// Los enlaces que salen de la app (resumen para el médico, correos de
// contraseña, referidos) tienen que apuntar al sitio público: dentro de la
// app el origen es interno (capacitor://localhost).
const SITIO = (import.meta.env.VITE_SITE_URL as string | undefined) ?? "https://encasa.integramentecr.com";
export function origenPublico(): string {
  return esNativa ? SITIO.replace(/\/$/, "") : window.location.origin;
}

// En la app no hay diálogo de impresión: se comparte en su lugar.
export const puedeImprimir = !esNativa;
