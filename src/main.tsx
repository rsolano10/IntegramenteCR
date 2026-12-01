import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { App } from "./App.tsx";
import { guardarReferidoDeUrl } from "./lib/referidos";
import { esNativa, plataforma } from "./lib/plataforma";

// El enlace de un profesional referidor (?ref=CODIGO): se recuerda para
// aplicarlo cuando la familia termine el registro.
guardarReferidoDeUrl();

const queryClient = new QueryClient();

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
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute("content", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover");
    if (window.location.pathname === "/") window.history.replaceState(null, "", "/app/login");
    import("./lib/nativo").then((m) => m.iniciarNativo());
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

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
}

bootstrap();
