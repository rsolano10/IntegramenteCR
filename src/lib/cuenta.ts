import { useSession, roleHome } from "./useSession";
import { useMyPatient } from "./useMyPatient";

// A dónde vuelve «Atrás» si se entró directo (un enlace): el inicio de cada rol.
export function useInicioCuenta(): string {
  const session = useSession();
  const { data: persona } = useMyPatient();
  if (session.status !== "authed") return "/app/login";
  const rol = session.profile.role;
  if (rol === "paciente" && persona?.vista_completa) return "/app/hoy";
  return roleHome(rol);
}

// Los campos de texto de las páginas de la cuenta (grandes, sobre blanco).
export const claseCampo = "w-full min-w-0 min-h-[52px] px-4 rounded-2xl border-[1.5px] border-borde-control bg-white font-sans text-[17px] text-tinta focus:border-verde-profundo";
