import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Fila, Grupo } from "../../components/pagina/Ajustes";
import { RUTA_CUENTA } from "../../lib/abrirCuenta";
import { empezarNuevoFamiliar } from "../../lib/pacienteActivo";
import { useAppStore } from "../../lib/store";
import { useCerrarSesion } from "../../lib/useCerrarSesion";
import { useSession } from "../../lib/useSession";

interface EstadoPausa {
  parte?: number;
  total?: number;
  modulo?: string;
  /** Estaba inscribiendo a otra persona: su cuenta ya tiene la app abierta. */
  nuevo?: boolean;
}

// Después de «Guardar y seguir después»: confirma que quedó guardado, dice
// por dónde va y qué se puede hacer mientras tanto.
export function PausaCuestionario() {
  const navigate = useNavigate();
  const session = useSession();
  const cerrarSesion = useCerrarSesion();
  const resetOnboarding = useAppStore((s) => s.resetOnboardingForNewAccount);
  const { parte, total, modulo, nuevo } = (useLocation().state as EstadoPausa | null) ?? {};

  function seguir() {
    if (nuevo && session.status === "authed") {
      // Las respuestas en memoria pueden ser ya las de la otra persona:
      // se empieza en blanco y se cargan las guardadas.
      empezarNuevoFamiliar();
      resetOnboarding(session.session.user.id);
    }
    navigate("/app/perfil/bienvenida", { state: { reanudar: true } });
  }

  return (
    <div className="im-in max-w-[600px] mx-auto px-5 py-12 pb-20 sm:px-8 text-center">
      <span aria-hidden="true" className="mx-auto mb-6 w-16 h-16 rounded-full bg-verde-profundo text-white flex items-center justify-center">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none">
          <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h1 className="m-0 mb-3 font-serif font-normal text-[28px] sm:text-[36px] leading-tight">Tus respuestas quedaron guardadas</h1>
      <p className="m-0 mb-8 text-[17px] leading-relaxed text-tinta-suave">
        {parte && total && modulo && (
          <>
            Vas por la parte {parte} de {total}: {modulo}.{" "}
          </>
        )}
        {nuevo
          ? "Para seguir otro día, abrí el menú de tu cuenta y tocá «Inscribir a otra persona»."
          : "Para seguir otro día, entrá con tu cuenta y volvés a la misma pregunta, también desde otro teléfono o computadora."}
      </p>
      <div className="grid gap-3 max-w-[360px] mx-auto">
        <Button onClick={seguir} fullWidth>
          Seguir ahora
        </Button>
        {nuevo && (
          <Button variant="secondary" to="/app/hoy" fullWidth>
            Volver a Hoy
          </Button>
        )}
      </div>

      {!nuevo && (
        <section className="mt-12 text-left">
          <h2 className="m-0 mb-1 font-serif font-normal text-[24px] leading-tight">Mientras tanto</h2>
          <p className="m-0 mb-4 text-base leading-relaxed text-tinta-suave">Las actividades y el plan aparecen cuando termines el cuestionario y el equipo lo revise.</p>
          <Grupo>
            <Fila titulo="Mi cuenta" detalle="Tu nombre, tu WhatsApp y tus avisos." to={RUTA_CUENTA["mi-perfil"]} />
            <Fila titulo="Mis datos y permisos" detalle="Qué guardamos y qué usos permitís." to={RUTA_CUENTA["mis-datos"]} />
            <Fila titulo="Contactanos" detalle="Si tenés una duda antes de seguir." to={RUTA_CUENTA.contacto} />
          </Grupo>
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => cerrarSesion()}
              className="min-h-11 px-3 border-none bg-transparent font-sans text-base font-semibold text-tinta-suave underline underline-offset-4 cursor-pointer"
            >
              Cerrar sesión
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
