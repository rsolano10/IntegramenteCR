import { esNativa, plataforma } from "./plataforma";

// Arranque de la app instalable. En la web no hace nada (ni siquiera carga
// los complementos nativos).
//   - Barra de estado con los colores de la marca y pantalla de inicio.
//   - Android: el botón «atrás» vuelve en la app y, en el inicio, la cierra.
//   - Enlaces del sitio que abren la app (correos, WhatsApp): van a esa ruta.
//   - El tamaño de texto que la persona eligió en su teléfono.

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
      // Android: debajo de la barra de estado. En Android 15+ la app va
      // siempre de borde a borde y esto no alcanza: las zonas de las barras
      // las deja el CSS (html.app-nativa, src/index.css).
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

  // El tamaño de texto del teléfono (Ajustes → Pantalla → Tamaño del
  // texto): la app lo respeta, y se vuelve a leer al volver a la app por si
  // lo cambiaron. Con un tope, para que las pantallas no se desarmen.
  aplicarTamanoTexto();
  App.addListener("resume", () => aplicarTamanoTexto());

  window.setTimeout(() => SplashScreen.hide().catch(() => {}), 300);
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 1.35;
export async function aplicarTamanoTexto() {
  if (!esNativa) return;
  try {
    const { TextZoom } = await import("@capacitor/text-zoom");
    const { value } = await TextZoom.getPreferred();
    const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value || 1));
    await TextZoom.set({ value: Math.round(zoom * 100) / 100 });
  } catch {
    // Sin ajuste disponible: el tamaño de siempre.
  }
}

// Una vibración suave al confirmar algo (registrar una actividad). Solo en
// la app; en la web no hace nada.
export async function vibracionSuave() {
  if (!esNativa) return;
  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Sin vibración disponible.
  }
}
