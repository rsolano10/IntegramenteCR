import { useState } from "react";
import { useMiReferidor } from "../../lib/referidos";
import { useMisConsentimientos, useRegistrarConsentimientos, type RolCuenta } from "../../lib/consentimientos";
import { useSession } from "../../lib/useSession";

// Si la refirió un profesional y todavía no decidió: ¿le compartimos el
// avance? Compacta y debajo de las actividades de hoy (lo del día va
// primero); el detalle, a un toque. Se puede cambiar después en «Mis datos
// y permisos».
export function AvisoReferidor() {
  const session = useSession();
  const rol = session.status === "authed" ? session.profile.role : null;
  const { data: referidor } = useMiReferidor();
  const { data: consentimientos, isPending } = useMisConsentimientos();
  const registrar = useRegistrarConsentimientos();
  const [detalle, setDetalle] = useState(false);
  if (rol !== "familiar" && rol !== "paciente") return null;
  if (!referidor || isPending || consentimientos?.some((c) => c.tipo === "compartir_referidor")) return null;
  const decidir = (v: boolean) => registrar.mutate({ rol: rol as RolCuenta, decisiones: { compartir_referidor: v } });
  return (
    <section className="rounded-[24px] border border-borde bg-white px-5 py-4">
      <p className="m-0 text-[15.5px] font-semibold text-tinta leading-snug">
        ¿Le compartimos el avance a {referidor.nombre}{referidor.especialidad ? ` (${referidor.especialidad})` : ""}?
      </p>
      <p className="m-0 mt-1 text-[14px] leading-relaxed text-tinta-suave">
        Les recomendó el programa.{" "}
        <button
          type="button"
          onClick={() => setDetalle((d) => !d)}
          aria-expanded={detalle}
          className="p-0 border-0 bg-transparent font-semibold text-verde-profundo underline decoration-dotted cursor-pointer text-[14px]"
        >
          {detalle ? "Menos" : "Qué ve"}
        </button>
      </p>
      {detalle && (
        <p className="m-0 mt-2 text-[14px] leading-relaxed text-tinta-suave">
          Ve lo que se hizo cada semana y lo que nos cuentan; no ve los mensajes ni el cuestionario. Lo podés cambiar cuando quieras en «Mis datos y permisos».
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={registrar.isPending}
          onClick={() => decidir(true)}
          className="min-h-11 px-5 rounded-full border-0 bg-verde-profundo text-white text-[15px] font-semibold cursor-pointer hover:bg-tinta"
        >
          Sí, compartir
        </button>
        <button
          type="button"
          disabled={registrar.isPending}
          onClick={() => decidir(false)}
          className="min-h-11 px-5 rounded-full border-[1.5px] border-borde bg-white text-[15px] font-semibold text-tinta cursor-pointer"
        >
          Ahora no
        </button>
      </div>
    </section>
  );
}
