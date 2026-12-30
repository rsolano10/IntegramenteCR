// Un solo buscador para la clínica: familias, recursos, plantillas y
// secciones. Puro, con pruebas.
export interface Hallazgo {
  tipo: "Familia" | "Recurso" | "Plantilla" | "Sección";
  id: string;
  titulo: string;
  detalle?: string;
  url: string;
}

export const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Primero lo que empieza igual, después lo que empieza alguna palabra y al
// final lo que lo contiene. Cada palabra escrita tiene que aparecer.
export function buscar(todo: Hallazgo[], texto: string, max = 12): Hallazgo[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (!palabras.join("").length || normalizar(texto).length < 2) return [];
  const puntaje = (h: Hallazgo) => {
    const t = normalizar(h.titulo);
    const junto = `${t} ${normalizar(h.detalle ?? "")}`;
    if (!palabras.every((p) => junto.includes(p))) return -1;
    return t.startsWith(palabras[0]) ? 3 : t.split(/[\s«(]+/).some((x) => x.startsWith(palabras[0])) ? 2 : 1;
  };
  return todo
    .map((h, i) => ({ h, i, n: puntaje(h) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, max)
    .map((x) => x.h);
}
