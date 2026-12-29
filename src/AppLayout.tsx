// Todo lo que vive bajo /app/*: guardas de sesión, shells y pantallas.
// Se carga aparte (lazy, ver App.tsx) para que el home público no descargue
// la aplicación completa — en celular, con datos móviles, abre bastante más rápido.
import { AvisoSinConexion } from "./components/ui/AvisoSinConexion";
import { LimiteDeError } from "./components/ui/LimiteDeError";
import { AvisoBreve } from "./components/ui/AvisoBreve";
import { reprogramarAvisos } from "./lib/avisosLocales";
import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AppHeader } from "./components/layout/AppHeader";
import { FamiliarShell } from "./components/layout/FamiliarShell";
import { ParticipantShell } from "./components/layout/ParticipantShell";
import { ProfesionalShell } from "./components/layout/ProfesionalShell";
import { useSession, roleHome } from "./lib/useSession";
import { supabase } from "./lib/supabase";
import { useMyPatient } from "./lib/useMyPatient";
import { useAppStore } from "./lib/store";

import { Login } from "./pages/Login";
import { CambiarPassword } from "./pages/CambiarPassword";
import { Consent } from "./pages/Consent";
import { OnboardingStep } from "./pages/onboarding/OnboardingStep";
import { PerfilResumen } from "./pages/onboarding/PerfilResumen";
import { ResumenFinal } from "./pages/onboarding/ResumenFinal";
import { PausaCuestionario } from "./pages/onboarding/PausaCuestionario";
import { InvitarContraparte } from "./pages/onboarding/InvitarContraparte";
import { ElegirPrograma } from "./pages/onboarding/ElegirPrograma";

import { Hoy } from "./pages/familiar/Hoy";
import { Actividad } from "./pages/familiar/Actividad";
import { Extras, Sugerida, SugeridaPasos } from "./pages/familiar/Sugerida";
import { ActividadPasos } from "./pages/familiar/ActividadPasos";
import { Plan } from "./pages/familiar/Plan";
import { HistorialSemanas } from "./pages/familiar/HistorialSemanas";
import { Album } from "./pages/familiar/Album";
import { Comida } from "./pages/familiar/Comida";
import { Herramientas } from "./pages/herramientas/Herramientas";
import { Cocina } from "./pages/nutricion/Cocina";
import { MiMenu } from "./pages/nutricion/MiMenu";
import { RecetaMenu } from "./pages/nutricion/RecetaMenu";
import { Indicaciones } from "./pages/nutricion/Indicaciones";
import { SemanaMenu } from "./pages/nutricion/SemanaMenu";
import { InformesNutricion } from "./pages/nutricion/InformesNutricion";
import { EquipoNutricion } from "./pages/nutricion/EquipoNutricion";
import { EvaluarDia } from "./pages/nutricion/EvaluarDia";
import { Mediciones } from "./pages/nutricion/Mediciones";
import { AyudaNutricion, ClaraNutricion } from "./pages/nutricion/AyudaNutricion";
import { MiPlato } from "./pages/nutricion/MiPlato";
import { Etiqueta } from "./pages/nutricion/Etiqueta";
import { ComidaSegunArea, ConNutricion } from "./components/nutricion/ConNutricion";
import { AreaActual, useCalcularArea } from "./lib/useArea";
import { Revision } from "./pages/familiar/Revision";
import { Resumen } from "./pages/familiar/Resumen";
import { ResumenMedico } from "./pages/familiar/ResumenMedico";
import { Emergencia } from "./pages/familiar/Emergencia";
import { Ayuda as AyudaFamiliar } from "./pages/familiar/Ayuda";

import { ParticipanteHoy } from "./pages/participante/Hoy";
import { ParticipanteActividad } from "./pages/participante/Actividad";
import { ParticipanteActividadPasos } from "./pages/participante/ActividadPasos";
import { Ayuda } from "./pages/participante/Ayuda";

import { Panel } from "./pages/profesional/Panel";
import { ProfesionalAlerta } from "./pages/profesional/Alerta";
import { Usuarios } from "./pages/profesional/Usuarios";
import { Administracion } from "./pages/profesional/Administracion";
import { Consentimiento } from "./pages/Consentimiento";
import { MisDatos } from "./pages/MisDatos";
import { AcompanantesPagina, AuditoriaPagina, CalendarioPagina, ContactoPagina, ProgramaPagina } from "./pages/cuenta/PaginasCuenta";
import { MiCuenta } from "./pages/cuenta/MiCuenta";
import { PerfilPersona } from "./pages/cuenta/PerfilPersona";
import { ComoEstas } from "./pages/cuenta/ComoEstas";
import { PreguntasCortas } from "./pages/cuenta/PreguntasCortas";
import { InformeDatosPage } from "./pages/InformeDatos";
import { ErrorDeCarga } from "./components/ui/ErrorDeCarga";
import { faltaAceptar, useMisConsentimientos } from "./lib/consentimientos";
import { Biblioteca } from "./pages/profesional/Biblioteca";
import { Paciente } from "./pages/profesional/Paciente";
import { Plantillas } from "./pages/profesional/Plantillas";
import { TareasEquipo } from "./pages/profesional/TareasEquipo";
import { EquipoInicio } from "./pages/equipo/EquipoInicio";
import { EquipoTarea } from "./pages/equipo/EquipoTarea";
import { ReferidorInicio } from "./pages/referidor/ReferidorInicio";
import { ReferidorPersona } from "./pages/referidor/ReferidorPersona";
import { RolShell } from "./components/layout/RolShell";

import { Ideacion } from "./pages/alertas/Ideacion";
import { Maltrato } from "./pages/alertas/Maltrato";
import { Caida } from "./pages/alertas/Caida";
import { Cambio } from "./pages/alertas/Cambio";
import { Extravio } from "./pages/alertas/Extravio";
import { Rechazo } from "./pages/alertas/Rechazo";

import { esRutaDeLaCuenta } from "./lib/rutasCuenta";
import { Offline } from "./pages/estados/Offline";
import { Vacio } from "./pages/estados/Vacio";

// Every /app/* route needs a real session; /app/participante/* and
// /app/profesional/* additionally need the matching role. Everything else
// under /app (familiar pages, the shared alert/estado screens, consent,
// perfil) just needs "signed in as someone" — those still read/write the
// shared demo data in Zustand regardless of exact role in this phase.
//
// "Has this familiar account finished onboarding" is answered by whether a
// real patient_links row exists (useMyPatient()), not by a local flag — a
// local flag persisted across every account sharing a browser, which is
// exactly how a brand new signup ended up seeing the demo account's name
// and patient. A real per-account DB row can't leak that way.
function DesactivadaGate() {
  useEffect(() => {
    supabase.auth.signOut();
  }, []);
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-5 text-center">
      <p className="max-w-sm text-[16px] leading-relaxed text-tinta-suave">
        Esta cuenta fue desactivada. Si creés que es un error, contactá a tu clínica.
      </p>
    </div>
  );
}

function RouteGuard({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const session = useSession();
  // isPending, not isLoading: React Query v5's isLoading is
  // `isPending && isFetching`, which is briefly false the instant `enabled`
  // flips true (right after session resolves) but before the fetch itself
  // has started — that one-render gap used to make the checks below think
  // "no patient" was a real answer and bounce through /app/consent on every
  // cold navigation. isPending stays true until data or an error actually
  // arrives, regardless of whether a fetch is in flight yet.
  const { data: myPatient, isPending: patientLoading } = useMyPatient();
  // App instalable: al entrar una familia, programar los avisos del teléfono
  // (reprogramar también lo registra para los avisos del servidor si ya dio
  // permiso). En la web no hace nada.
  const rolAvisos = session.status === "authed" ? session.profile.role : null;
  useEffect(() => {
    if (rolAvisos !== "familiar" && rolAvisos !== "paciente") return;
    reprogramarAvisos().catch(() => {});
  }, [rolAvisos]);
  // Consentimientos de la versión vigente (Ley 8968): sin ellos no se entra
  // a nada más. Ver src/lib/consentimientos.ts.
  const { data: consentimientos, isPending: consentLoading, refetch: recargarConsentimientos } = useMisConsentimientos(session.status === "authed");
  const currentUserId = session.status === "authed" ? session.session.user.id : null;
  const lastUserId = useAppStore((s) => s.lastUserId);
  const resetOnboardingForNewAccount = useAppStore((s) => s.resetOnboardingForNewAccount);
  const setRealUserName = useAppStore((s) => s.setRealUserName);

  useEffect(() => {
    if (currentUserId && lastUserId !== currentUserId) resetOnboardingForNewAccount(currentUserId);
  }, [currentUserId, lastUserId, resetOnboardingForNewAccount]);

  useEffect(() => {
    setRealUserName(session.status === "authed" ? session.profile.nombre : "");
  }, [session, setRealUserName]);

  if (session.status === "loading") {
    return <div className="min-h-[40vh]" />;
  }
  if (session.status === "anon") {
    if (pathname === "/app/login") return <>{children}</>;
    // Preserva a dónde iba (ej. un enlace de recordatorio de WhatsApp que
    // abre directo una actividad) — sin esto, tocar el enlace sin sesión
    // iniciada perdía el destino y siempre caía en la home genérica del rol.
    const next = encodeURIComponent(pathname + search);
    return <Navigate to={`/app/login?next=${next}`} replace />;
  }
  const { role } = session.profile;

  // A deactivated account (integramente_flujos_interaccion_usuarios.md §6
  // punto 6) can still be carrying a still-valid JWT — the Auth-level ban
  // only blocks the NEXT sign-in, it doesn't revoke an already-issued
  // token. Signing out here closes that gap immediately instead of waiting
  // for the token to expire on its own.
  if (!session.profile.is_active) {
    return <DesactivadaGate />;
  }

  // Accounts created with the generic starter password (alta asistida)
  // can't reach anything else until they set a real one.
  if (session.profile.must_change_password && pathname !== "/app/cambiar-password") {
    return <Navigate to="/app/cambiar-password" replace />;
  }
  if (!session.profile.must_change_password && pathname === "/app/cambiar-password") {
    return <Navigate to={roleHome(role)} replace />;
  }
  // Reaching here means we're legitimately on cambiar-password (the check
  // above already sent anyone who shouldn't be here elsewhere) — stop
  // before the onboarding-gate rules below, which don't know about this
  // route and would otherwise bounce a patient-less familiar/paciente to
  // /app/consent, ping-ponging against the redirect above forever.
  if (pathname === "/app/cambiar-password") {
    return <>{children}</>;
  }

  // Aceptación de las condiciones y consentimientos por separado. Va antes
  // que todo lo demás (también antes del cuestionario) y aplica a todos los
  // roles: al subir VERSION_LEGAL, cada cuenta vuelve a pasar por acá.
  {
    if (consentLoading) return <div className="min-h-[40vh]" />;
    // No cargaron: no es lo mismo que «faltan». Se dice y se reintenta.
    if (!consentimientos) {
      return (
        <div className="max-w-[680px] mx-auto px-5 py-10 sm:px-8">
          <ErrorDeCarga onReintentar={() => void recargarConsentimientos()} />
        </div>
      );
    }
    const falta = faltaAceptar(role, consentimientos);
    const enConsentimiento = pathname === "/app/consentimiento";
    if (falta && !enConsentimiento) {
      const destino = pathname === "/app/login" ? new URLSearchParams(search).get("next") : pathname + search;
      const sufijo = destino && destino.startsWith("/app/") && destino !== "/app/login" ? `?next=${encodeURIComponent(destino)}` : "";
      return <Navigate to={`/app/consentimiento${sufijo}`} replace />;
    }
    if (enConsentimiento) {
      if (falta) return <>{children}</>;
      const next = new URLSearchParams(search).get("next");
      return <Navigate to={next && next.startsWith("/app/") ? next : "/app/login"} replace />;
    }
  }

  if ((role === "familiar" || role === "paciente") && patientLoading) {
    return <div className="min-h-[40vh]" />;
  }

  // Fase 11: un paciente ya evaluado con el cuestionario viejo
  // (schema_version < 2) debe volver a completarlo por completo antes de
  // seguir usando la app — decisión ya tomada con el usuario (re-registro
  // forzado, sin migración best-effort). Salta directo al cuestionario, sin
  // pasar de nuevo por /app/consent (el consentimiento ya se dio la
  // primera vez).
  const needsReregistration = (role === "familiar" || role === "paciente") && myPatient?.needsReregistration === true;

  if (pathname === "/app/login") {
    // Only trusted once the hard gates below (consent, re-registration)
    // don't apply — a next= pointing at a WhatsApp deep link never skips
    // those, it just replaces the generic role-home fallback.
    const nextParam = new URLSearchParams(search).get("next");
    const next = nextParam && nextParam.startsWith("/app/") ? nextParam : null;
    const home =
      (role === "familiar" || role === "paciente") && !myPatient
        ? "/app/consent"
        : needsReregistration
          ? "/app/perfil/bienvenida"
          : next
            ? next
            : role === "paciente" && myPatient?.vista_completa
              ? "/app/hoy"
              : role === "profesional" && session.profile.es_admin
                ? "/app/profesional/admin"
                : roleHome(role);
    return <Navigate to={home} replace />;
  }
  // Mi cuenta, Contactanos y Mis datos y permisos son de todas las cuentas,
  // también con el cuestionario sin terminar (el menú las ofrece siempre, y
  // los derechos sobre los datos no dependen de completarlo).
  const deLaCuenta = esRutaDeLaCuenta(pathname);
  const onOnboardingPath = pathname === "/app/consent" || pathname.startsWith("/app/perfil");
  if ((role === "familiar" || role === "paciente") && !myPatient && !onOnboardingPath && !deLaCuenta) {
    return <Navigate to="/app/consent" replace />;
  }
  if (needsReregistration && !pathname.startsWith("/app/perfil") && !deLaCuenta) {
    return <Navigate to="/app/perfil/bienvenida" replace />;
  }
  if ((role === "familiar" || role === "paciente") && myPatient && !needsReregistration && pathname === "/app/consent") {
    return <Navigate to={roleHome(role)} replace />;
  }
  // A patient with no familiar can be granted the same full access a
  // familiar gets (clinic's call, at accept time) — send them into the
  // familiar route tree instead of the deliberately minimal participant one.
  if (role === "paciente" && myPatient?.vista_completa && pathname.startsWith("/app/participante")) {
    // El aviso de comida abre la misma pantalla en su versión completa.
    const misma = pathname.match(/^\/app\/participante(\/(?:comida|herramientas|nutricion).*)$/);
    return <Navigate to={misma ? `/app${misma[1]}` : "/app/hoy"} replace />;
  }
  if (pathname.startsWith("/app/participante") && role !== "paciente") {
    return <Navigate to="/app/login" replace />;
  }
  if (pathname.startsWith("/app/profesional") && role !== "profesional") {
    return <Navigate to="/app/login" replace />;
  }
  // Cada rol nuevo, solo en lo suyo.
  if (pathname.startsWith("/app/equipo") && role !== "equipo") return <Navigate to="/app/login" replace />;
  if (pathname.startsWith("/app/referidor") && role !== "referidor") return <Navigate to="/app/login" replace />;
  if ((role === "equipo" || role === "referidor") && !pathname.startsWith(`/app/${role}`) && !deLaCuenta && !["/app/consentimiento", "/app/cambiar-password", "/app/login"].includes(pathname)) {
    return <Navigate to={roleHome(role)} replace />;
  }
  return <>{children}</>;
}

function Principal() {
  return (
    <main id="contenido" tabIndex={-1} className="min-w-0 focus:outline-none">
      <Outlet />
    </main>
  );
}

export default function AppLayout() {
  // El color del área (src/index.css). En la raíz, para que también lo tomen
  // las hojas y ventanas que se dibujan en el body.
  const { pathname } = useLocation();
  const area = useCalcularArea(pathname);
  useLayoutEffect(() => {
    document.documentElement.dataset.area = area;
    return () => {
      delete document.documentElement.dataset.area;
    };
  }, [area]);
  return (
    // Una sola columna que nunca crece más que la pantalla (minmax(0, 1fr)):
    // con la columna implícita «auto», el menú de píldoras del celular (que
    // se desplaza de lado) estiraba toda la app a ~520 px, el teléfono
    // alejaba el zoom y quedaba un gran espacio en blanco al final de las
    // pantallas cortas. overflow-x-clip: las animaciones que entran de lado
    // (cada pregunta del cuestionario, translateX de 24 px) tampoco pueden
    // ensanchar la página; clip no crea un contenedor de scroll, así que los
    // encabezados sticky siguen funcionando.
    <AreaActual value={area}>
    <div className="min-h-screen grid overflow-x-clip" style={{ gridTemplateRows: "auto 1fr", gridTemplateColumns: "minmax(0, 1fr)" }}>
      <AppHeader />
      <AvisoSinConexion />
      <AvisoBreve />
      <RouteGuard>
      <LimiteDeError ruta={pathname} inicio={{ texto: "Ir al inicio", href: "/app/login" }}>
      <Routes>
        <Route index element={<Navigate to="/app/login" replace />} />
        <Route path="login" element={<Login />} />
        <Route path="cambiar-password" element={<CambiarPassword />} />
        {/* Pantallas sueltas (sin menú): su propio <main> para el lector de pantalla. */}
        <Route element={<Principal />}>
        <Route path="consent" element={<Consent />} />
        <Route path="consentimiento" element={<Consentimiento />} />
        <Route path="mis-datos" element={<MisDatos />} />
        <Route path="mis-datos/informe" element={<InformeDatosPage />} />
        {/* El menú de la cuenta: páginas con «Atrás» (src/pages/cuenta). */}
        <Route path="cuenta" element={<MiCuenta />} />
        <Route path="cuenta/persona" element={<PerfilPersona />} />
        <Route path="cuenta/programa" element={<ProgramaPagina />} />
        <Route path="cuenta/acompanantes" element={<AcompanantesPagina />} />
        <Route path="cuenta/calendario" element={<CalendarioPagina />} />
        <Route path="cuenta/auditoria" element={<AuditoriaPagina />} />
        <Route path="cuenta/como-estas" element={<ComoEstas />} />
        <Route path="cuenta/preguntas" element={<PreguntasCortas />} />
        <Route path="contacto" element={<ContactoPagina />} />
        <Route path="perfil/resumen" element={<PerfilResumen />} />
        <Route path="perfil/final" element={<ResumenFinal />} />
        <Route path="perfil/pausa" element={<PausaCuestionario />} />
        <Route path="perfil/invitar" element={<InvitarContraparte />} />
        <Route path="perfil/programa" element={<ElegirPrograma />} />
        <Route path="perfil/:step" element={<OnboardingStep />} />
        </Route>

        <Route element={<FamiliarShell />}>
          <Route path="hoy" element={<Hoy />} />
          <Route path="hoy/actividad/:taskId" element={<Actividad />} />
          {/* Actividades extra (fuera del plan): desde el final de Hoy. */}
          <Route path="hoy/extras" element={<Extras />} />
          <Route path="hoy/extras/:resourceId" element={<Sugerida />} />
          <Route path="plan" element={<Plan />} />
          {/* La misma pantalla de actividad, abierta desde Mi semana: así
              «Volver» y el menú inferior saben que se vino de ahí. */}
          <Route path="plan/actividad/:taskId" element={<Actividad />} />
          <Route path="historial" element={<HistorialSemanas />} />
          <Route path="album" element={<Album />} />
          <Route path="comida" element={<ComidaSegunArea><Comida /></ComidaSegunArea>} />
          {/* Herramientas: las áreas de la app (src/lib/areas.ts). */}
          <Route path="herramientas" element={<Herramientas />} />
          <Route path="herramientas/cocina" element={<Navigate to="/app/nutricion/cocina" replace />} />
          <Route path="nutricion" element={<ConNutricion />}>
            <Route index element={<Navigate to="menu" replace />} />
            <Route path="menu" element={<MiMenu />} />
            <Route path="dia" element={<EvaluarDia />} />
            <Route path="receta" element={<RecetaMenu />} />
            <Route path="indicaciones" element={<Indicaciones />} />
            {/* La lista de compras se quitó (2026-12-29): su enlace lleva a Mi menú. */}
            <Route path="compras" element={<Navigate to="/app/nutricion/menu" replace />} />
            <Route path="semana" element={<SemanaMenu />} />
            <Route path="gustos" element={<PreguntasCortas enNutricion />} />
            <Route path="informes" element={<InformesNutricion />} />
            <Route path="equipo" element={<EquipoNutricion />} />
            <Route path="mediciones" element={<Mediciones />} />
            <Route path="ayuda" element={<AyudaNutricion />} />
            <Route path="cocina" element={<Cocina />} />
            <Route path="plato" element={<MiPlato />} />
            <Route path="etiqueta" element={<Etiqueta />} />
            <Route path="clara" element={<ClaraNutricion />} />
          </Route>
          {/* Reorganización del menú familiar: Plan+Semana → Mi semana,
              Dudas+Mensajes → Ayuda, Actividades → dentro de Mi semana
              (filtradas por perfil). Las rutas viejas redirigen para no
              romper enlaces ya enviados (WhatsApp, correos). */}
          <Route path="actividades" element={<Navigate to="/app/plan" replace />} />
          <Route path="asistente" element={<Navigate to="/app/ayuda" replace />} />
          <Route path="ayuda" element={<AyudaFamiliar />} />
          <Route path="emergencia" element={<Emergencia />} />
          <Route path="mensajes" element={<Navigate to="/app/ayuda" replace />} />
          <Route path="revision" element={<Revision />} />
          <Route path="resumen" element={<Resumen />} />
          <Route path="resumen-medico" element={<ResumenMedico />} />
        </Route>

        <Route path="participante" element={<ParticipantShell />}>
          <Route path="hoy" element={<ParticipanteHoy />} />
          <Route path="actividad/:taskId" element={<ParticipanteActividad />} />
          <Route path="ayuda" element={<Ayuda />} />
          <Route path="comida" element={<ComidaSegunArea participante><Comida participante /></ComidaSegunArea>} />
          <Route path="herramientas" element={<Herramientas participante />} />
          <Route path="herramientas/cocina" element={<Navigate to="/app/participante/nutricion/cocina" replace />} />
          <Route path="nutricion" element={<ConNutricion participante />}>
            <Route index element={<Navigate to="menu" replace />} />
            <Route path="menu" element={<MiMenu participante />} />
            <Route path="semana" element={<SemanaMenu participante />} />
            {/* «Necesito ayuda», con los colores y el menú de Nutrición. */}
            <Route path="equipo" element={<Ayuda />} />
            <Route path="dia" element={<EvaluarDia participante />} />
            <Route path="receta" element={<RecetaMenu participante />} />
            <Route path="indicaciones" element={<Indicaciones participante />} />
            <Route path="mediciones" element={<Mediciones participante />} />
            <Route path="ayuda" element={<AyudaNutricion participante />} />
            <Route path="cocina" element={<Cocina participante />} />
            <Route path="plato" element={<MiPlato participante />} />
            <Route path="etiqueta" element={<Etiqueta participante />} />
          </Route>
          <Route path="emergencia" element={<Emergencia participante />} />
          <Route path="revision" element={<Revision />} />
          <Route path="resumen" element={<Resumen />} />
        </Route>

        <Route path="profesional" element={<ProfesionalShell />}>
          <Route path="panel" element={<Panel />} />
          {/* El seguimiento de cuentas vive ahora en Usuarios. */}
          <Route path="seguimiento" element={<Navigate to="/app/profesional/usuarios" replace />} />
          <Route path="plantillas" element={<Plantillas />} />
          <Route path="tareas" element={<TareasEquipo />} />
          <Route path="usuarios" element={<Usuarios />} />
          <Route path="admin" element={<Administracion />} />
          <Route path="biblioteca" element={<Biblioteca />} />
          <Route path="paciente/:id" element={<Paciente />} />
          {/* Las pantallas de demostración /ficha y /editor ya no existen: la ficha real es paciente/:id. */}
          <Route path="ficha" element={<Navigate to="/app/profesional/usuarios" replace />} />
          <Route path="editor" element={<Navigate to="/app/profesional/usuarios" replace />} />
          <Route path="alerta" element={<ProfesionalAlerta />} />
        </Route>

        {/* Fuera de FamiliarShell/ParticipantShell a propósito: el modo paso
            a paso es pantalla completa, sin la barra/nav del shell — mismo
            criterio que las rutas de alerta de abajo. AppHeader también se
            oculta para estas rutas (ver AppHeader.tsx). */}
        <Route element={<Principal />}>
        <Route path="hoy/actividad/:taskId/pasos" element={<ActividadPasos />} />
        <Route path="plan/actividad/:taskId/pasos" element={<ActividadPasos />} />
        <Route path="hoy/extras/:resourceId/pasos" element={<SugeridaPasos />} />
        <Route path="participante/actividad/:taskId/pasos" element={<ParticipanteActividadPasos />} />
        </Route>

        {/* Equipo clínico: sus tareas de revisión. */}
        <Route path="equipo" element={<RolShell />}>
          <Route index element={<EquipoInicio />} />
          <Route path="tarea/:id" element={<EquipoTarea />} />
        </Route>
        {/* Profesionales referidores: sus personas, referir y el programa. */}
        <Route path="referidor" element={<RolShell />}>
          <Route index element={<ReferidorInicio />} />
          <Route path="persona/:id" element={<ReferidorPersona />} />
        </Route>

<Route element={<Principal />}>
        <Route path="alerta/ideacion" element={<Ideacion />} />
        <Route path="alerta/maltrato" element={<Maltrato />} />
        <Route path="alerta/caida" element={<Caida />} />
        <Route path="alerta/cambio" element={<Cambio />} />
        <Route path="alerta/extravio" element={<Extravio />} />
        <Route path="alerta/rechazo" element={<Rechazo />} />

        <Route path="estado/offline" element={<Offline />} />
        <Route path="estado/vacio" element={<Vacio />} />
        </Route>

        <Route path="*" element={<Navigate to="/app/login" replace />} />
      </Routes>
      </LimiteDeError>
      </RouteGuard>
    </div>
    </AreaActual>
  );
}
