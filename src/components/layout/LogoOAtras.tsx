import { useEffect, type ReactNode } from "react";
import { etiquetaAtras, useVolverEncabezado } from "../../lib/volverEncabezado";
import { Atras } from "../ui/Atras";
import { LogoEnCasa } from "../ui/Logo";

// El lado izquierdo del encabezado de la familia y del participante: el
// logo en las pantallas principales (Hoy, Mi semana, Ayuda) y, en el
// celular, «‹ Atrás» en su lugar en todas las demás, como en una app de
// iPhone. La pantalla lo pide con BotonVolver (ver volverEncabezado). El
// encabezado blanco de las demás pantallas (Mis datos, el perfil, las
// alertas) pasa su propio logo.
export function LogoOAtras({ logo = <LogoEnCasa /> }: { logo?: ReactNode }) {
  const volverEnc = useVolverEncabezado((s) => s.volver);
  const montarEncabezado = useVolverEncabezado((s) => s.montarEncabezado);
  useEffect(() => montarEncabezado(), [montarEncabezado]);
  return (
    <>
      {volverEnc && (
        <button
          type="button"
          onClick={volverEnc.accion}
          aria-label={etiquetaAtras(volverEnc.texto)}
          className="lg:hidden min-w-0 inline-flex items-center gap-1 min-h-11 -ml-2 pl-1 pr-2 border-none bg-transparent font-sans text-[16px] font-semibold text-verde-profundo cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-verde-profundo"
        >
          <Atras />
        </button>
      )}
      <span className={`shrink-0 ${volverEnc ? "hidden lg:inline" : ""}`}>
        {logo}
      </span>
    </>
  );
}
