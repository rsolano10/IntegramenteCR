// Pendientes del Panel que la clínica dejó para otro día. Se esconden hasta
// esa fecha y vuelven solos. Puro, con pruebas.
import type { Paso } from "./siguientePaso";

export interface Pospuesto {
  clave: string;
  hasta: string; // AAAA-MM-DD: ese día ya se ve de nuevo.
  motivo: string | null;
}

export const claveFamilia = (patientId: string, tipo: string) => `familia:${patientId}:${tipo}`;

// Lo que no puede esperar: pedidos de ayuda, plazos legales, quien cuida con
// mucha carga, conversaciones marcadas y familias sin actividades hoy.
const URGENTES = new Set(["ayuda", "datos", "cuidador", "asistente", "sin_semana"]);
export const sePuedePosponer = (grupo: string) => !URGENTES.has(grupo);

export function vigentes(lista: Pospuesto[] | undefined, hoy: string): Set<string> {
  return new Set((lista ?? []).filter((p) => p.hasta > hoy).map((p) => p.clave));
}

export const sinPospuestos = (pasos: Paso[], patientId: string, ocultos: Set<string>) =>
  pasos.filter((p) => !sePuedePosponer(p.tipo) || !ocultos.has(claveFamilia(patientId, p.tipo)));
