import { Acceso } from "../components/auth/Acceso";

// Ingreso de la app (/app/login): la misma pantalla de marca que el sitio
// (/ingresar), con ingreso y registro. Después de entrar, RouteGuard decide
// a dónde va cada cuenta (inscripción pendiente, consentimiento, su inicio).
export function Login() {
  return <Acceso defaultMode="login" />;
}
