// Dónde le falta material a la biblioteca: por área y etapa, cuántos
// recursos aprobados hay; y cuáles no se usan o salen difíciles. Puro.
import type { MediaResource, NivelCognitivo, ResourceModulo } from "./mediaResources";

export interface UsoRecurso {
  resource_id: string;
  veces: number;
  personas: number;
  hechas: number;
  dificiles: number;
}

export const MINIMO = 5;

type R = Pick<MediaResource, "id" | "modulo" | "niveles_cognitivos" | "estado_clinico" | "activo">;

export function cobertura(recursos: R[], modulos: ResourceModulo[], niveles: NivelCognitivo[]) {
  const ok = recursos.filter((r) => r.activo && r.estado_clinico === "aprobado");
  return modulos.map((modulo) => ({
    modulo,
    celdas: niveles.map((nivel) => ({
      nivel,
      // Sin niveles anotados sirve para todas las etapas.
      n: ok.filter((r) => r.modulo === modulo && (!r.niveles_cognitivos?.length || r.niveles_cognitivos.includes(nivel))).length,
    })),
  }));
}

// Para mirar: usados al menos 5 veces y difíciles en 3 de cada 10 o más, o sin hacer en la mitad.
export function conProblemas<T extends R>(recursos: T[], uso: UsoRecurso[]) {
  const porId = new Map(recursos.map((r) => [r.id, r]));
  return uso
    .filter((u) => porId.has(u.resource_id) && u.veces >= 5 && (u.dificiles / u.veces >= 0.3 || u.hechas / u.veces < 0.5))
    .map((u) => ({ recurso: porId.get(u.resource_id)!, uso: u }))
    .sort((a, b) => b.uso.dificiles / b.uso.veces - a.uso.dificiles / a.uso.veces || a.uso.hechas / a.uso.veces - b.uso.hechas / b.uso.veces);
}

export const sinUsar = <T extends R>(recursos: T[], uso: UsoRecurso[]) => {
  const usados = new Set(uso.map((u) => u.resource_id));
  return recursos.filter((r) => r.activo && r.estado_clinico === "aprobado" && !usados.has(r.id));
};
