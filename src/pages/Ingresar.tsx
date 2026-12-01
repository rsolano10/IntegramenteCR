import { useSearchParams } from "react-router-dom";
import { Acceso } from "../components/auth/Acceso";

// Ingresar o crear la cuenta desde el sitio (los botones del home). Misma
// pantalla que el ingreso de la app (/app/login).
export function Ingresar() {
  const [searchParams] = useSearchParams();
  const defaultMode = searchParams.get("mode") === "register" ? "register" : "login";
  // Desde las tarjetas "Para quién es" del home: modalidad ya elegida.
  const para = searchParams.get("para");
  const defaultPara = para === "mi" || para === "ser-querido" ? para : undefined;
  return <Acceso defaultMode={defaultMode} defaultPara={defaultPara} />;
}
