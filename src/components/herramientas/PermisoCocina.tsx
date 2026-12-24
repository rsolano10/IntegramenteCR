import { useState, type ReactNode } from "react";
import { CONSENTIMIENTOS, usePermiso, useRegistrarConsentimientos, type RolCuenta } from "../../lib/consentimientos";
import { useSession } from "../../lib/useSession";
import { Button } from "../ui/Button";

// La IA de la cocina (ideas con lo que hay y la foto del plato) pide su
// propio permiso, con el texto completo a un toque.
export function PermisoCocina({ children }: { children: ReactNode }) {
  const { permitido, cargando } = usePermiso("ia_cocina");
  const session = useSession();
  const rol = (session.status === "authed" ? session.profile.role : "familiar") as RolCuenta;
  const registrar = useRegistrarConsentimientos();
  const [ver, setVer] = useState(false);
  const def = CONSENTIMIENTOS.find((c) => c.tipo === "ia_cocina")!;
  if (cargando) return null;
  if (permitido) return <>{children}</>;
  return (
    <div className="grid justify-items-start gap-3 rounded-3xl border border-verde-serenidad/40 bg-fila-fria p-5">
      <h2 className="m-0 font-serif text-[22px] font-normal leading-tight text-tinta">Antes de empezar, tu permiso</h2>
      <p className="m-0 text-[17px] leading-relaxed text-tinta">{def.resumen}</p>
      <button type="button" onClick={() => setVer(!ver)} aria-expanded={ver} className="min-h-11 border-0 bg-transparent p-0 text-left font-sans text-base font-semibold text-verde-profundo underline decoration-dotted underline-offset-4 cursor-pointer">
        Qué datos usa y dónde se procesan
      </button>
      {ver && <p className="m-0 text-base leading-relaxed text-tinta-suave">{def.texto(rol)}</p>}
      <Button dense onClick={() => registrar.mutate({ rol, decisiones: { ia_cocina: true } })} disabled={registrar.isPending}>
        {registrar.isPending ? "Guardando…" : "Sí, activarla"}
      </Button>
      {registrar.isError && <p role="alert" className="m-0 text-base text-alerta-texto">No se pudo guardar. Probá de nuevo.</p>}
    </div>
  );
}
