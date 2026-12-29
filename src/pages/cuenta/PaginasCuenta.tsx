import { ContenidoPrograma } from "../../components/ui/ContenidoPrograma";
import { resumenPrograma } from "../../lib/estadoPrograma";
import { CalendarSyncActions } from "../../components/ui/CalendarSyncCard";
import { AcompanantesContenido } from "../../components/familiar/SumarAcompanante";
import { WhatsAppIcon } from "../../components/ui/WhatsAppIcon";
import { Bloque, Fila, Grupo, PaginaAjustes, Seccion } from "../../components/pagina/Ajustes";
import { FiguraAcompanan, FiguraBrote, FiguraCalendario, FiguraConversacion, FiguraLista } from "../../components/pagina/Figuras";
import { useSession } from "../../lib/useSession";
import { useMyPatient } from "../../lib/useMyPatient";
import { useParaMi } from "../../lib/useParaMi";
import { useAppStore } from "../../lib/store";
import { repetirRecorrido } from "../../lib/useProductTour";
import { rutaNutricion } from "../../lib/areas";
import { useArea } from "../../lib/useArea";
import { waEquipo } from "../../lib/whatsapp";
import { marcarCalendarioSuscrito } from "../../lib/calendarPrompt";

// Las pantallas más cortas del menú de la cuenta. Mi cuenta y Perfil de …
// tienen su propio archivo (MiCuenta.tsx, PerfilPersona.tsx).

export function ProgramaPagina() {
  const session = useSession();
  const { data: persona } = useMyPatient();
  const paraMi = useParaMi();
  if (!persona) {
    return (
      <PaginaAjustes titulo="El programa">
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      </PaginaAjustes>
    );
  }
  const { nombre, estado } = resumenPrograma(persona);
  // «Semana gratis · quedan 7 días» → dos datos: el estado y lo que falta.
  const [estadoCorto, resto] = estado.split(" · ");
  return (
    <PaginaAjustes
      titulo={paraMi ? "Mi programa" : `El programa de ${persona.nombre.split(" ")[0]}`}
      figura={<FiguraBrote />}
      datos={[
        { etiqueta: "Programa", valor: nombre },
        { etiqueta: "Estado", valor: estadoCorto },
        !!resto && (resto.startsWith("quedan ") ? { etiqueta: "Quedan", valor: resto.slice(7) } : { etiqueta: "Además", valor: resto }),
      ]}
    >
      <ContenidoPrograma patient={persona} nombreCuenta={session.status === "authed" ? session.profile.nombre : ""} />
    </PaginaAjustes>
  );
}

export function AcompanantesPagina() {
  const { data: persona } = useMyPatient();
  const paraMi = useParaMi();
  const quien = persona?.nombre.split(" ")[0];
  return (
    <PaginaAjustes
      titulo={paraMi ? "Quiénes te acompañan" : quien ? `Quiénes acompañan a ${quien}` : "Quiénes acompañan"}
      figura={<FiguraAcompanan />}
    >
      <AcompanantesContenido />
    </PaginaAjustes>
  );
}

export function CalendarioPagina() {
  const session = useSession();
  const { data: persona } = useMyPatient();
  return (
    <PaginaAjustes titulo="Las actividades en tu calendario" bajada="Agregalo una sola vez: cada semana nueva aparece sola, con un aviso a la hora de cada actividad." figura={<FiguraCalendario />}>
      {persona && session.status === "authed" && (
        <Grupo>
          <Bloque>
            <CalendarSyncActions patientId={persona.id} onAdded={() => marcarCalendarioSuscrito(session.session.user.id)} />
          </Bloque>
        </Grupo>
      )}
    </PaginaAjustes>
  );
}

// WhatsApp es el único canal con el equipo (cuenta, programa, pagos y dudas
// del cuidado). Correo y teléfono quedan como alternativa. Ante una
// urgencia, el 9‑1‑1.
const CORREO = "programas.integramente@gmail.com";
const TELEFONO = "+506 8343 5772";
const WHATSAPP = "+506 8346 4703";

export function ContactoPagina() {
  const area = useArea();
  return (
    <PaginaAjustes
      titulo="Contactanos"
      bajada="Estamos para acompañarte: dudas del cuidado, tu cuenta, el programa o la app."
      figura={<FiguraConversacion />}
    >
      <Seccion tono="serenidad" titulo="Respuesta al instante">
        <Grupo>
          <Fila titulo="Preguntale a Clara" detalle="Dudas de la app, las actividades y el día a día. A cualquier hora." icono={<IconoClara />} to={area === "nutricion" ? rutaNutricion("clara", false) : "/app/ayuda"} />
          <Fila
            titulo="Ver cómo se usa la app"
            detalle={area === "nutricion" ? "El recorrido de Nutrición, otra vez. Es un minuto." : "El recorrido del primer día, otra vez. Es un minuto."}
            icono={<IconoRecorrido />}
            to={area === "nutricion" ? rutaNutricion("menu", false) : "/app/hoy"}
            onClick={() => repetirRecorrido(area)}
          />
        </Grupo>
      </Seccion>

      <Seccion tono="serenidad" titulo="Hablar con el equipo" descripcion="Para tu cuenta, los pagos o algo del cuidado que no puede esperar a la evaluación de la semana.">
        <Grupo>
          <Fila
            titulo="WhatsApp"
            detalle={
              <>
                <span className="text-tinta">{WHATSAPP}</span>
                <br />
                Lunes a sábado, de 8:00 a.m. a 5:00 p.m.
              </>
            }
            icono={<WhatsAppIcon size={20} />}
            href={waEquipo()}
          />
          <Fila
            titulo="Correo"
            detalle={
              <>
                {/* Si no cabe, se corta en la arroba. */}
                <span className="text-tinta [overflow-wrap:anywhere]">
                  {CORREO.split("@")[0]}
                  <wbr />@{CORREO.split("@")[1]}
                </span>
                <br />
                Para enviar documentos.
              </>
            }
            icono={<IconoCorreo />}
            href={`mailto:${CORREO}`}
          />
          <Fila
            titulo="Teléfono"
            detalle={
              <>
                <span className="text-tinta">{TELEFONO}</span>
                <br />
                Para llamadas, no WhatsApp.
              </>
            }
            icono={<IconoTelefono />}
            href={`tel:${TELEFONO.replace(/\s/g, "")}`}
          />
        </Grupo>
      </Seccion>

      <Seccion tono="mostaza" titulo="Urgencias" descripcion="El equipo no atiende emergencias por WhatsApp.">
        <a href="tel:911" className="flex items-center gap-4 rounded-caja bg-alerta border-[1.5px] border-alerta-borde px-5 py-5 no-underline text-tinta hover:brightness-[0.98]">
          <span aria-hidden="true" className="w-12 h-12 shrink-0 rounded-full bg-alerta-texto text-white inline-flex items-center justify-center">
            <IconoTelefono />
          </span>
          <span className="min-w-0">
            <span className="block text-lectura font-semibold text-tinta">Ante una urgencia, llamá al</span>
            <span className="block font-serif text-titulo leading-none text-alerta-texto mt-1">9‑1‑1</span>
          </span>
        </a>
        <Grupo>
          <Bloque className="grid gap-3">
            <div>
              <p className="m-0 text-lectura font-semibold text-tinta">Después, avisanos</p>
              <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">Cuando pase la urgencia, contanos por WhatsApp qué ocurrió. Así el equipo ajusta el plan de la semana.</p>
            </div>
          </Bloque>
        </Grupo>
      </Seccion>
    </PaginaAjustes>
  );
}

// Historial de auditoría (cuentas de la clínica): lo editado en esta sesión.
export function AuditoriaPagina() {
  const auditLog = useAppStore((s) => s.auditLog);
  return (
    <PaginaAjustes titulo="Historial de auditoría" bajada="Toda edición queda registrada con autor, fecha y acción." figura={<FiguraLista />}>
      {auditLog.length === 0 ? (
        <p className="m-0 text-base text-tinta-suave">Todavía no hay actividad registrada en esta sesión.</p>
      ) : (
        <Grupo>
          {auditLog.map((entry) => (
            <Fila key={entry.id} titulo={`${entry.entidad}: ${entry.accion}`} detalle={`${entry.creadoEn} · ${entry.autor}`} />
          ))}
        </Grupo>
      )}
    </PaginaAjustes>
  );
}

function IconoCorreo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </svg>
  );
}

function IconoTelefono() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z" />
    </svg>
  );
}

function IconoClara() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

function IconoRecorrido() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="18.5" r="2.5" />
      <circle cx="18" cy="5.5" r="2.5" />
      <path d="M15.5 5.5H9a3.25 3.25 0 0 0 0 6.5h6a3.25 3.25 0 0 1 0 6.5H8.5" />
    </svg>
  );
}
