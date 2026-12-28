// «Lo que sigue» en la ficha del paciente: el único próximo paso de la
// clínica, según las semanas publicadas. Puro (sin Supabase).
//
// Quedarse hoy sin actividades va antes que revisar la semana pasada (misma
// regla que el Panel y Usuarios, patientAttention.ts).

export interface EstadoSemanas {
  /** La última semana que terminó: su rango y si ya se revisó. */
  ultima: { rango: string; revisada: boolean } | null;
  /** Hasta cuándo va la semana en curso, ya escrito. */
  enCursoHasta: string | null;
  /** Hay una semana publicada que todavía no empieza. */
  proximaPublicada: boolean;
}

export interface LoQueSigue {
  paso: "armar" | "revisar" | "nada";
  urgente: boolean;
  titulo: string;
  detalle: string;
}

export function loQueSigue({ ultima, enCursoHasta, proximaPublicada }: EstadoSemanas): LoQueSigue {
  const porRevisar = ultima && !ultima.revisada ? ultima.rango : null;
  if (!enCursoHasta) {
    if (!proximaPublicada)
      return {
        paso: "armar",
        urgente: true,
        titulo: "Lo que sigue: armar una semana",
        detalle: `Hoy no tiene actividades.${porRevisar ? ` También falta revisar la semana del ${porRevisar}.` : ""}`,
      };
    if (!porRevisar) return { paso: "nada", urgente: false, titulo: "Todo al día", detalle: "La próxima semana ya está publicada." };
  }
  if (porRevisar)
    return {
      paso: "revisar",
      urgente: false,
      titulo: `Lo que sigue: revisar la semana del ${porRevisar}`,
      detalle: proximaPublicada ? "La próxima semana ya está publicada." : "Después, armar la próxima semana.",
    };
  if (!proximaPublicada) return { paso: "armar", urgente: false, titulo: "Lo que sigue: armar la próxima semana", detalle: `La semana en curso va hasta el ${enCursoHasta}.` };
  return { paso: "nada", urgente: false, titulo: "Todo al día", detalle: "La próxima semana ya está publicada." };
}
