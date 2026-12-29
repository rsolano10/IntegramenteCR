import { esNativa } from "./plataforma";
import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { aplicarDatosPendientes } from "./ingresoSocial";

// profesional = Clínica / Coordinación; equipo = equipo clínico (por tareas);
// referidor = profesional externo que refiere personas.
export type AppRole = "familiar" | "paciente" | "profesional" | "equipo" | "referidor";

export interface SessionProfile {
  role: AppRole;
  nombre: string;
  especialidad: string | null;
  foto_url: string | null;
  whatsapp_phone: string | null;
  whatsapp_notifications_enabled: boolean;
  must_change_password: boolean;
  onboarding_tour_seen: boolean;
  recorrido_nutricion_visto: boolean;
  is_active: boolean;
  avisar_riesgo_auto: boolean;
  // Administración del programa (negocio): su inicio es /app/profesional/admin.
  es_admin?: boolean;
}

export type SessionState =
  | { status: "loading"; session: null; profile: null }
  | { status: "anon"; session: null; profile: null }
  | { status: "authed"; session: Session; profile: SessionProfile };

const LOADING: SessionState = { status: "loading", session: null, profile: null };
const ANON: SessionState = { status: "anon", session: null, profile: null };

// Single source of truth for "who's signed in and what's their role" —
// wraps supabase.auth so every screen reads the same live session instead
// of each page re-deriving it. Replaces the old store.role/loginAs, which
// only ever simulated a role by guessing from the email prefix.
//
// Una sola suscripción y un solo pedido del perfil por cambio de sesión,
// compartidos por toda la app. Antes cada componente que lo usaba pedía el
// perfil por su cuenta y arrancaba en «loading»: una pantalla que se abría
// después (una actividad, al volver a Hoy) mostraba un instante algo
// equivocado mientras tanto (R-05 de la revisión de usabilidad).
let actual: SessionState = LOADING;
const oyentes = new Set<() => void>();
let iniciada = false;
let ultimaResolucion = 0;

function publicar(estado: SessionState) {
  actual = estado;
  for (const avisar of oyentes) avisar();
}

async function resolver(session: Session | null) {
  // Si llega otro cambio de sesión mientras se pide el perfil, gana el último.
  const turno = ++ultimaResolucion;
  if (!session) {
    publicar(ANON);
    return;
  }
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "role, nombre, especialidad, foto_url, whatsapp_phone, whatsapp_notifications_enabled, must_change_password, onboarding_tour_seen, recorrido_nutricion_visto, is_active, avisar_riesgo_auto, es_admin",
    )
    .eq("id", session.user.id)
    .single();
  if (turno !== ultimaResolucion) return;
  if (error || !data) {
    // App instalable sin señal: el perfil guardado la última vez, para
    // poder abrir y ver la semana. Cualquier otro error, a ingresar.
    const guardado = sinConexion(error) ? perfilGuardado(session.user.id) : null;
    publicar(guardado ? { status: "authed", session, profile: guardado } : ANON);
    return;
  }
  guardarPerfil(session.user.id, data as SessionProfile);
  publicar({ status: "authed", session, profile: data as SessionProfile });
}

function iniciar() {
  if (iniciada) return;
  iniciada = true;
  supabase.auth.getSession().then(({ data }) => resolver(data.session));
  // Sin await dentro del aviso de supabase-js (puede trabar su candado).
  supabase.auth.onAuthStateChange((event, session) => {
    void resolver(session);
    // Al volver de Google/Apple: «para quién es la cuenta» elegido antes de
    // salir (y, con Apple en la web, su token para poder revocarlo).
    if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) setTimeout(() => void aplicarDatosPendientes(session), 0);
  });
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useSession(): SessionState {
  iniciar();
  return useSyncExternalStore(suscribir, () => actual, () => actual);
}

// Solo en la app instalable (el teléfono es de la persona); en la web no se
// guarda. Se borra al cerrar sesión (ver main.tsx).
const clavePerfil = (uid: string) => `im-perfil:${uid}`;
function guardarPerfil(uid: string, perfil: SessionProfile) {
  if (!esNativa) return;
  try {
    window.localStorage.setItem(clavePerfil(uid), JSON.stringify(perfil));
  } catch {
    // Sin almacenamiento.
  }
}
function perfilGuardado(uid: string): SessionProfile | null {
  if (!esNativa) return null;
  try {
    const v = window.localStorage.getItem(clavePerfil(uid));
    return v ? (JSON.parse(v) as SessionProfile) : null;
  } catch {
    return null;
  }
}
export function borrarPerfilesGuardados() {
  try {
    for (const k of Object.keys(window.localStorage)) if (k.startsWith("im-perfil:")) window.localStorage.removeItem(k);
  } catch {
    // Sin almacenamiento.
  }
}
function sinConexion(error: { message?: string } | null) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return /fetch|network|conexi/i.test(error?.message ?? "");
}

export function roleHome(role: AppRole): string {
  if (role === "familiar") return "/app/hoy";
  if (role === "paciente") return "/app/participante/hoy";
  if (role === "equipo") return "/app/equipo";
  if (role === "referidor") return "/app/referidor";
  return "/app/profesional/panel";
}
