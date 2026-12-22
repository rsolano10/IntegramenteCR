import { esNativa, plataforma } from "./plataforma";
import { tamanoLetraElegido, vibracionActiva } from "./ajustesApp";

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
      // Los colores detrás de las barras los pone la app según la pantalla.
      import("./barrasSistema").then((m) => m.seguirColoresDeBarras());
    }
  } catch {
    // Sin barra de estado configurable (no es grave).
  }

  // Android, «atrás» como en una app nativa: primero cierra la hoja o el
  // diálogo abierto (con el mismo Escape que ya cierra todos), después vuelve
  // una pantalla y, en una pantalla de inicio, deja la app en segundo plano
  // (como el resto de las apps) en lugar de cerrarla.
  App.addListener("backButton", ({ canGoBack }) => {
    if (cerrarLoAbierto()) return;
    // En una actividad, «atrás» pregunta antes de salir (la misma hoja que la ✕).
    const salir = document.querySelector<HTMLButtonElement>('button[aria-label="Salir de la actividad"]');
    if (salir) {
      salir.click();
      return;
    }
    const raiz = ["/", "/app/login", "/app/hoy", "/app/participante/hoy", "/app/equipo", "/app/profesional/panel"].includes(window.location.pathname);
    if (canGoBack && !raiz) window.history.back();
    else App.minimizeApp();
  });

  // https://encasa.integramentecr.com/app/hoy/... → /app/hoy/...
  // integramente://app/hoy/...?paciente=… (el widget «Hoy», el calendario
  // del teléfono y los atajos) → /app/hoy/..., con esa persona elegida.
  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      const propio = u.protocol === "integramente:";
      const ruta = propio ? `/${u.host}${u.pathname}` : u.pathname;
      const paciente = propio ? u.searchParams.get("paciente") : null;
      if (propio) u.searchParams.delete("paciente");
      const destino = `${ruta}${u.search}${u.hash}`;
      if (!paciente) return irARuta(destino);
      Promise.all([import("./supabase"), import("./pacienteActivo")])
        .then(async ([{ supabase }, { elegirPacienteActivo }]) => {
          const uid = (await supabase.auth.getSession()).data.session?.user.id;
          if (uid) elegirPacienteActivo(uid, paciente);
        })
        .catch(() => {})
        .finally(() => irARuta(destino));
    } catch {
      // Enlace que no se puede leer: se queda donde está.
    }
  });

  // El tamaño de texto del teléfono (Ajustes → Pantalla → Tamaño del
  // texto): la app lo respeta, y se vuelve a leer al volver a la app por si
  // lo cambiaron. Con un tope, para que las pantallas no se desarmen.
  aplicarTamanoTexto();
  App.addListener("resume", () => aplicarTamanoTexto());

  // La pantalla de inicio se va recién cuando la primera pantalla ya está
  // dibujada: sin destello en blanco entre el logo y la app. Con tope, por
  // si algo tarda.
  const desde = Date.now();
  const ocultar = () => {
    const lista = (document.getElementById("root")?.childElementCount ?? 0) > 0;
    if (!lista && Date.now() - desde < 4000) return window.setTimeout(ocultar, 60);
    requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {})));
  };
  ocultar();
}

// ¿Hay una hoja, un diálogo o un menú abierto? Si hay, se le manda Escape
// (todos lo escuchan en document o window) y se avisa que el «atrás» ya se usó.
function cerrarLoAbierto(): boolean {
  const abiertos = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [aria-modal="true"], [role="menu"]')].filter((el) => el.getClientRects().length > 0);
  if (!abiertos.length) return false;
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  return true;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 1.35;
export async function aplicarTamanoTexto() {
  if (!esNativa) return;
  try {
    const { TextZoom } = await import("@capacitor/text-zoom");
    // Lo que eligió en «Mi perfil → Tamaño de la letra»; si no eligió, el del teléfono.
    const elegido = tamanoLetraElegido();
    const value = elegido ?? (await TextZoom.getPreferred()).value;
    const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value || 1));
    await TextZoom.set({ value: Math.round(zoom * 100) / 100 });
  } catch {
    // Sin ajuste disponible: el tamaño de siempre.
  }
}

// Vibraciones con significado, solo en la app (en la web no hacen nada) y
// solo si la persona no las apagó en «Mi perfil». Siempre acompañan algo que
// ya se ve o se oye; nunca marcan un error (ni en los juegos ni al registrar).
//   hecho: registró «Sí» o terminó la actividad.
//   toque: registró «En parte» o «No» (queda guardado, sin festejo ni castigo),
//          o acertó en un juego.
async function vibrar(tipo: "hecho" | "toque") {
  if (!esNativa || !vibracionActiva()) return;
  try {
    const { Haptics, NotificationType, ImpactStyle } = await import("@capacitor/haptics");
    if (tipo === "hecho") await Haptics.notification({ type: NotificationType.Success });
    else await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Sin vibración disponible.
  }
}
export const vibrarHecho = () => vibrar("hecho");
export const vibrarToque = () => vibrar("toque");
