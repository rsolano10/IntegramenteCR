import type { ReactNode } from "react";
import { ConfianzaAcceso, PantallaAcceso } from "./PantallaAcceso";

// Marco de las pantallas de cuenta (completar la cuenta, contraseña nueva,
// confirmar el correo): la misma pantalla de marca que el ingreso, para
// que toda la entrada se sienta como una sola.
export function AuthCard({
  children,
  titulo = "Tu cuenta, en buenas manos",
  bajada = "Saber qué hacer hoy, sin improvisar.",
}: {
  children: ReactNode;
  titulo?: ReactNode;
  bajada?: ReactNode;
}) {
  return (
    <PantallaAcceso titulo={titulo} bajada={bajada} pie={<ConfianzaAcceso />}>
      {children}
    </PantallaAcceso>
  );
}
