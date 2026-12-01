import type { PlanTask } from "./mockData";

// Agrupa las actividades de un día: las que se repiten (mismo recurso o
// mismo título) quedan juntas, en el lugar de la primera.
export function agruparRepetidas(tasks: PlanTask[]): PlanTask[][] {
  const grupos: PlanTask[][] = [];
  const porClave = new Map<string, PlanTask[]>();
  for (const t of tasks) {
    const clave = t.titulo.trim().toLowerCase();
    const g = porClave.get(clave);
    if (g) g.push(t);
    else {
      const nuevo = [t];
      porClave.set(clave, nuevo);
      grupos.push(nuevo);
    }
  }
  return grupos;
}
