// Abrir la app instalada desde la web en el celular.
// - Android: un intent:// a la misma dirección con el paquete de la app; si
//   no está instalada, Android abre la página de la app en Play.
// - iPhone: el esquema propio (integramente:///ruta). Si no está instalada,
//   no pasa nada visible y, al rato, se ofrece la App Store si ya hay enlace.
// Los enlaces que llegan por correo o WhatsApp no necesitan esto: el sistema
// los abre directo en la app (App Links / enlaces universales).

export const PAQUETE_ANDROID = "integramente.en.casa";
export const URL_PLAY = `https://play.google.com/store/apps/details?id=${PAQUETE_ANDROID}`;
// Cuando la app esté publicada en la App Store, su enlace (VITE_APP_STORE_URL).
export const URL_APP_STORE: string | null = (import.meta.env?.VITE_APP_STORE_URL as string | undefined) || null;

export type SistemaMovil = "android" | "ios" | null;

export function sistemaMovil(ua: string, maxTouchPoints = 0): SistemaMovil {
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  // iPad con iPadOS se presenta como Mac de escritorio, pero es táctil.
  if (/macintosh/i.test(ua) && maxTouchPoints > 1) return "ios";
  return null;
}

// `ruta`: camino + búsqueda + ancla de la página actual (ej. «/app/hoy?x=1»).
export function enlaceApp(sistema: Exclude<SistemaMovil, null>, host: string, ruta: string): string {
  const camino = ruta.startsWith("/") ? ruta : `/${ruta}`;
  if (sistema === "android") {
    const respaldo = encodeURIComponent(URL_PLAY);
    return `intent://${host}${camino}#Intent;scheme=https;package=${PAQUETE_ANDROID};S.browser_fallback_url=${respaldo};end`;
  }
  return `integramente://${camino}`;
}

// Páginas donde el aviso no aparece: las que no son para la familia (el
// resumen para el médico, la página para médicos) y las que ya ofrecen la
// app a su manera (confirmar el correo desde la app).
const SIN_AVISO = [/^\/resumen\//, /^\/medicos/, /^\/confirmar-correo/, /^\/legal\//];
export function muestraAvisoEn(pathname: string): boolean {
  return !SIN_AVISO.some((r) => r.test(pathname));
}

// Si lo cerraron, no vuelve a aparecer por una semana.
export const DIAS_SIN_AVISO = 7;
export function avisoVigente(cerradoEn: number | null, ahora: number): boolean {
  return cerradoEn === null || ahora - cerradoEn > DIAS_SIN_AVISO * 86_400_000;
}
