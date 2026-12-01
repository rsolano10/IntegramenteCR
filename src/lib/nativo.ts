import { esNativa, plataforma } from "./plataforma";

// Arranque de la app instalable. En la web no hace nada (ni siquiera carga
// los complementos nativos).
//   - Barra de estado con los colores de la marca y pantalla de inicio.
//   - Android: el botón «atrás» vuelve en la app y, en el inicio, la cierra.
//   - Enlaces del sitio que abren la app (correos, WhatsApp): van a esa ruta.

// Navegar dentro de la app sin recargar (react-router escucha popstate).
export function irARuta(ruta: string) {
  const destino = ruta.startsWith("/") ? ruta : `/${ruta}`;
  if (destino === window.location.pathname + window.location.search) return;
  window.history.pushState({}, "", destino);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export async function iniciarNativo() {
  if (!esNativa) return;
  const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([import("@capacitor/app"), import("@capacitor/status-bar"), import("@capacitor/splash-screen")]);

  try {
    await StatusBar.setStyle({ style: Style.Light });
    if (plataforma === "android") {
      // Android: debajo de la barra de estado, que toma el blanco del encabezado.
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: "#ffffff" });
    }
  } catch {
    // Sin barra de estado configurable (no es grave).
  }

  App.addListener("backButton", ({ canGoBack }) => {
    const raiz = ["/", "/app/login", "/app/hoy", "/app/participante/hoy", "/app/equipo", "/app/profesional/panel"].includes(window.location.pathname);
    if (canGoBack && !raiz) window.history.back();
    else App.exitApp();
  });

  // https://test.integramentecr.com/app/hoy/... → /app/hoy/...
  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      irARuta(`${u.pathname}${u.search}${u.hash}`);
    } catch {
      // Enlace que no se puede leer: se queda donde está.
    }
  });

  window.setTimeout(() => SplashScreen.hide().catch(() => {}), 300);
}
