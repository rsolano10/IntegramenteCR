import { iniciales } from "../../lib/iniciales";
import { useEstadoAvisos } from "../../lib/useEstadoAvisos";
import { PreferenciasAvisos } from "./PreferenciasAvisos";
import { AjustesTelefono } from "./AjustesTelefono";
import { useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useSession, type SessionState } from "../../lib/useSession";
import { CONSENTIMIENTOS, usePermiso, useRegistrarConsentimientos, type RolCuenta } from "../../lib/consentimientos";
import { useMyPatient, type MyPatient } from "../../lib/useMyPatient";
import { uploadAvatar } from "../../lib/avatar";
import { normalizeCrPhone } from "../../lib/phone";
import { useChangePassword } from "../../lib/useChangePassword";
import { planTiers } from "../../lib/mockData";
import { VentanaMarca, CargandoVentana, EncabezadoMarca, ChipMarca, PestanasMarca, TituloPestana } from "./VentanaMarca";
import { Button } from "./Button";
import { BotonWhatsApp } from "./BotonWhatsApp";
import { waEquipo } from "../../lib/whatsapp";
import { PasswordInput } from "./PasswordInput";
import { CalendarSyncActions } from "./CalendarSyncCard";
import { marcarCalendarioSuscrito } from "../../lib/calendarPrompt";
import { PasswordRequirements } from "./PasswordRequirements";

type Authed = Extract<SessionState, { status: "authed" }>;
type Tab = "perfil" | "familiar" | "avisos" | "seguridad";

// One "Mi cuenta" for every role. The outer component only waits for the
// session/patient to resolve: the form's useState initializers run once,
// so mounting it before the data arrived is what used to leave every field
// blank (useSession() starts in "loading" in each new component).
export function MiPerfilModal({ onClose, isSelf = false, onLogoutAll }: { onClose: () => void; isSelf?: boolean; onLogoutAll?: () => void }) {
  const session = useSession();
  const { data: myPatient, isPending } = useMyPatient();
  const ready = session.status === "authed" && (["profesional", "equipo", "referidor"].includes(session.profile.role) || !isPending);

  return (
    <VentanaMarca onClose={onClose}>
      {ready ? (
        <MiPerfilContent session={session as Authed} myPatient={myPatient ?? null} isSelf={isSelf} onClose={onClose} onLogoutAll={onLogoutAll} />
      ) : (
        <CargandoVentana />
      )}
    </VentanaMarca>
  );
}

function MiPerfilContent({
  session,
  myPatient,
  isSelf,
  onClose,
  onLogoutAll,
}: {
  session: Authed;
  myPatient: MyPatient | null;
  isSelf: boolean;
  onClose: () => void;
  onLogoutAll?: () => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const { profile } = session;
  const user = session.session.user;
  const email = user.email ?? "";
  // Cuentas del equipo (sin paciente propio): clínica, equipo clínico y referidores.
  const isProfesional = profile.role === "profesional" || profile.role === "equipo" || profile.role === "referidor";

  const [tab, setTab] = useState<Tab>("perfil");
  const [fotoUrl, setFotoUrl] = useState(profile.foto_url);
  const [nombre, setNombre] = useState(profile.nombre);
  const [especialidad, setEspecialidad] = useState(profile.especialidad ?? "");
  const [phone, setPhone] = useState(formatCrPhone(profile.whatsapp_phone));
  const [patientNombre, setPatientNombre] = useState(myPatient?.nombre ?? "");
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
    (!!myPatient && (patientNombre.trim() !== myPatient.nombre || (patientEdad.trim() || null) !== (myPatient.edad ?? null)));

  const tabs: { id: Tab; label: string }[] = [
    { id: "perfil", label: "Mi perfil" },
    // Los datos de la persona que acompaña la familia están en «Perfil de …».
    ...(myPatient && isSelf ? [{ id: "familiar" as const, label: "Mi programa" }] : []),
    ...(!isProfesional ? [{ id: "avisos" as const, label: "Avisos" }] : []),
    { id: "seguridad", label: "Seguridad" },
  ];

  const roleLabel = isProfesional
    ? profile.especialidad || "Equipo clínico"
    : profile.role === "paciente"
      ? "Participante del programa"
      : myPatient
        ? `Familiar de ${myPatient.nombre}`
        : "Familiar";

  async function refreshSession() {
    // useSession() only re-reads profiles on an auth state change — force
    // one so the header picks up the new name/photo right away.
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
    if (!nombre.trim()) {
      setTab("perfil");
      setError("Tu nombre no puede quedar vacío.");
      return;
    }
    if (phoneError) {
      setTab("perfil");
      setError(phoneError);
      return;
    }
    if (myPatient && !patientNombre.trim()) {
      setTab("familiar");
      setError("El nombre no puede quedar vacío.");
      return;
    }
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

    // Only nombre/edad — modalidad is clinic-only since the privilege fix
    // (set_patient_modalidad), and sending it here used to make every save
    // fail with a permission error.
    if (myPatient) {
      const { error: patientError } = await supabase
        .from("patients")
        .update({ nombre: patientNombre.trim(), edad: patientEdad.trim() || null })
        .eq("id", myPatient.id);
      if (patientError) {
        setSaving(false);
        setError("No pudimos guardar los datos de la persona. Probá de nuevo.");
        return;
      }
    }

    await refreshSession();
    await queryClient.invalidateQueries({ queryKey: ["my-patient", user.id] });
    setSaving(false);
    setSaved(true);
  }

  const initials = iniciales(nombre);

  return (
    <div>
      {/* Encabezado: identidad de la cuenta de un vistazo */}
      <input ref={fileRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
      <EncabezadoMarca
        ceja="Mi cuenta"
        titulo={nombre.trim() || profile.nombre}
        inicio={
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="Cambiar foto de perfil"
            className="group relative w-[72px] h-[72px] rounded-full overflow-hidden ring-4 ring-white/25 shrink-0 cursor-pointer disabled:opacity-60 border-0 p-0"
          >
            {fotoUrl ? (
              <img src={fotoUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="w-full h-full flex items-center justify-center bg-beige-serenidad text-verde-profundo font-serif text-2xl">{initials || "·"}</span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-tinta/55 text-[14px] font-semibold text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
              {uploading ? "Subiendo…" : "Cambiar"}
            </span>
          </button>
        }
        chips={
          <>
            <ChipMarca>{roleLabel}</ChipMarca>
          </>
        }
      />
      <PestanasMarca tabs={tabs} tab={tab} onTab={setTab} />

      <div className="px-5 sm:px-8 py-7">
        {tab === "perfil" && (
          <div className="grid gap-4.5">
            <TituloPestana ceja="Mi perfil">Tus datos</TituloPestana>
            <Field label="Tu nombre">
              <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" className={inputClass} />
            </Field>
            {profile.role === "equipo" ? (
              // La especialidad de una cuenta del equipo la cambia la coordinación (da permisos).
              <ReadOnlyRow label="Especialidad" value={profile.especialidad || "Sin especialidad"} note="La cambia la coordinación." />
            ) : isProfesional ? (
              <Field label="Especialidad">
                <input
                  type="text"
                  value={especialidad}
                  onChange={(e) => setEspecialidad(e.target.value)}
                  placeholder="Ej.: Neuropsicología"
                  className={inputClass}
                />
              </Field>
            ) : (
              <Field
                label="WhatsApp"
                hint={
                  phoneError ? undefined : profile.whatsapp_phone ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-semaforo-verde-claro" />
                      Acá te llegan los recordatorios de las actividades.
                    </span>
                  ) : (
                    "Agregalo para recibir recordatorios de las actividades."
                  )
                }
                error={phoneError ?? undefined}
              >
                <div className="flex items-stretch">
                  <span className="inline-flex items-center px-3.5 rounded-l-xl border-[1.5px] border-r-0 border-borde-campo bg-pastilla-fondo text-base text-tinta-suave">
                    +506
                  </span>
                  <input aria-label="Teléfono de WhatsApp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="8888 8888"
                    className={`${inputClass} rounded-l-none`}
                  />
                </div>
              </Field>
            )}
            <ReadOnlyRow label="Correo" value={email} note="Es tu usuario para entrar. Para cambiarlo, escribinos." />
            <AjustesTelefono />
          </div>
        )}

        {tab === "familiar" && myPatient && (
          <div className="grid gap-4.5">
            <TituloPestana ceja="Mi programa">Tus datos en el programa</TituloPestana>
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
              <Field label="Nombre">
                <input type="text" value={patientNombre} onChange={(e) => setPatientNombre(e.target.value)} className={inputClass} />
              </Field>
              <Field label="Edad">
                <input type="text" inputMode="numeric" value={patientEdad} onChange={(e) => setPatientEdad(e.target.value)} className={inputClass} />
              </Field>
            </div>
            {/* El programa de la familia tiene su propia ventana («Mi programa»
                en el menú); el participante lo sigue viendo acá. */}
            {isSelf && <ProgramaCard
              patient={myPatient}
              onChoose={() => {
                onClose();
                navigate("/app/perfil/programa");
              }}
            />}
          </div>
        )}

        {tab === "avisos" && (
          <div className="grid gap-6">
            <TituloPestana ceja="Avisos" detalle="Cómo y cuándo te avisamos de las actividades.">
              Recordatorios
            </TituloPestana>
            <AvisosTelefono />
            {profile.role !== "paciente" && <PreferenciasAvisos />}
            <AvisosTab
              userId={user.id}
              hasPhone={!!profile.whatsapp_phone}
              initialWhatsapp={profile.whatsapp_notifications_enabled}
              initialRiesgoAuto={profile.avisar_riesgo_auto}
            />
            {/* Las actividades en el calendario del teléfono (antes, «Avisos en tu teléfono» en el menú). */}
            {myPatient && myPatient.plan_status !== "pendiente" && (
              <section className="grid gap-2 border-t border-borde-suave pt-5">
                <p className="m-0 text-base font-semibold text-tinta">Las actividades en tu calendario</p>
                <p className="m-0 text-base leading-relaxed text-tinta-tenue">Agregalo una sola vez: cada semana nueva aparece sola, con un aviso en tu teléfono a la hora de cada actividad.</p>
                <CalendarSyncActions patientId={myPatient.id} onAdded={() => marcarCalendarioSuscrito(user.id)} />
              </section>
            )}
          </div>
        )}

        {tab === "seguridad" && (
          <div className="grid gap-4.5">
            <TituloPestana ceja="Seguridad">Tu acceso</TituloPestana>
          <SeguridadTab email={email} lastSignIn={user.last_sign_in_at} createdAt={user.created_at} onLogoutAll={onLogoutAll} />
          </div>
        )}

        {tab !== "seguridad" && tab !== "avisos" && (
          <div className="mt-6 pt-5 border-t border-borde-suave flex items-center justify-between gap-3 flex-wrap">
            <p className="m-0 text-base min-h-5" aria-live="polite">
              {error ? (
                <span className="text-alerta-texto">{error}</span>
              ) : saved && !dirty ? (
                <span className="text-semaforo-verde-texto">✓ Cambios guardados</span>
              ) : dirty ? (
                <span className="text-tinta-tenue">Tenés cambios sin guardar</span>
              ) : null}
            </p>
            <Button variant="ink" dense onClick={save} disabled={saving || !dirty}>
              {saving ? "Guardando…" : "Guardar cambios"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ProgramaCard({ patient, onChoose }: { patient: MyPatient; onChoose: () => void }) {
  const tier = planTiers.find((t) => t.id === patient.modalidad);
  const pendiente = patient.plan_status === "pendiente";
  return (
    <div className="rounded-2xl border border-borde bg-fila-calida p-4.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[14px] tracking-[0.12em] uppercase text-tinta-suave font-semibold">Programa</p>
          <p className="m-0 mt-1 font-serif text-[22px] text-tinta">{patient.programa_elegido && tier ? tier.nombre : "Sin elegir"}</p>
          {patient.programa_elegido && tier && (
            <p className="m-0 text-base text-tinta-suave">
              {tier.precio} {tier.periodo}
            </p>
          )}
        </div>
        <span
          className={`text-base font-semibold rounded-full px-2.5 py-1 ${
            pendiente ? "bg-aviso text-aviso-texto" : "bg-verde-tenue text-semaforo-verde-texto border border-borde-suave"
          }`}
        >
          {pendiente ? "En preparación" : "Activo"}
        </span>
      </div>
      <p className="m-0 mt-3 text-base leading-relaxed text-tinta-suave">
        {pendiente
          ? "El equipo clínico está armando el plan. Mientras tanto podés cambiar de programa."
          : "Para cambiar de programa, escribinos por WhatsApp."}
      </p>
      {!pendiente && (
        <BotonWhatsApp variant="outline" href={waEquipo("Quiero cambiar de programa.", patient.nombre)} className="mt-3" />
      )}
      {pendiente && (
        <Button variant="secondary" size="sm" onClick={onChoose} className="mt-3">
          {patient.programa_elegido ? "Ver o cambiar programa" : "Elegir programa"}
        </Button>
      )}
    </div>
  );
}

function SeguridadTab({
  email,
  lastSignIn,
  createdAt,
  onLogoutAll,
}: {
  email: string;
  lastSignIn?: string;
  createdAt: string;
  onLogoutAll?: () => void;
}) {
  const [confirmAll, setConfirmAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [done, setDone] = useState(false);
  const { changePassword, loading, error, setError } = useChangePassword(email);
  const mismatch = !!confirmPw && confirmPw.length >= newPw.length && confirmPw !== newPw;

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

  const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric" }) : "—");

  return (
    <div className="grid gap-4.5">
      <div className="grid grid-cols-2 gap-3">
        <ReadOnlyRow label="Cuenta creada" value={fmt(createdAt)} />
        <ReadOnlyRow label="Último ingreso" value={fmt(lastSignIn)} />
      </div>
      <div className="rounded-2xl border border-borde p-4.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="m-0 text-base font-semibold text-tinta">Contraseña</p>
            <p className="m-0 text-base text-tinta-tenue">{done ? "✓ Actualizada hace un momento" : "Te recomendamos cambiarla cada cierto tiempo."}</p>
          </div>
          {!open && (
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
              Cambiar
            </Button>
          )}
        </div>
        {open && (
          <div className="grid gap-3.5 mt-4 pt-4 border-t border-borde-suave">
            <Field label="Contraseña actual">
              <PasswordInput value={currentPw} onChange={setCurrentPw} autoComplete="current-password" placeholder="••••••••" />
            </Field>
            <Field label="Nueva contraseña">
              <PasswordInput value={newPw} onChange={setNewPw} autoComplete="new-password" placeholder="••••••••" />
              <PasswordRequirements password={newPw} />
            </Field>
            <Field label="Confirmar nueva contraseña" error={mismatch ? "Las contraseñas no coinciden." : undefined}>
              <PasswordInput value={confirmPw} onChange={setConfirmPw} onEnter={submit} autoComplete="new-password" invalid={mismatch} placeholder="••••••••" />
            </Field>
            {error && <p className="m-0 text-base text-alerta-texto">{error}</p>}
            <div className="flex gap-2.5 justify-end">
              <Button
                variant="secondary"
                size="sm"
                disabled={loading}
                onClick={() => {
                  setOpen(false);
                  setError("");
                  setCurrentPw("");
                  setNewPw("");
                  setConfirmPw("");
                }}
              >
                Cancelar
              </Button>
              <Button variant="ink" size="sm" onClick={submit} disabled={loading || !currentPw || !newPw || !confirmPw}>
                {loading ? "Guardando…" : "Guardar contraseña"}
              </Button>
            </div>
          </div>
        )}
      </div>
      {onLogoutAll && (
        <div className="rounded-2xl border border-borde p-4.5">
          <p className="m-0 text-base font-semibold text-tinta">Cerrar sesión en todos los dispositivos</p>
          <p className="m-0 mb-3 text-base text-tinta-tenue">Útil si entraste desde un teléfono o computadora que ya no usás.</p>
          {!confirmAll ? (
            <Button variant="secondary" size="sm" onClick={() => setConfirmAll(true)} className="text-alerta-texto">
              Cerrar todas las sesiones
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-base text-alerta-texto">¿Seguro? Vas a tener que volver a entrar en todos lados.</span>
              <Button variant="urgency" size="sm" onClick={onLogoutAll}>
                Sí, cerrar todas
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setConfirmAll(false)}>
                No
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Solo en la app: los avisos que programa el propio teléfono.
function AvisosTelefono() {
  const { estado, activar } = useEstadoAvisos();
  const [pidiendo, setPidiendo] = useState(false);
  if (!estado) return null;
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-borde p-4.5">
      <span>
        <span className="block text-base font-semibold text-tinta">Avisos en este teléfono</span>
        <span className="block mt-0.5 text-base leading-relaxed text-tinta-tenue">
          {estado === "activos"
            ? "Activos: a la hora de cada actividad, y lo que hay que preparar."
            : estado === "bloqueados"
              ? "Apagados. Activalos en Ajustes del teléfono → IntegraMente → Notificaciones."
              : "A la hora de cada actividad, y lo que hay que preparar para el día siguiente."}
        </span>
      </span>
      {estado === "activos" ? (
        <span className="shrink-0 mt-0.5 inline-flex items-center gap-1.5 text-base font-semibold text-semaforo-verde-texto">
          <span className="w-2 h-2 rounded-full bg-semaforo-verde-claro" />
          Activos
        </span>
      ) : estado === "sin-pedir" ? (
        <Button
          variant="principal"
          dense
          className="shrink-0"
          disabled={pidiendo}
          onClick={async () => {
            setPidiendo(true);
            await activar();
            setPidiendo(false);
          }}
        >
          Activar
        </Button>
      ) : null}
    </div>
  );
}

// Lo que antes era "Configuraciones" (una sola opción) más el interruptor
// de recordatorios por WhatsApp, que sí se guarda en la cuenta.
function AvisosTab({
  userId,
  hasPhone,
  initialWhatsapp,
  initialRiesgoAuto,
}: {
  userId: string;
  hasPhone: boolean;
  initialWhatsapp: boolean;
  initialRiesgoAuto: boolean;
}) {
  const [prefs, setPrefs] = useState({ whatsapp_notifications_enabled: initialWhatsapp, avisar_riesgo_auto: initialRiesgoAuto });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Recordatorios por WhatsApp = el permiso «whatsapp» (Mis datos y
  // permisos): un solo control. Al darlo o retirarlo, el servidor prende o
  // apaga también el interruptor de la cuenta.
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
    <div className="grid gap-4">
      <SwitchRow
        title="Recordatorios por WhatsApp"
        detail={
          hasPhone
            ? "En la mañana y antes del café de la tarde, con la próxima actividad; y la noche anterior, lo que hay que preparar. Si tenés la app con los avisos activos, te avisa la app y WhatsApp queda de respaldo."
            : "Agregá tu número en Mi perfil para activarlos."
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
      />
      {/* El texto exacto del permiso: activar el interruptor es dar el consentimiento. */}
      {hasPhone && <p className="m-0 -mt-2 text-base leading-relaxed text-tinta-tenue">Al activarlos: {textoWa}</p>}
      <SwitchRow
        title="Avisar automáticamente ante una caída, un cambio repentino o un extravío"
        detail="Al abrir esa guía en la app, el equipo recibe el aviso sin que tengas que tocar nada más. Siempre podés avisar a mano con el botón."
        checked={prefs.avisar_riesgo_auto}
        disabled={saving}
        onChange={(v) => save("avisar_riesgo_auto", v)}
      />
      {error && <p className="m-0 text-base text-alerta-texto">{error}</p>}
    </div>
  );
}

function SwitchRow({
  title,
  detail,
  checked,
  disabled = false,
  onChange,
}: {
  title: string;
  detail: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={`flex items-start justify-between gap-4 rounded-2xl border border-borde p-4.5 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <span>
        <span className="block text-base font-semibold text-tinta">{title}</span>
        <span className="block mt-0.5 text-base leading-relaxed text-tinta-tenue">{detail}</span>
      </span>
      <span className="relative shrink-0 mt-0.5">
        <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="block w-11 h-6 rounded-full bg-borde-campo peer-checked:bg-verde-serenidad transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-verde-serenidad/50" />
        <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

const inputClass =
  "w-full min-w-0 min-h-12 px-4 rounded-xl border-[1.5px] border-borde-control bg-campo font-sans text-[16px] text-tinta focus:border-verde-profundo";

function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="grid grid-cols-1 gap-2 text-base font-semibold text-tinta-suave">
      {label}
      {children}
      {error ? (
        <span role="alert" className="text-base font-normal text-alerta-texto">{error}</span>
      ) : hint ? (
        <span className="text-base font-normal text-tinta-tenue">{hint}</span>
      ) : null}
    </label>
  );
}

function ReadOnlyRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl bg-campo border border-borde-suave px-4 py-3">
      <p className="m-0 text-[14px] tracking-[0.08em] uppercase text-tinta-suave font-semibold">{label}</p>
      <p className="m-0 mt-0.5 text-base text-tinta break-all">{value}</p>
      {note && <p className="m-0 mt-1 text-base text-tinta-tenue">{note}</p>}
    </div>
  );
}

// "+50688887777" → "8888 7777" for display in the field (the +506 prefix
// is drawn beside it).
function formatCrPhone(e164: string | null): string {
  if (!e164) return "";
  const d = e164.replace(/\D/g, "").replace(/^506/, "");
  return d.length === 8 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
}
