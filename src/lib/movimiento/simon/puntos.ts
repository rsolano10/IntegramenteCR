// Puntos, racha y récord de Simón dice. Port de SimonGame.complete() (Swift).
// Solo en el modo consultorio: en casa no existen (regla de En Casa).

// Multiplicador de racha: 1 + 0,1 por cada acierto seguido (la racha ya
// incluye el de esta ronda), hasta ×2.
export const multiplicador = (racha: number) => 1 + 0.1 * Math.min(Math.max(0, racha - 1), 10);

// Acierto: base 100 + hasta 50 por rapidez (desde que Clara termina), la
// mitad si se corrigió. Trampa evitada: 100. Todo por el multiplicador.
export function ganancia(r: { tipo: "acierto"; reaccion: number; ventana: number; corregido: boolean; racha: number } | { tipo: "trampa"; racha: number }): number {
  let g: number;
  if (r.tipo === "acierto") {
    g = 100 + 50 * Math.max(0, 1 - r.reaccion / r.ventana);
    if (r.corregido) g *= 0.5;
  } else {
    g = 100;
  }
  return Math.round(g * multiplicador(r.racha));
}

// Récord del paciente: el máximo de puntos de sus sesiones con puntos.
export function record(sesiones: { puntos: number | null }[]): number {
  return sesiones.reduce((m, s) => (typeof s.puntos === "number" && s.puntos > m ? s.puntos : m), 0);
}
