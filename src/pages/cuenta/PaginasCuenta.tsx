import type { ReactNode } from "react";
import { BotonVolver } from "../../components/ui/BotonVolver";
import { AspectoPagina, EnPagina } from "../../components/ui/enPagina";
import { MiPerfilModal } from "../../components/ui/MiPerfilModal";
import { MiProgramaModal } from "../../components/ui/MiProgramaModal";
import { ContactanosModal } from "../../components/ui/ContactanosModal";
import { CalendarModal } from "../../components/ui/CalendarSyncCard";
import { PerfilPersonaModal } from "../../components/familiar/PerfilPersonaModal";
import { SumarAcompanante } from "../../components/familiar/SumarAcompanante";
import { useSession, roleHome } from "../../lib/useSession";
import { useMyPatient } from "../../lib/useMyPatient";
import { useAppStore } from "../../lib/store";
import { useVolver } from "../../lib/useVolver";
import { useCerrarSesion } from "../../lib/useCerrarSesion";

// Las pantallas del menú de la cuenta, como páginas (antes eran ventanas).
// Mismo contenido que las ventanas de siempre: dentro de EnPagina se dibujan
// en la página, con el encabezado verde de la marca arriba, y se sale con
// «Atrás» (en el celular, en el encabezado de la app, en lugar del logo).

function useInicio(): string {
  const session = useSession();
  const { data: persona } = useMyPatient();
  if (session.status !== "authed") return "/app/login";
  const rol = session.profile.role;
  if (rol === "paciente" && persona?.vista_completa) return "/app/hoy";
  return roleHome(rol);
}

// Cuando el contenido pide cerrarse (por ejemplo «Listo»), se vuelve a la
// pantalla anterior; pero si en el mismo toque navegó a otra (editar una
// respuesta del cuestionario), no se vuelve atrás.
function useCerrar(respaldo: string) {
  const volver = useVolver(respaldo);
  return () => {
    const antes = window.location.pathname;
    setTimeout(() => {
      if (window.location.pathname === antes) volver();
    }, 0);
  };
}

// La columna de la página: «Atrás» (en escritorio) y el contenido. `titulo`:
// para las pantallas sin el encabezado verde, el título para el lector de
// pantalla.
export function PaginaCuenta({ children, titulo }: { children: ReactNode; titulo?: string }) {
  const inicio = useInicio();
  return (
    <AspectoPagina.Provider value={true}>
      <EnPagina.Provider value={true}>
        <div className="im-in max-w-[760px] mx-auto px-4 pt-4 pb-20 sm:px-8 sm:pt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
          <BotonVolver respaldo={inicio} />
          {titulo && <h1 className="sr-only">{titulo}</h1>}
          {children}
        </div>
      </EnPagina.Provider>
    </AspectoPagina.Provider>
  );
}

export function CuentaPagina() {
  const session = useSession();
  const cerrar = useCerrar(useInicio());
  const cerrarSesion = useCerrarSesion();
  const rol = session.status === "authed" ? session.profile.role : null;
  return (
    <PaginaCuenta>
      <MiPerfilModal onClose={cerrar} isSelf={rol === "paciente"} onLogoutAll={() => cerrarSesion("global")} />
    </PaginaCuenta>
  );
}

export function PerfilPersonaPagina() {
  const cerrar = useCerrar(useInicio());
  return (
    <PaginaCuenta>
      <PerfilPersonaModal onClose={cerrar} />
    </PaginaCuenta>
  );
}

export function ProgramaPagina() {
  const session = useSession();
  const cerrar = useCerrar(useInicio());
  return (
    <PaginaCuenta titulo="Mi programa">
      <MiProgramaModal onClose={cerrar} nombreCuenta={session.status === "authed" ? session.profile.nombre : ""} />
    </PaginaCuenta>
  );
}

export function AcompanantesPagina() {
  const cerrar = useCerrar(useInicio());
  return (
    <PaginaCuenta titulo="Quiénes acompañan">
      <SumarAcompanante onClose={cerrar} />
    </PaginaCuenta>
  );
}

export function CalendarioPagina() {
  const session = useSession();
  const { data: persona } = useMyPatient();
  const cerrar = useCerrar(useInicio());
  return (
    <PaginaCuenta titulo="Las actividades en tu calendario">
      {persona && session.status === "authed" && <CalendarModal patientId={persona.id} userId={session.session.user.id} onClose={cerrar} />}
    </PaginaCuenta>
  );
}

export function ContactoPagina() {
  const cerrar = useCerrar(useInicio());
  return (
    <PaginaCuenta>
      <ContactanosModal onClose={cerrar} />
    </PaginaCuenta>
  );
}

// Historial de auditoría (cuentas de la clínica): lo editado en esta sesión.
export function AuditoriaPagina() {
  const auditLog = useAppStore((s) => s.auditLog);
  return (
    <PaginaCuenta>
      <section className="bg-white rounded-[28px] border border-borde p-6 sm:p-7">
        <h1 className="font-serif font-normal text-2xl m-0 mb-1.5">Historial de auditoría</h1>
        <p className="m-0 mb-5 text-base text-tinta-tenue">Toda edición queda registrada con autor, fecha y acción.</p>
        {auditLog.length === 0 ? (
          <p className="m-0 text-base text-tinta-tenue">Todavía no hay actividad registrada en esta sesión.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {auditLog.map((entry) => (
              <div key={entry.id} className="bg-campo border border-borde-suave rounded-xl px-3.5 py-3">
                <p className="m-0 text-base text-tinta-tenue">
                  {entry.creadoEn} · <strong className="text-tinta">{entry.autor}</strong>
                </p>
                <p className="m-0 mt-0.5 text-base text-tinta">
                  {entry.entidad}: {entry.accion}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </PaginaCuenta>
  );
}
