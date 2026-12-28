import type { ConsentimientoGuardado, TipoConsentimiento } from "./consentimientos";
import { VERSION_LEGAL } from "./versionLegal";

// Lo recién guardado, encima de lo que ya se sabía. Aparte de
// consentimientos.ts para poder probarlo sin la conexión al servidor.
export function conDecisiones(
  guardados: ConsentimientoGuardado[],
  decisiones: Partial<Record<TipoConsentimiento, boolean>>,
  fecha = new Date().toISOString(),
): ConsentimientoGuardado[] {
  const nuevos = (Object.keys(decisiones) as TipoConsentimiento[]).map((tipo) => ({ tipo, otorgado: !!decisiones[tipo], version: VERSION_LEGAL, created_at: fecha }));
  return [...guardados.filter((g) => !(g.tipo in decisiones)), ...nuevos];
}
