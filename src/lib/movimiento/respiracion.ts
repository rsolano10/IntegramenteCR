import { anchoHombros, hombro, muneca, punto, SIDES, type PoseFrame } from "./pose/tipos";

// «Respirá con Clara»: vuelta a la calma al final de cada juego de movimiento.
// Subir los brazos al tomar aire y bajarlos al soltarlo, siguiendo una guaria
// morada que se abre y se cierra. No exige altura ni cuenta nada: con cámara
// solo se fija si los brazos acompañan, para que la flor brille.

export interface ConfigRespiracion {
  ciclos: number;
  // Un ciclo completo: la mitad para tomar aire y la mitad para soltarlo.
  segundosCiclo: number;
}
export const RESPIRACION: ConfigRespiracion = { ciclos: 3, segundosCiclo: 9 };

export interface MomentoRespiracion {
  // 0..ciclos-1
  ciclo: number;
  parte: "sube" | "baja";
  // Cuánto está abierta la flor guía, 0..1 (suave, sin saltos).
  apertura: number;
  terminado: boolean;
}

// Qué toca en el segundo `t` desde que empezó.
export function momento(t: number, c: ConfigRespiracion = RESPIRACION): MomentoRespiracion {
  const total = c.ciclos * c.segundosCiclo;
  if (t >= total) return { ciclo: c.ciclos - 1, parte: "baja", apertura: 0, terminado: true };
  const tt = Math.max(0, t);
  const ciclo = Math.floor(tt / c.segundosCiclo);
  const enCiclo = (tt % c.segundosCiclo) / c.segundosCiclo;
  // Coseno: 0 al empezar, 1 a la mitad, 0 al terminar el ciclo.
  const apertura = (1 - Math.cos(enCiclo * 2 * Math.PI)) / 2;
  return { ciclo, parte: enCiclo < 0.5 ? "sube" : "baja", apertura, terminado: false };
}

// Qué tan arriba están las manos: 0 con las manos en los muslos (o más abajo),
// 1 con las muñecas un hombro por encima de los hombros. null si no se ven.
export function alturaBrazos(p: PoseFrame | null): number | null {
  if (!p) return null;
  const w = anchoHombros(p);
  if (!w) return null;
  const alturas: number[] = [];
  for (const s of SIDES) {
    const h = punto(p, hombro(s));
    const m = punto(p, muneca(s));
    if (!h || !m) continue;
    // En anchos de hombro: +1 arriba del hombro, -1,2 en los muslos.
    const sobre = (h.y - m.y) / w;
    alturas.push(Math.min(1, Math.max(0, (sobre + 1.2) / 2.2)));
  }
  if (!alturas.length) return null;
  return alturas.reduce((a, b) => a + b, 0) / alturas.length;
}

// ¿Los brazos acompañan a la flor? Con holgura: basta con ir en la misma dirección.
export const acompana = (brazos: number | null, apertura: number): boolean => brazos !== null && Math.abs(brazos - apertura) < 0.4;
