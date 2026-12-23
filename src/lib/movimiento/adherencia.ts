import { semanaTerminada } from "../planWeek";

// Cuánto se juegan en casa los juegos de movimiento asignados, para la ficha
// (pestaña Movimiento). Sale del registro que hace la familia (Sí, En parte,
// Hoy no), nunca de la cámara: en casa no se guarda desempeño.

export interface TareaMovimiento {
  estado: "realizado" | "parcial" | "no" | "pendiente" | "futuro";
  registradoEn: string | null;
  publishAt: string | null;
}

export interface Adherencia {
  // Asignadas en las últimas 4 semanas.
  asignadas: number;
  hechas: number;
  enParte: number;
  hoyNo: number;
  // De semanas ya terminadas, sin registrar.
  sinRegistro: number;
  // La última vez que la hicieron (aunque sea en parte).
  ultimaVez: string | null;
  // Días sin jugar, si tiene juegos asignados recientes y hace 7 días o más
  // que no registra uno hecho (o nunca). null si no hay que avisar.
  alertaDias: number | null;
}

const DIA = 86_400_000;
export const VENTANA_DIAS = 28;
export const DIAS_ALERTA = 7;

export function adherencia(tareas: TareaMovimiento[], ahora: Date = new Date()): Adherencia {
  const desde = ahora.getTime() - VENTANA_DIAS * DIA;
  const recientes = tareas.filter((t) => t.publishAt && new Date(t.publishAt).getTime() >= desde && new Date(t.publishAt).getTime() <= ahora.getTime());
  const cuenta = (e: TareaMovimiento["estado"]) => recientes.filter((t) => t.estado === e).length;
  const hechasFechas = tareas
    .filter((t) => (t.estado === "realizado" || t.estado === "parcial") && t.registradoEn)
    .map((t) => new Date(t.registradoEn as string).getTime())
    .sort((a, b) => b - a);
  const ultima = hechasFechas[0] ?? null;
  // Solo se avisa si se le asignó algo en las últimas 2 semanas y ya tuvo una semana para hacerlo.
  const asignadaReciente = tareas.some((t) => t.publishAt && ahora.getTime() - new Date(t.publishAt).getTime() >= DIAS_ALERTA * DIA && ahora.getTime() - new Date(t.publishAt).getTime() <= 2 * DIAS_ALERTA * DIA);
  const dias = ultima === null ? null : Math.floor((ahora.getTime() - ultima) / DIA);
  const alertaDias = asignadaReciente && (dias === null || dias >= DIAS_ALERTA) ? (dias ?? DIAS_ALERTA) : null;
  return {
    asignadas: recientes.length,
    hechas: cuenta("realizado"),
    enParte: cuenta("parcial"),
    hoyNo: cuenta("no"),
    sinRegistro: recientes.filter((t) => t.estado === "pendiente" && semanaTerminada(t.publishAt, ahora)).length,
    ultimaVez: ultima === null ? null : new Date(ultima).toISOString(),
    alertaDias,
  };
}
