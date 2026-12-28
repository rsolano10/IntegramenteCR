import { iniciales } from "../../lib/iniciales";
import { CampanaAvisos } from "../ui/CampanaAvisos";
import { useEffect, type ReactNode } from "react";
import { EVENTO_ABRIR_CUENTA, RUTA_CUENTA, type VentanaCuenta } from "../../lib/abrirCuenta";
import { useCerrarSesion } from "../../lib/useCerrarSesion";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../lib/store";
import { useSession } from "../../lib/useSession";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { useEsAdmin } from "../../lib/useEsAdmin";
import { AccountMenu } from "../ui/AccountMenu";
import { Logo, LogoEnCasa } from "../ui/Logo";
import { LogoOAtras } from "./LogoOAtras";
import { ROL_ETIQUETA } from "../../lib/areasSalud";
import { elegirPacienteActivo, empezarNuevoFamiliar, useMisPacientes } from "../../lib/pacienteActivo";
import { PestanasFamilia } from "./FamiliarNav";
import { areaDeRuta } from "../../lib/areas";

const crumbs: [string, string][] = [
  ["/app/login", "Ingreso"],
  ["/app/consent", "Consentimiento"],
  ["/app/perfil/resumen", "Tu cuestionario"],
  ["/app/perfil", "Perfil funcional"],
  ["/app/ayuda", "Ayuda"],
  ["/app/comida", "Comida y agua"],
  ["/app/herramientas", "Herramientas"],
  ["/app/nutricion", "Nutrición"],
  ["/app/emergencia", "Emergencia"],
  ["/app/hoy/actividad", "Actividad"],
  ["/app/hoy", "Hoy"],
  ["/app/plan", "Mi semana"],
  ["/app/revision", "Evaluación semanal"],
  ["/app/resumen-medico", "Resumen para el médico"],
  ["/app/resumen", "Resumen de la semana"],
  ["/app/equipo", "Equipo clínico"],
  ["/app/referidor", "Profesional referidor"],
  ["/app/profesional/tareas", "Tareas del equipo"],
  ["/app/participante/hoy", "Hoy"],
  ["/app/participante/actividad", "Actividad"],
  ["/app/participante/ayuda", "Pidió ayuda"],
  ["/app/profesional/panel", "Panel"],
  ["/app/profesional/usuarios", "Usuarios"],
  ["/app/profesional/biblioteca", "Biblioteca"],
  ["/app/profesional/plantillas", "Plantillas"],
  ["/app/profesional/admin", "Administración"],
  ["/app/profesional/paciente", "Ficha del paciente"],
  ["/app/profesional/alerta", "Alerta"],
  ["/app/alerta/ideacion", "Urgencia"],
  ["/app/alerta/maltrato", "Protección"],
  ["/app/alerta/caida", "Alerta · caída"],
  ["/app/alerta/cambio", "Alerta · cambio agudo"],
  ["/app/alerta/extravio", "Riesgo · extravío"],
  ["/app/alerta/rechazo", "Ajuste"],
  ["/app/estado/offline", "Sin conexión"],
  ["/app/estado/vacio", "Sin plan"],
];

// Las pantallas de la app de la familia (con su propio encabezado).
const RUTAS_FAMILIA = ["/app/cuenta", "/app/contacto", "/app/mis-datos", "/app/hoy", "/app/plan", "/app/historial", "/app/album", "/app/ayuda", "/app/comida", "/app/herramientas", "/app/nutricion", "/app/emergencia", "/app/revision", "/app/resumen", "/app/resumen-medico"];

function crumbFor(pathname: string): string {
  const hit = crumbs.find(([prefix]) => pathname.startsWith(prefix));
  return hit ? hit[1] : "";
}

export function AppHeader() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const role = session.status === "authed" ? session.profile.role : null;
  const nombre = session.status === "authed" ? session.profile.nombre : "";
  const foto = session.status === "authed" ? session.profile.foto_url : null;
  const especialidad = session.status === "authed" ? session.profile.especialidad : null;
  const { data: myPatient } = useMyPatient();
  const esAdmin = useEsAdmin();
  const { data: misPacientes } = useMisPacientes();
  const paraMi = useParaMi();
  const resetOnboardingForNewAccount = useAppStore((s) => s.resetOnboardingForNewAccount);
  const doLogout = useCerrarSesion();
  // Otras pantallas (los botones de Clara en Ayuda, Mis datos) pueden pedir
  // abrir una pantalla del menú de la cuenta.
  useEffect(() => {
    const on = (e: Event) => navigate(RUTA_CUENTA[(e as CustomEvent<VentanaCuenta>).detail]);
    window.addEventListener(EVENTO_ABRIR_CUENTA, on);
    return () => window.removeEventListener(EVENTO_ABRIR_CUENTA, on);
  }, [navigate]);

  // The participant experience is deliberately minimal — large touch
  // targets, no navigation, no risk data. A generic header with an account
  // menu sitting above it works against that on purpose, so it's hidden
  // here instead of inside ParticipantShell (which never sees it mount).
  // Same reasoning as the participante check just below: the step-by-step
  // activity mode is deliberately full-screen (see StepByStepActivity.tsx)
  // — a persistent top bar would undercut "open directly into the
  // beautiful screen" from a WhatsApp tap.
  if (pathname.startsWith("/app/participante") || pathname.endsWith("/pasos")) return null;



  const menuCuenta = (etiqueta?: string) => (
        <AccountMenu
          etiqueta={etiqueta}
          initials={iniciales(nombre, "F")}
          foto={foto}
          name={nombre}
          subtitle={
            // paraMi sigue a la persona activa: con varias, solo la propia dice «Tu cuenta».
            role === "paciente" || paraMi
              ? "Tu cuenta"
              : myPatient
                ? `Familiar de ${myPatient.nombre}`
                : "Completá el perfil de la persona que acompañás"
          }
          // Agrupado: lo de la cuenta de quien entra, lo de la persona del
          // programa, y al final contacto y salir.
          // Con varias personas, el encabezado del menú cambia entre ellas.
          cambio={
            role === "familiar" && myPatient && session.status === "authed"
              ? {
                  opciones: (misPacientes ?? []).filter((p) => p.id !== myPatient.id).map((p) => ({ id: p.id, texto: p.nombre })),
                  onElegir: (id) => {
                    if (session.status !== "authed") return;
                    elegirPacienteActivo(session.session.user.id, id);
                    navigate("/app/hoy");
                  },
                  // Inscribir a otra persona al programa (su cuestionario).
                  onNuevo: () => {
                    if (session.status !== "authed") return;
                    empezarNuevoFamiliar();
                    resetOnboardingForNewAccount(session.session.user.id);
                    navigate("/app/perfil/bienvenida");
                  },
                }
              : undefined
          }
          // Lo de quien entra, y «Perfil de …» para todo lo de la persona
          // que acompaña (su ventana con pestañas). Para la cuenta de la
          // propia persona, sus opciones directo en el menú.
          items={[
            { label: "Mi cuenta", icono: "cuenta" as const, onClick: () => navigate(RUTA_CUENTA["mi-perfil"]) },
            // Todo lo de la persona que acompaña, en su propia ventana.
            ...(myPatient && role === "familiar" ? [{ label: paraMi ? "Mi perfil" : `Perfil de ${myPatient.nombre.split(" ")[0]}`, icono: "persona" as const, onClick: () => navigate(RUTA_CUENTA["perfil-persona"]) }] : []),
            ...(myPatient && !myPatient.needsReregistration ? [{ label: "Herramientas", icono: "herramientas" as const, onClick: () => navigate("/app/herramientas") }] : []),
            { label: "Mis datos y permisos", icono: "datos" as const, onClick: () => navigate(RUTA_CUENTA["mis-datos"]) },
            ...(myPatient && role === "paciente"
              ? [
                  { label: "Mi perfil", icono: "persona" as const, onClick: () => navigate("/app/perfil/resumen") },
                  { label: "Resumen para el médico", icono: "medico" as const, onClick: () => navigate("/app/resumen-medico") },
                  { label: "Quiénes me acompañan", icono: "acompanan" as const, onClick: () => navigate(RUTA_CUENTA.acompanante) },
                ]
              : []),
            { label: "Contactanos", icono: "contacto" as const, onClick: () => navigate(RUTA_CUENTA.contacto) },
            { label: "Cerrar sesión", icono: "salir" as const, onClick: () => doLogout(), danger: true },
          ]}
        />
  );


  // La app de la familia: una sola barra del crema de la página, alineada
  // al mismo contenedor que el contenido. Logo con «en casa», las pestañas
  // al lado (en escritorio; en el celular van abajo) y, a la derecha, el
  // avatar con el nombre de la persona del programa (el resto, en el menú).
  // El perfil (y su edición) también, una vez terminada la inscripción;
  // durante la inscripción esas mismas pantallas siguen con su encabezado.
  // El ingreso tiene su propia pantalla de marca (PantallaAcceso), sin encabezado.
  if (pathname === "/app/login" && role === null) return null;

  const inscripcionHecha = !!myPatient && myPatient.programa_elegido && !myPatient.needsReregistration;
  const enAppFamilia =
    (role === "familiar" || areaDeRuta(pathname) === "nutricion") && (RUTAS_FAMILIA.some((r) => pathname === r || pathname.startsWith(`${r}/`)) || (inscripcionHecha && pathname.startsWith("/app/perfil/")));
  // La campana de avisos de la cuenta (semana gratis, revisión…), a la
  // izquierda de la cuenta: solo para la familia y la persona del programa.
  const campana = <CampanaAvisos patient={myPatient} nombreCuenta={nombre} />;
  if (enAppFamilia) {
    return <EncabezadoFamilia myPatient={myPatient} menuCuenta={menuCuenta(nombre.split(" ")[0] || "Mi cuenta")} campana={campana} />;
  }
  const isAuthed = session.status === "authed";
  // Logo del libro de marca (isotipo + logotipo), igual que en el home.
  const logoContent = <Logo size="sm" />;

  return (
    <header className="flex items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 lg:px-8 py-3.5 bg-white border-b border-borde sticky top-0 z-20">
      <div className="flex items-center gap-3 sm:gap-5 min-w-0">
        {/* Logged in, the logo is a label, not an exit — leaving the app is
            only ever "Cerrar sesión" so a stray tap can't drop someone out
            of their session without meaning to. */}
        {isAuthed ? (
          // En el celular, en una pantalla secundaria, «‹ Atrás» en lugar del logo.
          <LogoOAtras logo={<span className="flex items-center">{logoContent}</span>} />
        ) : (
          <Link to="/" aria-label="IntegraMente en Casa, ir al inicio" className="flex items-center no-underline shrink-0">
            {logoContent}
          </Link>
        )}
        {crumbFor(pathname) && (
          <span className="hidden sm:inline text-base text-tinta-tenue pl-5 border-l border-borde truncate">{crumbFor(pathname)}</span>
        )}
      </div>

      {(role === "familiar" || (role === "paciente" && myPatient?.vista_completa)) && <div className="flex items-center gap-2 sm:gap-3 shrink-0">{campana}{menuCuenta()}</div>}

      {role === "profesional" && (
        <AccountMenu
          initials={iniciales(nombre, "P")}
          foto={foto}
          name={nombre}
          subtitle={esAdmin ? "Administrador del sistema" : (especialidad ?? "Equipo clínico")}
          badge={esAdmin ? "Administrador" : undefined}
          items={[
            { label: "Mi cuenta", onClick: () => navigate(RUTA_CUENTA["mi-perfil"]) },
            { label: "Historial de auditoría", onClick: () => navigate(RUTA_CUENTA.auditoria) },
            { label: "Condiciones y privacidad", onClick: () => window.open("/legal/privacidad", "_blank") },
            { label: "Cerrar sesión", onClick: () => doLogout(), danger: true },
          ]}
        />
      )}

      {(role === "equipo" || role === "referidor") && (
        <AccountMenu
          initials={iniciales(nombre, "P")}
          foto={foto}
          name={nombre}
          subtitle={[ROL_ETIQUETA[role], especialidad].filter(Boolean).join(" · ")}
          items={[
            { label: "Mi cuenta", onClick: () => navigate(RUTA_CUENTA["mi-perfil"]) },
            { label: "Condiciones y privacidad", onClick: () => window.open("/legal/privacidad", "_blank") },
            { label: "Cerrar sesión", onClick: () => doLogout(), danger: true },
          ]}
        />
      )}

      {role === null && pathname !== "/app/login" && (
        <button
          type="button"
          onClick={() => doLogout()}
          className="shrink-0 min-h-11 px-3.5 sm:px-4.5 rounded-full border-[1.5px] border-borde bg-transparent font-sans text-base sm:text-base font-semibold cursor-pointer hover:border-verde-serenidad"
        >
          Cerrar sesión
        </button>
      )}

    </header>
  );
}

// El encabezado de la app de la familia (Hoy, Mi semana, Ayuda y sus
// pantallas): logo, pestañas en escritorio y la cuenta. En el celular, en
// una pantalla secundaria, el «‹ Atrás» reemplaza al logo.
function EncabezadoFamilia({ myPatient, menuCuenta, campana }: { myPatient: ReturnType<typeof useMyPatient>["data"]; menuCuenta: ReactNode; campana: ReactNode }) {
  const { pathname } = useLocation();
  const nutricion = areaDeRuta(pathname) === "nutricion";
  const pendiente = !!myPatient && (myPatient.estado_cuenta === "rechazada" || (myPatient.plan_status === "pendiente" && !myPatient.tiene_plan_visible));
  return (
    <header className={`sticky top-0 z-20 ${nutricion ? "bg-fondo-papel border-b-[3px] border-mostaza-vital" : "border-b bg-fondo-papel/95 backdrop-blur-sm border-borde"}`}>
      {/* A todo el ancho: logo a la izquierda y avatar a la derecha, con
          aire; las pestañas centradas sobre la columna del contenido. */}
      <div className="relative h-14 sm:h-16 lg:h-[76px] px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        {/* En Nutrición el logo queda siempre; el «Atrás» va en la pantalla. */}
        {nutricion ? <LogoEnCasa /> : <LogoOAtras />}
        {!pendiente && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <PestanasFamilia />
          </div>
        )}
        {/* Con varios familiares: a quién acompaña ahora, y cambiar.
            El botón de la cuenta dice quién entró. */}
        <div className="shrink-0 flex items-center gap-2 sm:gap-3">
          {campana}
          {menuCuenta}
        </div>
      </div>
    </header>
  );
}
