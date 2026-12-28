// La racha de Nutrición: días seguidos con algo anotado (una comida o el
// agua), y la mascota que crece con ella. Puro (racha.test.ts).
// Sin reproches: hoy no cuenta en contra hasta que termina, y un día suelto
// sin anotar queda guardado (uno cada siete), así un mal día no borra todo.
import { sumarDias } from "./menuNutricion";

export type EstadoDiaRacha = "si" | "guardado" | "no" | "pendiente";
export interface Racha {
  // Días anotados de la racha (los guardados no suman).
  dias: number;
  // Ya se anotó algo hoy.
  hoy: boolean;
  mejor: number;
  semana: { fecha: string; estado: EstadoDiaRacha }[];
}

function contar(con: Set<string>, desde: string): { dias: number; guardados: string[] } {
  let dias = 0;
  let d = desde;
  const guardados: string[] = [];
  for (;;) {
    if (con.has(d)) dias++;
    else {
      const ultimo = guardados[guardados.length - 1];
      if (!con.has(sumarDias(d, -1)) || (ultimo && d > sumarDias(ultimo, -7))) break;
      guardados.push(d);
    }
    d = sumarDias(d, -1);
  }
  return { dias, guardados };
}

export function calcularRacha(fechas: Iterable<string>, hoy: string): Racha {
  const con = new Set([...fechas].filter((f) => f <= hoy));
  const conHoy = con.has(hoy);
  const { dias, guardados } = contar(con, conHoy ? hoy : sumarDias(hoy, -1));
  // Una racha termina donde al día siguiente no hay nada anotado.
  const mejor = [...con].filter((f) => !con.has(sumarDias(f, 1))).reduce((m, f) => Math.max(m, contar(con, f).dias), dias);
  return {
    dias,
    hoy: conHoy,
    mejor,
    semana: Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map((fecha) => ({
      fecha,
      estado: con.has(fecha) ? "si" : fecha === hoy ? "pendiente" : guardados.includes(fecha) ? "guardado" : "no",
    })),
  };
}

// ─── Brote, la mascota ───
export interface EtapaBrote {
  desde: number;
  nombre: string;
  // «En 2 días Brote …»
  llega: string;
}
export const ETAPAS_BROTE: EtapaBrote[] = [
  { desde: 0, nombre: "Una semilla", llega: "vuelve a ser semilla" },
  { desde: 1, nombre: "Recién brotó", llega: "brota" },
  { desde: 3, nombre: "Creciendo", llega: "crece y se pone verde" },
  { desde: 7, nombre: "Fuerte", llega: "se pone fuerte" },
  { desde: 14, nombre: "Muy fuerte", llega: "se pone todavía más fuerte" },
  { desde: 30, nombre: "Campeón", llega: "gana su capa de campeón" },
  { desde: 60, nombre: "Leyenda", llega: "gana su corona" },
];
export function etapaBrote(dias: number): { nivel: number; etapa: EtapaBrote; sigue: EtapaBrote | null; faltan: number; avance: number } {
  const nivel = ETAPAS_BROTE.reduce((n, e, i) => (dias >= e.desde ? i : n), 0);
  const etapa = ETAPAS_BROTE[nivel];
  const sigue = ETAPAS_BROTE[nivel + 1] ?? null;
  return { nivel, etapa, sigue, faltan: sigue ? sigue.desde - dias : 0, avance: sigue ? (dias - etapa.desde) / (sigue.desde - etapa.desde) : 1 };
}

// Lo que dice Brote, según cómo va hoy.
export function fraseBrote(r: Racha): string {
  const { sigue, faltan } = etapaBrote(r.dias);
  if (r.dias === 0) return r.mejor > 0 ? "Brote descansa. Con una comida o un vaso de agua vuelve a crecer." : "Anotá una comida o un vaso de agua y Brote empieza a crecer.";
  if (!r.hoy) return "Brote está dormido. Anotá algo de hoy y se despierta.";
  if (!sigue) return "Brote llegó a lo más alto. ¡Qué constancia!";
  return `En ${faltan} ${faltan === 1 ? "día" : "días"} Brote ${sigue.llega}.`;
}
