// Cuál es la semana que la familia ve en cada fecha. Una sola regla para la
// app, WhatsApp, los avisos y el calendario: si cada uno elige por su cuenta,
// un aviso enlaza una actividad que la app no muestra («No encontramos esa
// actividad», 2027-01-02).
//   1. La semana que empezó más tarde (el domingo en que se juntan dos, la nueva).
//   2. El mismo día, la de la clínica antes que la de bienvenida.
//   3. La de bienvenida nunca tapa una semana de la clínica que sigue en curso.
const DIA = 86_400_000;
const CR_MS = 6 * 3_600_000; // Costa Rica, sin horario de verano

export interface PlanElegible {
  publish_at: string;
  origen?: string | null;
}

export const fechaCR = (d: Date) => new Date(d.getTime() - CR_MS).toISOString().slice(0, 10);
const inicioDe = (p: PlanElegible) => fechaCR(new Date(p.publish_at));
// Último día: el sábado si empezó un domingo; si no, el domingo que sigue.
function finDe(p: PlanElegible): string {
  const d = new Date(`${inicioDe(p)}T00:00:00Z`);
  const dow = d.getUTCDay();
  return new Date(d.getTime() + (dow === 0 ? 6 : 7 - dow) * DIA).toISOString().slice(0, 10);
}
const esBienvenida = (p: PlanElegible) => p.origen === "bienvenida";

// `fecha`: AAAA-MM-DD, de Costa Rica. Devuelve null si nada empezó todavía.
export function planDeFecha<T extends PlanElegible>(planes: T[], fecha: string, ahora: Date = new Date()): T | null {
  const hoy = fechaCR(ahora);
  const orden = planes
    .filter((p) => inicioDe(p) <= fecha && (fecha > hoy || new Date(p.publish_at) <= ahora))
    .sort(
      (a, b) =>
        inicioDe(b).localeCompare(inicioDe(a)) ||
        Number(esBienvenida(a)) - Number(esBienvenida(b)) ||
        new Date(b.publish_at).getTime() - new Date(a.publish_at).getTime(),
    );
  const primero = orden[0] ?? null;
  if (primero && esBienvenida(primero)) return orden.find((p) => !esBienvenida(p) && finDe(p) >= fecha) ?? primero;
  return primero;
}

export const planVigente = <T extends PlanElegible>(planes: T[], ahora: Date = new Date()): T | null => planDeFecha(planes, fechaCR(ahora), ahora);
