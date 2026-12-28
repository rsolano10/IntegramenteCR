import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { iniciales } from "../../lib/iniciales";
import { useEstadoAvisos } from "../../lib/useEstadoAvisos";
import { supabase } from "../../lib/supabase";
import { useSession, type SessionState } from "../../lib/useSession";
import { tieneContrasena } from "../../lib/ingresoSocial";
import { CONSENTIMIENTOS, usePermiso, useRegistrarConsentimientos, type RolCuenta } from "../../lib/consentimientos";
import { useMyPatient, type MyPatient } from "../../lib/useMyPatient";
import { uploadAvatar } from "../../lib/avatar";
import { normalizeCrPhone } from "../../lib/phone";
import { useChangePassword } from "../../lib/useChangePassword";
import { planTiers } from "../../lib/mockData";
import { waEquipo } from "../../lib/whatsapp";
import { esNativa } from "../../lib/plataforma";
import { marcarCalendarioSuscrito } from "../../lib/calendarPrompt";
import { useCerrarSesion } from "../../lib/useCerrarSesion";
import { PreferenciasAvisos } from "../../components/ui/PreferenciasAvisos";
import { AjustesTelefono } from "../../components/ui/AjustesTelefono";
import { BotonWhatsApp } from "../../components/ui/BotonWhatsApp";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { PasswordRequirements } from "../../components/ui/PasswordRequirements";
import { CalendarSyncActions } from "../../components/ui/CalendarSyncCard";
import { BarraGuardar, Bloque, Campo, Fila, FilaInterruptor, FORMA_GOTA, Grupo, PaginaAjustes, Seccion, TextoCompleto } from "../../components/pagina/Ajustes";
import { claseCampo } from "../../lib/cuenta";

type Authed = Extract<SessionState, { status: "authed" }>;

// «Mi cuenta», para todos los roles. Espera a que lleguen la sesión y la
// persona: los valores iniciales del formulario se leen una sola vez.
export function MiCuenta() {
  const session = useSession();
  const { data: myPatient, isPending } = useMyPatient();
  const ready = session.status === "authed" && (["profesional", "equipo", "referidor"].includes(session.profile.role) || !isPending);
  if (!ready) {
    return (
      <PaginaAjustes titulo="Mi cuenta">
        <p className="m-0 text-base text-tinta-suave">Cargando…</p>
      </PaginaAjustes>
    );
  }
  return <Contenido session={session as Authed} myPatient={myPatient ?? null} />;
}

function Contenido({ session, myPatient }: { session: Authed; myPatient: MyPatient | null }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const cerrarSesion = useCerrarSesion();
  const fileRef = useRef<HTMLInputElement>(null);
  const { profile } = session;
  const user = session.session.user;
  const email = user.email ?? "";
  // Cuentas del equipo (sin paciente propio): clínica, equipo clínico y referidores.
  const isProfesional = profile.role === "profesional" || profile.role === "equipo" || profile.role === "referidor";
  // El participante con su propia cuenta: sus datos del programa están acá.
  const isSelf = profile.role === "paciente";

  const [fotoUrl, setFotoUrl] = useState(profile.foto_url);
  const [nombre, setNombre] = useState(profile.nombre);
  const [especialidad, setEspecialidad] = useState(profile.especialidad ?? "");
  const [phone, setPhone] = useState(formatCrPhone(profile.whatsapp_phone));
  const [patientEdad, setPatientEdad] = useState(myPatient?.edad ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const phoneError = phone.trim() && !normalizeCrPhone(phone) ? "Usá los 8 dígitos de un número de Costa Rica." : null;
  const dirty =
    nombre.trim() !== profile.nombre ||
    (isProfesional && profile.role !== "equipo" && especialidad.trim() !== (profile.especialidad ?? "")) ||
    (!isProfesional && (phone.trim() ? normalizeCrPhone(phone) : null) !== (profile.whatsapp_phone ?? null)) ||
    (isSelf && !!myPatient && (patientEdad.trim() || null) !== (myPatient.edad ?? null));

  const roleLabel = isProfesional
    ? profile.especialidad || "Equipo clínico"
    : profile.role === "paciente"
      ? "Participante del programa"
      : myPatient
        ? `Familiar de ${myPatient.nombre}`
        : "Familiar";

  async function refreshSession() {
    // useSession() solo vuelve a leer el perfil con un cambio de sesión:
    // se fuerza uno para que el encabezado muestre el nombre y la foto nuevos.
    await supabase.auth.refreshSession();
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const url = await uploadAvatar(user.id, file);
      const { error: updateError } = await supabase.from("profiles").update({ foto_url: url }).eq("id", user.id);
      if (updateError) throw updateError;
      setFotoUrl(url);
      await refreshSession();
    } catch {
      setError("No pudimos guardar la foto. Probá con otra imagen (JPG o PNG).");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setError("");
    setSaved(false);
    if (!nombre.trim()) return setError("Tu nombre no puede quedar vacío.");
    if (phoneError) return setError(phoneError);
    setSaving(true);

    const profileUpdate: Record<string, string | null> = { nombre: nombre.trim() };
    if (isProfesional && profile.role !== "equipo") profileUpdate.especialidad = especialidad.trim() || null;
    else profileUpdate.whatsapp_phone = phone.trim() ? normalizeCrPhone(phone) : null;

    const { error: profileError } = await supabase.from("profiles").update(profileUpdate).eq("id", user.id);
    if (profileError) {
      setSaving(false);
      setError("No pudimos guardar tus datos. Probá de nuevo.");
      return;
    }
    // El participante: su edad en el programa. (La modalidad la cambia solo
    // la clínica; el nombre en el programa, el equipo.)
    if (isSelf && myPatient && (patientEdad.trim() || null) !== (myPatient.edad ?? null)) {
      const { error: patientError } = await supabase
        .from("patients")
        .update({ edad: patientEdad.trim() || null })
        .eq("id", myPatient.id);
      if (patientError) {
        setSaving(false);
        setError("No pudimos guardar tus datos del programa. Probá de nuevo.");
        return;
      }
    }
    await refreshSession();
    await queryClient.invalidateQueries({ queryKey: ["my-patient", user.id] });
    setSaving(false);
    setSaved(true);
  }

  return (
    <PaginaAjustes
      titulo="Mi cuenta"
      bajada={`${nombre.trim() || profile.nombre} · ${roleLabel}`}
      figura={
        <>
          <input ref={fileRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
          {/* La foto, en la gota de la marca: se toca para cambiarla. */}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className={`relative block w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] ${FORMA_GOTA} overflow-hidden border-0 p-0 cursor-pointer disabled:opacity-60 ring-4 ring-white/25`}
          >
            {fotoUrl ? (
              <img src={fotoUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <span aria-hidden="true" className="w-full h-full flex items-center justify-center bg-white text-verde-profundo font-serif text-titulo">{iniciales(nombre) || "·"}</span>
            )}
            <span className="absolute inset-x-0 bottom-0 py-1.5 bg-tinta/90 text-nota leading-tight font-semibold text-white">{uploading ? "Subiendo…" : "Cambiar"}<span className="sr-only"> foto de perfil</span></span>
          </button>
        </>
      }
      datos={[
        !isProfesional && !isSelf && myPatient && { etiqueta: "Acompañás a", valor: myPatient.nombre.split(" ")[0] },
        isSelf && myPatient && { etiqueta: "Tu programa", valor: planTiers.find((t) => t.id === myPatient.modalidad)?.nombre ?? "Sin elegir" },
        !isProfesional && { etiqueta: "WhatsApp", valor: profile.whatsapp_phone ? formatCrPhone(profile.whatsapp_phone) : "Sin agregar" },
        { etiqueta: "Cuenta desde", valor: new Date(user.created_at).toLocaleDateString("es-CR", { month: "short", year: "numeric" }) },
      ]}
    >
      <Seccion tono="serenidad" titulo="Tus datos" descripcion={isProfesional ? "Así te ve el resto del equipo." : "Así te reconoce el equipo y por acá te llegan los recordatorios."}>
        <Grupo>
          <Bloque className="grid gap-5">
            <Campo label="Tu nombre">
              <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" className={claseCampo} />
            </Campo>
            {isSelf && myPatient && (
              <Campo label="Tu edad">
                <input type="text" inputMode="numeric" value={patientEdad} onChange={(e) => setPatientEdad(e.target.value.replace(/\D/g, "").slice(0, 3))} className={`${claseCampo} max-w-[10em]`} />
              </Campo>
            )}
            {profile.role === "equipo" ? null : isProfesional ? (
              <Campo label="Especialidad">
                <input type="text" value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} placeholder="Ej.: Neuropsicología" className={claseCampo} />
              </Campo>
            ) : (
              <Campo
                label="WhatsApp"
                ayuda={phoneError ? undefined : profile.whatsapp_phone ? "Acá te llegan los recordatorios de las actividades." : "Agregalo para recibir recordatorios de las actividades."}
                error={phoneError ?? undefined}
              >
                <div className="flex items-stretch">
                  <span className="inline-flex items-center px-4 rounded-l-2xl border-[1.5px] border-r-0 border-borde-control bg-campo text-lectura text-tinta-suave">+506</span>
                  <input
                    aria-label="Teléfono de WhatsApp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="8888 8888"
                    className={`${claseCampo} rounded-l-none`}
                  />
                </div>
              </Campo>
            )}
          </Bloque>
          {profile.role === "equipo" && <Fila titulo="Especialidad" detalle={`${profile.especialidad || "Sin especialidad"}. La cambia la coordinación.`} />}
          <Fila titulo="Correo" detalle={<><span className="text-tinta">{email}</span><br />Es tu usuario para entrar. Para cambiarlo, escribinos.</>} />
        </Grupo>
        <BarraGuardar estado={{ cambios: dirty, guardando: saving, guardado: saved && !dirty, error }} onGuardar={save} />
      </Seccion>

      {isSelf && myPatient && (
        <Seccion tono="mostaza" titulo="Tu programa">
          <ProgramaParticipante patient={myPatient} onElegir={() => navigate("/app/perfil/programa")} />
        </Seccion>
      )}

      {esNativa && (
        <Seccion tono="arena" titulo="En este teléfono" descripcion="Solo cambia en este teléfono.">
          <Grupo>
            <Bloque>
              <AjustesTelefono />
            </Bloque>
          </Grupo>
        </Seccion>
      )}

      {!isProfesional && (
        <Seccion tono="mostaza" titulo="Avisos" descripcion="Cómo y cuándo te avisamos de las actividades.">
          <AvisosTelefono />
          {profile.role !== "paciente" && <PreferenciasAvisos />}
          <Avisos userId={user.id} hasPhone={!!profile.whatsapp_phone} initialWhatsapp={profile.whatsapp_notifications_enabled} initialRiesgoAuto={profile.avisar_riesgo_auto} />
          {myPatient && myPatient.plan_status !== "pendiente" && (
            <Grupo>
              <Bloque className="grid gap-3">
                <div>
                  <p className="m-0 text-lectura font-semibold text-tinta">Las actividades en tu calendario</p>
                  <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">Agregalo una sola vez: cada semana nueva aparece sola, con un aviso en tu teléfono a la hora de cada actividad.</p>
                </div>
                <CalendarSyncActions patientId={myPatient.id} onAdded={() => marcarCalendarioSuscrito(user.id)} />
              </Bloque>
            </Grupo>
          )}
        </Seccion>
      )}

      <Seccion tono="arena" titulo="Seguridad" descripcion="Tu acceso a la cuenta.">
        <Seguridad email={email} lastSignIn={user.last_sign_in_at} createdAt={user.created_at} onLogoutAll={() => cerrarSesion("global")} />
      </Seccion>

      <button
        type="button"
        onClick={() => cerrarSesion()}
        className="justify-self-center min-h-12 px-6 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-alerta-texto cursor-pointer hover:border-alerta-borde"
      >
        Cerrar sesión
      </button>
    </PaginaAjustes>
  );
}

function ProgramaParticipante({ patient, onElegir }: { patient: MyPatient; onElegir: () => void }) {
  const tier = planTiers.find((t) => t.id === patient.modalidad);
  const pendiente = patient.plan_status === "pendiente";
  return (
    <Grupo>
      <Fila
        titulo={patient.programa_elegido && tier ? tier.nombre : "Sin elegir"}
        detalle={patient.programa_elegido && tier ? `${tier.precio} ${tier.periodo}` : undefined}
        lado={
          <span className={`text-base font-semibold rounded-full px-3 py-1 ${pendiente ? "bg-aviso text-aviso-texto" : "bg-verde-tenue text-semaforo-verde-texto"}`}>
            {pendiente ? "En preparación" : "Activo"}
          </span>
        }
      />
      <Bloque className="grid gap-3">
        <p className="m-0 text-base leading-relaxed text-tinta-suave">
          {pendiente ? "El equipo clínico está armando el plan. Mientras tanto podés cambiar de programa." : "Para cambiar de programa, escribinos por WhatsApp."}
        </p>
        {pendiente ? (
          <button type="button" onClick={onElegir} className="justify-self-start min-h-12 px-5 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-tinta cursor-pointer hover:border-verde-serenidad">
            {patient.programa_elegido ? "Ver o cambiar programa" : "Elegir programa"}
          </button>
        ) : (
          <BotonWhatsApp variant="outline" href={waEquipo("Quiero cambiar de programa.", patient.nombre)} />
        )}
      </Bloque>
    </Grupo>
  );
}

function Seguridad({ email, lastSignIn, createdAt, onLogoutAll }: { email: string; lastSignIn?: string; createdAt: string; onLogoutAll: () => void }) {
  const [confirmAll, setConfirmAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [done, setDone] = useState(false);
  const { changePassword, loading, error, setError } = useChangePassword(email);
  const session = useSession();
  // Cuenta solo de Google/Apple: crea una contraseña, sin pedir la actual.
  const conContrasena = session.status !== "authed" || tieneContrasena(session.session.user);
  const mismatch = !!confirmPw && confirmPw.length >= newPw.length && confirmPw !== newPw;
  const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" }) : "—");

  async function submit() {
    setError("");
    if (newPw !== confirmPw) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }
    if (await changePassword(currentPw, newPw)) {
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setOpen(false);
      setDone(true);
    }
  }

  function cancelar() {
    setOpen(false);
    setError("");
    setCurrentPw("");
    setNewPw("");
    setConfirmPw("");
  }

  const botonSuave = "min-h-11 px-4.5 rounded-full border-[1.5px] border-borde bg-white font-sans text-base font-semibold text-tinta cursor-pointer hover:border-verde-serenidad";

  return (
    <Grupo>
      <Fila
        titulo="Contraseña"
        detalle={
          done
            ? "✓ Actualizada hace un momento."
            : conContrasena
              ? "Te recomendamos cambiarla cada cierto tiempo."
              : "Entrás con Google o Apple. Si querés, creá una para entrar también con tu correo."
        }
        lado={
          !open && (
            <button type="button" onClick={() => setOpen(true)} className={botonSuave}>
              {conContrasena ? "Cambiar" : "Crear"}
            </button>
          )
        }
      />
      {open && (
        <Bloque className="grid gap-4 bg-campo">
          {conContrasena && (
            <Campo label="Contraseña actual">
              <PasswordInput value={currentPw} onChange={setCurrentPw} autoComplete="current-password" placeholder="••••••••" />
            </Campo>
          )}
          <Campo label="Nueva contraseña">
            <PasswordInput value={newPw} onChange={setNewPw} autoComplete="new-password" placeholder="••••••••" />
            <PasswordRequirements password={newPw} />
          </Campo>
          <Campo label="Confirmar nueva contraseña" error={mismatch ? "Las contraseñas no coinciden." : undefined}>
            <PasswordInput value={confirmPw} onChange={setConfirmPw} onEnter={submit} autoComplete="new-password" invalid={mismatch} placeholder="••••••••" />
          </Campo>
          {error && <p className="m-0 text-base text-alerta-texto">{error}</p>}
          <div className="flex flex-wrap gap-2.5 justify-end">
            <button type="button" onClick={cancelar} disabled={loading} className={botonSuave}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={loading || (conContrasena && !currentPw) || !newPw || !confirmPw}
              className="min-h-11 px-5 rounded-full border-0 bg-verde-profundo text-white font-sans text-base font-semibold cursor-pointer hover:bg-tinta disabled:opacity-50"
            >
              {loading ? "Guardando…" : "Guardar contraseña"}
            </button>
          </div>
        </Bloque>
      )}
      <Fila titulo="Cuenta creada" lado={<span className="text-base text-tinta-suave">{fmt(createdAt)}</span>} />
      <Fila titulo="Último ingreso" lado={<span className="text-base text-tinta-suave">{fmt(lastSignIn)}</span>} />
      <Bloque className="grid gap-3">
        <div>
          <p className="m-0 text-lectura font-semibold text-tinta">Cerrar sesión en todos los dispositivos</p>
          <p className="m-0 mt-1 text-base leading-relaxed text-tinta-suave">Útil si entraste desde un teléfono o computadora que ya no usás.</p>
        </div>
        {!confirmAll ? (
          <button type="button" onClick={() => setConfirmAll(true)} className={`${botonSuave} justify-self-start text-alerta-texto`}>
            Cerrar todas las sesiones
          </button>
        ) : (
          <div className="grid gap-2.5 rounded-fila bg-alerta border border-alerta-borde px-4 py-3.5">
            <p className="m-0 text-base text-alerta-texto">¿Seguro? Vas a tener que volver a entrar en todos lados.</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={onLogoutAll} className="min-h-11 px-5 rounded-full border-0 bg-alerta-texto text-white font-sans text-base font-semibold cursor-pointer">
                Sí, cerrar todas
              </button>
              <button type="button" onClick={() => setConfirmAll(false)} className={botonSuave}>
                No
              </button>
            </div>
          </div>
        )}
      </Bloque>
    </Grupo>
  );
}

// Solo en la app: los avisos que programa el propio teléfono.
function AvisosTelefono() {
  const { estado, activar } = useEstadoAvisos();
  const [pidiendo, setPidiendo] = useState(false);
  if (!estado) return null;
  return (
    <Grupo>
      <Fila
        titulo="Avisos en este teléfono"
        detalle={
          estado === "activos"
            ? "A la hora de cada actividad, y lo que hay que preparar."
            : estado === "bloqueados"
              ? "Apagados. Activalos en Ajustes del teléfono → IntegraMente → Notificaciones."
              : "A la hora de cada actividad, y lo que hay que preparar para el día siguiente."
        }
        lado={
          estado === "activos" ? (
            <span className="inline-flex items-center gap-1.5 text-base font-semibold text-semaforo-verde-texto">
              <span className="w-2.5 h-2.5 rounded-full bg-semaforo-verde-claro" />
              Activos
            </span>
          ) : estado === "sin-pedir" ? (
            <button
              type="button"
              disabled={pidiendo}
              onClick={async () => {
                setPidiendo(true);
                await activar();
                setPidiendo(false);
              }}
              className="min-h-11 px-5 rounded-full border-0 bg-verde-profundo text-white font-sans text-base font-semibold cursor-pointer disabled:opacity-60"
            >
              Activar
            </button>
          ) : null
        }
      />
    </Grupo>
  );
}

// Recordatorios por WhatsApp (= el permiso «whatsapp» de Mis datos y
// permisos: un solo control) y el aviso automático ante una situación de riesgo.
function Avisos({ userId, hasPhone, initialWhatsapp, initialRiesgoAuto }: { userId: string; hasPhone: boolean; initialWhatsapp: boolean; initialRiesgoAuto: boolean }) {
  const [prefs, setPrefs] = useState({ whatsapp_notifications_enabled: initialWhatsapp, avisar_riesgo_auto: initialRiesgoAuto });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const session = useSession();
  const rol = (session.status === "authed" ? session.profile.role : "familiar") as RolCuenta;
  const { permitido: conPermisoWa } = usePermiso("whatsapp");
  const registrar = useRegistrarConsentimientos();
  const textoWa = CONSENTIMIENTOS.find((c) => c.tipo === "whatsapp")!.texto(rol);

  async function save(field: keyof typeof prefs, next: boolean) {
    setError("");
    setPrefs((p) => ({ ...p, [field]: next }));
    setSaving(true);
    const { error: updateError } = await supabase.from("profiles").update({ [field]: next }).eq("id", userId);
    setSaving(false);
    if (updateError) {
      setPrefs((p) => ({ ...p, [field]: !next }));
      setError("No pudimos guardar el cambio. Probá de nuevo.");
      return;
    }
    await supabase.auth.refreshSession();
  }

  return (
    <>
      <Grupo>
        <FilaInterruptor
          titulo="Recordatorios por WhatsApp"
          detalle={
            hasPhone ? (
              "Un solo mensaje por día, a las 8:00 a.m., con la próxima actividad; y cuando empieza una semana, que ya está lista. Si tenés la app con los avisos activos, te avisa la app y no WhatsApp."
            ) : (
              "Agregá tu número en «Tus datos» para activarlos."
            )
          }
          checked={conPermisoWa && prefs.whatsapp_notifications_enabled && hasPhone}
          disabled={!hasPhone || saving || registrar.isPending}
          onChange={(v) => {
            setError("");
            setPrefs((p) => ({ ...p, whatsapp_notifications_enabled: v }));
            registrar.mutate(
              { rol, decisiones: { whatsapp: v } },
              {
                onError: () => {
                  setPrefs((p) => ({ ...p, whatsapp_notifications_enabled: !v }));
                  setError("No pudimos guardar el cambio. Probá de nuevo.");
                },
              },
            );
          }}
        >
          {/* El texto exacto del permiso: activar el interruptor es dar el consentimiento. */}
          {hasPhone && <TextoCompleto de="Recordatorios por WhatsApp" texto={textoWa} />}
        </FilaInterruptor>
        <FilaInterruptor
          titulo="Avisar automáticamente ante una caída, un cambio repentino o un extravío"
          detalle="Al abrir esa guía en la app, el equipo recibe el aviso sin que tengas que tocar nada más. Siempre podés avisar a mano con el botón."
          checked={prefs.avisar_riesgo_auto}
          disabled={saving}
          onChange={(v) => save("avisar_riesgo_auto", v)}
        />
      </Grupo>
      {error && <p className="m-0 text-base text-alerta-texto">{error}</p>}
    </>
  );
}

// "+50688887777" → "8888 7777" (el +506 va al lado, dibujado aparte).
function formatCrPhone(e164: string | null): string {
  if (!e164) return "";
  const d = e164.replace(/\D/g, "").replace(/^506/, "");
  return d.length === 8 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
}
