import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import "./index.css";
import { App, precargarPublica } from "./App.tsx";
import { guardarReferidoDeUrl } from "./lib/referidos";
import { esNativa, plataforma } from "./lib/plataforma";

// El enlace de un profesional referidor (?ref=CODIGO): se recuerda para
// aplicarlo cuando la familia termine el registro.
guardarReferidoDeUrl();

// App instalable: lo último que se cargó (la semana, la persona) queda
// guardado en el teléfono, para abrir la app sin señal y ver qué toca hoy.
// En la web no se guarda nada (un navegador puede ser compartido).
const DIA = 86400_000;
const queryClient = new QueryClient(esNativa ? { defaultOptions: { queries: { gcTime: DIA } } } : undefined);
// v2: el plan se guarda como filas (usePlan arma los días al leerlo).
const CLAVE_CACHE = "im-cache-v2";
const CONSULTAS_GUARDADAS = new Set(["plan", "plan-meta", "my-patient", "my-patients", "servicios-activos"]);
const persister = esNativa ? createSyncStoragePersister({ storage: window.localStorage, key: CLAVE_CACHE }) : null;

// A self-signup email-confirmation link auto-establishes a session (Supabase's
// default detectSessionInUrl behavior) — but the person only meant to confirm
// their address, not get silently logged in, and it would silently replace
// any OTHER account's session already active in this browser. Sign back out
// before the app ever renders, so confirming always lands on a clean login
// screen. Recovery/invite links are untouched — SetPasswordForm relies on
// their session to let the person set a password.
async function bootstrap() {
  // App instalable: sin la portada pública, abre directo en el ingreso. En la
  // web no cambia nada.
  if (esNativa) {
    // Antes de dibujar: la clase de plataforma (CSS solo de la app) y la
    // pantalla completa (las zonas seguras las pone el CSS).
    document.documentElement.classList.add("app-nativa", `app-${plataforma}`);
    // Sin zoom, como una app nativa: un doble toque en un juego o tocar un
    // campo con letra chica dejaba la pantalla agrandada al volver a «Hoy».
    // De borde a borde solo en el iPhone (el CSS deja el lugar de la isla y
    // de la barra de inicio). En Android, Android deja la app entre la barra
    // de estado y la de navegación: con viewport-fit=cover el WebView de
    // algunos teléfonos (Samsung, WebView 140+) dibujaba debajo de la hora
    // sin informar el alto de la barra, y el encabezado quedaba tapado.
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute("content", `width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no${plataforma === "ios" ? ", viewport-fit=cover" : ""}`);
    if (window.location.pathname === "/") window.history.replaceState(null, "", "/app/login");
    try {
      window.localStorage.removeItem("im-cache-v1");
    } catch {
      // Sin almacenamiento.
    }
    import("./lib/nativo").then((m) => m.iniciarNativo());
    // Al cerrar sesión, nada de esta cuenta queda guardado en el teléfono.
    import("./lib/supabase.ts").then(({ supabase }) =>
      supabase.auth.onAuthStateChange((evento) => {
        if (evento !== "SIGNED_OUT") return;
        queryClient.clear();
        import("./lib/useSession").then((m) => m.borrarPerfilesGuardados());
        try {
          window.localStorage.removeItem(CLAVE_CACHE);
        } catch {
          // Sin almacenamiento.
        }
      }),
    );
  }
  const params = new URLSearchParams(window.location.hash.replace(/^#/, "") || window.location.search);
  const type = params.get("type");
  if (type === "signup" || type === "email_change") {
    // Importado solo en este caso: el home público no necesita el cliente
    // de Supabase para mostrarse, y así carga bastante más liviano.
    const { supabase } = await import("./lib/supabase.ts");
    await supabase.auth.signOut();
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  // Si no carga (sin señal), la página pide el archivo de nuevo al dibujarse.
  await precargarPublica(window.location.pathname)?.catch(() => {});

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      {persister ? (
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister,
            maxAge: 7 * DIA,
            dehydrateOptions: {
              shouldDehydrateQuery: (q) => q.state.status === "success" && CONSULTAS_GUARDADAS.has(String(q.queryKey[0])),
            },
          }}
        >
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </PersistQueryClientProvider>
      ) : (
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      )}
    </StrictMode>,
  );
}

bootstrap();
