import { lazy, Suspense, useLayoutEffect, type ComponentType } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { tituloDeRuta } from "./lib/tituloPagina";
import { ResumenPublico } from "./pages/ResumenPublico";
import { Landing } from "./pages/Landing";
import { esNativa } from "./lib/plataforma";
import { SaltarAlContenido } from "./components/ui/SaltarAlContenido";
import { AvisoApp } from "./components/AvisoApp";
import { LimiteDeError } from "./components/ui/LimiteDeError";

// El home se carga de inmediato; el resto (la app, el registro, las páginas
// legales) en archivos separados que se piden recién cuando se visitan.
// Las páginas públicas llegan ya escritas en el HTML (scripts/sitio/):
// main.tsx las carga antes de dibujar, para no taparlas un instante con la
// pantalla de espera.
const publicas: { ruta: RegExp; cargar: () => Promise<unknown> }[] = [];
function publica(importar: () => Promise<ComponentType>, ruta: RegExp): ComponentType {
  let lista: ComponentType | null = null;
  const cargar = () => importar().then((C) => (lista = C));
  const Diferida = lazy(() => cargar().then((C) => ({ default: C })));
  publicas.push({ ruta, cargar });
  return function Publica() {
    const Pagina = lista ?? Diferida;
    return <Pagina />;
  };
}
export const precargarPublica = (pathname: string) => publicas.find((p) => p.ruta.test(pathname))?.cargar();

const AppLayout = lazy(() => import("./AppLayout"));
const Ingresar = lazy(() => import("./pages/Ingresar").then((m) => ({ default: m.Ingresar })));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword").then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("./pages/ResetPassword").then((m) => ({ default: m.ResetPassword })));
const CompletarCuenta = lazy(() => import("./pages/CompletarCuenta").then((m) => ({ default: m.CompletarCuenta })));
const ConfirmarCorreo = lazy(() => import("./pages/ConfirmarCorreo").then((m) => ({ default: m.ConfirmarCorreo })));
const Medicos = publica(() => import("./pages/Medicos").then((m) => m.Medicos), /^\/medicos\/?$/);
const ReferirPaciente = publica(() => import("./pages/Medicos").then((m) => m.ReferirPaciente), /^\/medicos\/referir/);
const LegalPage = publica(() => import("./pages/LegalPage").then((m) => m.LegalPage), /^\/legal\//);

// React Router doesn't reset scroll position on navigation by itself, and
// the browser's own back/forward scroll restoration (default "auto") tries
// to restore whatever position a route was at last time — neither knows
// that the previous page (e.g. Biblioteca's long resource grid) and the
// next one can be wildly different heights, so landing on a short page
// already scrolled deep into where the old page's content used to be left
// a long stretch of blank, still-scrollable space below the real content.
if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

// Instantáneo y antes de pintar: html tiene scroll-behavior: smooth, y un
// scroll animado hacia arriba mientras la página nueva ya es más corta (de
// Mi semana a Hoy, por ejemplo) dejaba en Safari del celular el alto viejo
// "pegado", con mucho espacio en blanco al final.
function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.title = tituloDeRuta(pathname);
  }, [pathname]);
  return null;
}

// If an auth email's redirect target ever isn't on Supabase's allow-list,
// Supabase falls back to the bare site URL — the email template still
// appends ?token_hash=…&type=…, so route those to the page that can verify
// them instead of silently showing the landing page.
const LINK_DESTINATIONS: Record<string, string> = {
  signup: "/confirmar-correo",
  email: "/confirmar-correo",
  recovery: "/restablecer-contrasena",
  invite: "/completar-cuenta",
};

function EmailLinkFallback() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const dest = params.get("token_hash") ? LINK_DESTINATIONS[params.get("type") ?? ""] : undefined;
  if (dest) return <Navigate to={`${dest}${search}`} replace />;
  // En la app instalable no hay portada pública: al salir, vuelve al ingreso.
  if (esNativa) return <Navigate to="/app/login" replace />;
  return <Landing />;
}

export function App() {
  const { pathname } = useLocation();
  const enApp = esNativa || pathname.startsWith("/app");
  return (
    <>
    <SaltarAlContenido />
    <AvisoApp />
    <ScrollToTop />
    <LimiteDeError ruta={pathname} inicio={enApp ? { texto: "Ir al inicio", href: "/app/login" } : { texto: "Ir al inicio", href: "/" }}>
    <Suspense fallback={<div className="min-h-screen bg-fondo-papel" />}>
    <Routes>
      <Route path="/" element={<EmailLinkFallback />} />
      <Route path="/ingresar" element={<Ingresar />} />
      <Route path="/olvide-password" element={<ForgotPassword />} />
      <Route path="/restablecer-contrasena" element={<ResetPassword />} />
      <Route path="/completar-cuenta" element={<CompletarCuenta />} />
      <Route path="/confirmar-correo" element={<ConfirmarCorreo />} />
      <Route path="/confirmar-correo/app" element={<ConfirmarCorreo desdeApp />} />
      {/* La vieja pantalla de "checkout" por plan era un registro falso —
          los programas se eligen dentro de la app, al final del cuestionario. */}
      <Route path="/planes/*" element={<Navigate to="/ingresar?mode=register" replace />} />
      <Route path="/legal/:doc" element={<LegalPage />} />
      <Route path="/medicos" element={<Medicos />} />
      <Route path="/medicos/referir" element={<ReferirPaciente />} />
      {/* La guía provisional para profesionales se reemplazó por /medicos. */}
      <Route path="/guia-profesionales" element={<Navigate to="/medicos" replace />} />
      <Route path="/resumen/:token" element={<ResumenPublico />} />
      <Route path="/app/*" element={<AppLayout />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
    </LimiteDeError>
    </>
  );
}
