import { useNavigate } from "react-router-dom";
import { olvidarPush } from "./push";
import { esNativa } from "./plataforma";
import { borrarAvisos } from "./avisosLocales";
import { useAppStore } from "./store";
import { supabase } from "./supabase";

// Cerrar sesión, igual desde el menú de la cuenta que desde «Mi cuenta»
// («en todos los dispositivos»: scope global).
export function useCerrarSesion() {
  const navigate = useNavigate();
  const resetSessionState = useAppStore((s) => s.resetSessionState);
  return async function cerrarSesion(scope: "local" | "global" = "local") {
    // Navigate away FIRST: signOut() flips the session to "anon" and
    // RouteGuard reacts to that by itself redirecting any /app/* path to
    // /app/login. If that fires while we're still mounted there, it races
    // this navigate("/") and (last-write-wins) can leave you on the login
    // screen instead of home. Unmounting RouteGuard before signOut ever
    // starts its async work removes the race entirely.
    await Promise.all([olvidarPush(), borrarAvisos()]);
    // En la app no hay portada: «/» lleva al ingreso, que con la sesión
    // todavía abierta devolvía adentro. Primero se cierra, después se va.
    if (esNativa) {
      resetSessionState();
      await supabase.auth.signOut({ scope });
      navigate("/app/login", { replace: true });
      return;
    }
    navigate("/");
    resetSessionState();
    await supabase.auth.signOut({ scope });
  };
}
