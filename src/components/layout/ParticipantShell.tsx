import { iniciales } from "../../lib/iniciales";
import { olvidarPush } from "../../lib/push";
import { esNativa } from "../../lib/plataforma";
import { borrarAvisos } from "../../lib/avisosLocales";
import { useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../lib/store";
import { useSession } from "../../lib/useSession";
import { CuentaRechazada } from "./EstadoCuentaAviso";
import { useMyPatient } from "../../lib/useMyPatient";
import { supabase } from "../../lib/supabase";
import { uploadAvatar } from "../../lib/avatar";
import { useChangePassword } from "../../lib/useChangePassword";
import { tieneContrasena } from "../../lib/ingresoSocial";
import { PasswordRequirements } from "../ui/PasswordRequirements";
import { Modal } from "../ui/Modal";
import { WelcomeMessageModal } from "../ui/WelcomeMessageModal";
import { ProductTour } from "../ui/ProductTour";
import { nutricionTourSteps, participanteTourSteps } from "../../lib/tourSteps";
import { repetirRecorrido, useProductTour } from "../../lib/useProductTour";
import { CalendarSyncCard } from "../ui/CalendarSyncCard";
import { BigActionButton } from "../ui/BigActionButton";
import { useAplicarReferido } from "../../lib/referidos";
import { LogoOAtras } from "./LogoOAtras";
import { FamiliarNav } from "./FamiliarNav";
import { LogoEnCasa } from "../ui/Logo";
import { areaDeRuta, rutaNutricion } from "../../lib/areas";
import { useArea } from "../../lib/useArea";
import { RecargarAlDeslizar } from "../ui/RecargarAlDeslizar";

const bigInputClass = "w-full rounded-2xl border-[1.5px] border-borde-campo bg-campo px-5 py-4 font-sans text-[20px] text-tinta";

function PendienteRevision({ programaElegido }: { programaElegido: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-6 flex-1 justify-center text-center">
      <p className="m-0 text-[30px] leading-snug font-serif">Ya casi está listo</p>
      <p className="m-0 text-[20px] leading-relaxed text-tinta-suave">
        Tu equipo está preparando tus actividades. Pronto vas a tener novedades.
      </p>
      {!programaElegido && <BigActionButton onClick={() => navigate("/app/perfil/programa")}>Elegir mi programa</BigActionButton>}
    </div>
  );
}

// The participant experience has no AppHeader (deliberately minimal, see
// AppHeader.tsx's own guard) — so this is the only place a paciente without
// "vista completa" can see their photo or log out at all.
function AvatarMenu() {
  const navigate = useNavigate();
  const session = useSession();
  const { data: myPatient } = useMyPatient();
  useAplicarReferido(myPatient?.id);
  const resetSessionState = useAppStore((s) => s.resetSessionState);
  const area = useArea();
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<"menu" | "calendar" | "nombre" | "password">("menu");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [nombreValue, setNombreValue] = useState("");
  const [savingNombre, setSavingNombre] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const email = session.status === "authed" ? session.session.user.email ?? "" : "";
  // Cuenta solo de Google/Apple: crea una contraseña, sin pedir la actual.
  const conContrasena = session.status !== "authed" || tieneContrasena(session.session.user);
  const { changePassword, loading: pwLoading, error: pwError, setError: setPwError } = useChangePassword(email);

  if (session.status !== "authed") return null;
  const { nombre, foto_url } = session.profile;
  const initials = iniciales(nombre, "P");

  function closeAll() {
    setOpen(false);
    setScreen("menu");
    setError("");
    setPwError("");
  }

  async function doLogout() {
    await Promise.all([olvidarPush(), borrarAvisos()]);
    if (esNativa) {
      resetSessionState();
      await supabase.auth.signOut();
      navigate("/app/login", { replace: true });
      return;
    }
    navigate("/");
    resetSessionState();
    await supabase.auth.signOut();
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || session.status !== "authed") return;
    setError("");
    setUploading(true);
    try {
      const url = await uploadAvatar(session.session.user.id, file);
      const { error: updateError } = await supabase.from("profiles").update({ foto_url: url }).eq("id", session.session.user.id);
      if (updateError) throw updateError;
      await supabase.auth.refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar la foto.");
    } finally {
      setUploading(false);
    }
  }

  async function saveNombre() {
    if (session.status !== "authed" || !nombreValue.trim()) return;
    setSavingNombre(true);
    const { error: updateError } = await supabase.from("profiles").update({ nombre: nombreValue.trim() }).eq("id", session.session.user.id);
    setSavingNombre(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await supabase.auth.refreshSession();
    setScreen("menu");
  }

  async function submitPassword() {
    setPwError("");
    if (newPw !== confirmPw) {
      setPwError("Las contraseñas nuevas no coinciden.");
      return;
    }
    const ok = await changePassword(currentPw, newPw);
    if (ok) {
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setScreen("menu");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={foto_url ? "Tu cuenta" : `${initials}, tu cuenta`}
        data-tour="cuenta"
        className="w-12 h-12 rounded-full overflow-hidden border-2 border-white shrink-0 cursor-pointer"
      >
        {foto_url ? (
          <img src={foto_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center bg-verde-profundo text-white font-serif font-bold text-lg">{initials}</span>
        )}
      </button>

      {open && screen === "menu" && (
        <Modal onClose={closeAll}>
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-20 h-20 rounded-full overflow-hidden">
              {foto_url ? (
                <img src={foto_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="w-full h-full flex items-center justify-center bg-verde-profundo text-white font-serif font-bold text-2xl">{initials}</span>
              )}
            </div>
            <p className="m-0 text-[22px] font-serif">{nombre}</p>

            <input ref={fileRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
            <BigActionButton variant="caution" size="md" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? "Subiendo…" : "Cambiar foto"}
            </BigActionButton>
            {error && <p role="alert" className="m-0 text-lg text-alerta-texto">{error}</p>}
            <BigActionButton
              variant="secondary"
              size="md"
              onClick={() => {
                setNombreValue(nombre);
                setScreen("nombre");
              }}
            >
              Cambiar mi nombre
            </BigActionButton>
            {myPatient?.id && (
              <BigActionButton
                variant="principal"
                size="md"
                onClick={() => {
                  closeAll();
                  navigate("/app/participante/herramientas");
                }}
              >
                Herramientas
              </BigActionButton>
            )}
            {myPatient?.id && (
              <BigActionButton variant="soft" size="md" onClick={() => setScreen("calendar")}>
                Avisos en tu teléfono
              </BigActionButton>
            )}
            <BigActionButton variant="secondary" size="md" onClick={() => setScreen("password")}>
              {conContrasena ? "Cambiar contraseña" : "Crear contraseña"}
            </BigActionButton>
            <BigActionButton
              variant="secondary"
              size="md"
              onClick={() => {
                repetirRecorrido(area);
                closeAll();
                navigate(area === "nutricion" ? rutaNutricion("menu", true) : "/app/participante/hoy", { state: { recorrido: true } });
              }}
            >
              Ver cómo se usa
            </BigActionButton>
            <BigActionButton variant="principal" size="md" onClick={doLogout}>
              Cerrar sesión
            </BigActionButton>
          </div>
        </Modal>
      )}

      {open && screen === "nombre" && (
        <Modal onClose={closeAll}>
          <button type="button" onClick={() => setScreen("menu")} className="mb-3 border-none bg-transparent font-sans text-[16px] text-verde-profundo cursor-pointer p-0">
            ‹ Atrás
          </button>
          <p className="m-0 mb-4 text-[20px] leading-relaxed text-tinta">¿Cómo querés que te llamemos?</p>
          <input aria-label="¿Cómo querés que te llamemos?" autoComplete="given-name" type="text" value={nombreValue} onChange={(e) => setNombreValue(e.target.value)} className={`${bigInputClass} mb-4`} />
          {error && <p role="alert" className="m-0 mb-4 text-lg text-alerta-texto">{error}</p>}
          <BigActionButton variant="principal" disabled={savingNombre || !nombreValue.trim()} onClick={saveNombre}>
            {savingNombre ? "Guardando…" : "Guardar"}
          </BigActionButton>
        </Modal>
      )}

      {open && screen === "password" && (
        <Modal onClose={closeAll}>
          <button type="button" onClick={() => setScreen("menu")} className="mb-3 border-none bg-transparent font-sans text-[16px] text-verde-profundo cursor-pointer p-0">
            ‹ Atrás
          </button>
          <p className="m-0 mb-4 text-[20px] leading-relaxed text-tinta">{conContrasena ? "Cambiar contraseña" : "Crear contraseña"}</p>
          <div className="grid grid-cols-1 gap-3.5 mb-4">
            {conContrasena && (
              <input aria-label="Contraseña actual" autoComplete="current-password" type="password" placeholder="Contraseña actual" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className={bigInputClass} />
            )}
            <input aria-label="Nueva contraseña" autoComplete="new-password" type="password" placeholder="Nueva contraseña" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={bigInputClass} />
            <PasswordRequirements password={newPw} />
            <input aria-label="Confirmar nueva contraseña" autoComplete="new-password" type="password" placeholder="Confirmar nueva contraseña" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className={bigInputClass} />
          </div>
          {pwError && <p className="m-0 mb-4 text-lg text-alerta-texto">{pwError}</p>}
          <BigActionButton variant="principal" disabled={pwLoading || (conContrasena && !currentPw) || !newPw || !confirmPw} onClick={submitPassword}>
            {pwLoading ? "Guardando…" : "Guardar contraseña"}
          </BigActionButton>
        </Modal>
      )}

      {open && screen === "calendar" && myPatient?.id && (
        <Modal onClose={closeAll}>
          <button
            type="button"
            onClick={() => setScreen("menu")}
            className="mb-3 border-none bg-transparent font-sans text-[16px] text-verde-profundo cursor-pointer p-0"
          >
            ‹ Atrás
          </button>
          <p className="m-0 mb-4 text-[18px] leading-relaxed text-tinta">
            Agregá tus actividades al calendario de tu teléfono para recibir un aviso a la hora exacta de cada una.
          </p>
          <CalendarSyncCard patientId={myPatient.id} />
        </Modal>
      )}
    </>
  );
}

export function ParticipantShell() {
  const session = useSession();
  const { data: myPatient } = useMyPatient();
  const rechazada = myPatient?.estado_cuenta === "rechazada";
  const pendiente = rechazada || (myPatient?.plan_status === "pendiente" && !myPatient?.tiene_plan_visible);
  // El nombre que dio en el cuestionario (el de la ficha); el de la cuenta
  // puede ser genérico («Participante») si la creó otra persona.
  const nombre = (myPatient?.nombre?.trim() || (session.status === "authed" ? session.profile.nombre : "")).split(" ")[0];
  // The tour describes the activities screen — wait until there is one.
  const tour = useProductTour(!!myPatient && !pendiente);
  // El saludo solo en Hoy: en una actividad o en la ayuda, lo importante
  // tiene que quedar arriba.
  const { pathname } = useLocation();
  const conSaludo = pathname === "/app/participante/hoy" || pendiente;
  // «Necesito ayuda» siempre a mano en Hoy: fijo abajo, grande.
  // Nutrición: el logo, la cuenta (para cambiar de área) y sus
  // tres botones abajo.
  const nutricion = useArea() === "nutricion";
  const tourNutricion = useProductTour(!!myPatient && !pendiente && areaDeRuta(pathname) === "nutricion", "nutricion");
  const conBotonAyuda = pathname === "/app/participante/hoy" && !pendiente;

  return (
    <div className="im-in flex flex-col">
      {/* El mismo encabezado que la app de la familia (fijo arriba, color
          papel, «en casa» junto al logo): una sola app para todos. */}
      <header className={`sticky top-0 z-20 px-5 sm:px-8 ${nutricion ? "bg-fondo-papel border-b-[3px] border-mostaza-vital" : "border-b bg-fondo-papel/95 backdrop-blur-sm border-borde"}`}>
        <div className="max-w-xl mx-auto h-14 sm:h-16 flex items-center justify-between gap-3">
          {nutricion ? <LogoEnCasa /> : <LogoOAtras />}
          {nutricion && !conSaludo && <AvatarMenu />}
        </div>
      </header>
      {/* Compacto: el día y el saludo ayudan a orientarse, sin robarle
          lugar a las actividades. */}
      {conSaludo && (
      <div className="px-5 pt-5 pb-1 sm:px-8">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
          <div>
            <p className="m-0 text-[17px] leading-snug text-tinta-suave first-letter:uppercase">
              {new Date().toLocaleDateString("es-CR", { weekday: "long", timeZone: "America/Costa_Rica" })}
            </p>
            <h1 className="font-serif font-normal text-[26px] leading-tight m-0">Hola, {nombre}</h1>
          </div>
          <AvatarMenu />
        </div>
      </div>
      )}
      <main id="contenido" tabIndex={-1} className={`flex-1 px-5 py-6 sm:px-8 flex justify-center focus:outline-none ${conBotonAyuda || nutricion ? "pb-32" : ""}`}>
        <div className="w-full max-w-xl flex flex-col gap-5.5">
          {rechazada && myPatient ? (
            <CuentaRechazada patient={myPatient} />
          ) : pendiente ? (
            <PendienteRevision programaElegido={myPatient?.programa_elegido ?? true} />
          ) : (
            <>
              {/* Sin el aviso de la semana gratis: el participante no compra
                  nada, y menos en la pantalla de pedir ayuda. */}
              {conBotonAyuda ? (
                <RecargarAlDeslizar>
                  <div className="flex flex-col gap-5.5">
                    <Outlet />
                  </div>
                </RecargarAlDeslizar>
              ) : (
                <Outlet />
              )}
            </>
          )}
        </div>
      </main>

      {nutricion && !pendiente && <FamiliarNav participante />}

      {conBotonAyuda && (
        <div className="fixed bottom-0 inset-x-0 z-20 px-5 pt-3 pb-4 sm:px-8 bg-[linear-gradient(to_top,var(--color-fondo-papel)_75%,transparent)]">
          <Link
            to="/app/participante/ayuda"
            data-tour="pedir-ayuda"
            className="max-w-xl mx-auto flex items-center justify-center gap-3 min-h-16 rounded-2xl border-[1.5px] border-[#ecd9ae] bg-aviso text-aviso-texto font-sans font-bold text-[20px] no-underline shadow-elevada"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 8.2a4.3 4.3 0 0 1 7.5 2.6C19.5 16.4 12 21 12 21Z" />
            </svg>
            Necesito ayuda
          </Link>
        </div>
      )}

      {(() => {
        if (tourNutricion.pending) return <ProductTour key="nutricion" steps={nutricionTourSteps(true, true)} onFinish={tourNutricion.dismiss} inicio={rutaNutricion("menu", true)} />;
        if (tour.pending) return <ProductTour steps={participanteTourSteps} onFinish={tour.dismiss} inicio="/app/participante/hoy" />;
        if (!pendiente && myPatient?.welcome_message_pending) return <WelcomeMessageModal patientId={myPatient.id} />;
        return null;
      })()}
    </div>
  );
}
