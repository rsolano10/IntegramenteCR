import { useState } from "react";
import { LoginSignupCard, type ParaQuien } from "./LoginSignupCard";
import { ConfianzaAcceso, PantallaAcceso } from "./PantallaAcceso";

// Ingreso y registro en la misma pantalla de marca (web y app): el titular
// acompaña lo que la persona está haciendo.
export function Acceso({ defaultMode = "login", defaultPara }: { defaultMode?: "login" | "register"; defaultPara?: ParaQuien }) {
  const [modo, setModo] = useState(defaultMode);
  return (
    <PantallaAcceso
      titulo={modo === "register" ? "Empecemos juntos" : "Qué bueno verte de nuevo"}
      bajada={
        modo === "register"
          ? "Un plan semanal armado por profesionales, para acompañar en casa sin improvisar."
          : "La familia, la persona y el equipo profesional, en un mismo lugar."
      }
      pie={<ConfianzaAcceso />}
    >
      <LoginSignupCard defaultMode={defaultMode} defaultPara={defaultPara} onModo={setModo} />
    </PantallaAcceso>
  );
}
