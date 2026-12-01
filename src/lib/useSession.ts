import { esNativa } from "./plataforma";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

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
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>(LOADING);

  useEffect(() => {
    let cancelled = false;

    async function resolve(session: Session | null) {
      if (!session) {
        if (!cancelled) setState(ANON);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "role, nombre, especialidad, foto_url, whatsapp_phone, whatsapp_notifications_enabled, must_change_password, onboarding_tour_seen, is_active, avisar_riesgo_auto, es_admin",
        )
        .eq("id", session.user.id)
        .single();
      if (cancelled) return;
      if (error || !data) {
        // App instalable sin señal: el perfil guardado la última vez, para
        // poder abrir y ver la semana. Cualquier otro error, a ingresar.
        const guardado = sinConexion(error) ? perfilGuardado(session.user.id) : null;
        setState(guardado ? { status: "authed", session, profile: guardado } : ANON);
        return;
      }
      guardarPerfil(session.user.id, data as SessionProfile);
      setState({ status: "authed", session, profile: data as SessionProfile });
    }

    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => resolve(session));

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return state;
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
