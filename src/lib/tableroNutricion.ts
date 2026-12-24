// El tablero de Mediciones: los últimos siete días en una frase y en cifras.
// Puro (tableroNutricion.test.ts). Solo cuenta lo anotado: un día sin datos
// es «sin datos», nunca un cero.
import { sumarDias, type DiaMenu } from "./menuNutricion";

export interface DiaTablero {
  fecha: string;
  vasos: number | null;
  porcion: number | null;
}
export interface SemanaTablero {
  dias: DiaTablero[];
  vasos: number | null;
  porcion: number | null;
  asignadas: number;
  marcadas: number;
}
const promedio = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function semanaTablero(hoy: string, d: { ingesta: { fecha: string; porcion: number }[]; agua: { fecha: string; vasos: number }[] }, diaMenu: ((iso: string) => DiaMenu) | null): SemanaTablero {
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)).map((fecha) => {
    const vasos = d.agua.find((a) => a.fecha === fecha)?.vasos;
    return { fecha, vasos: vasos ? vasos : null, porcion: promedio(d.ingesta.filter((x) => x.fecha === fecha).map((x) => x.porcion)) };
  });
  const menu = diaMenu ? dias.map((x) => diaMenu(x.fecha)) : [];
  return {
    dias,
    vasos: promedio(dias.flatMap((x) => (x.vasos == null ? [] : [x.vasos]))),
    porcion: promedio(dias.flatMap((x) => (x.porcion == null ? [] : [x.porcion]))),
    asignadas: menu.reduce((s, x) => s + x.asignadas.length, 0),
    marcadas: menu.reduce((s, x) => s + x.marcadas.length, 0),
  };
}

export function porcionEnPalabras(p: number): string {
  if (p >= 88) return "todo";
  if (p >= 63) return "casi todo";
  if (p >= 38) return "la mitad";
  if (p >= 13) return "un cuarto";
  return "casi nada";
}

// Lo principal de la semana, dicho sin adornos.
export function fraseSemana(s: SemanaTablero, vos: boolean): string | null {
  const comio = s.porcion == null ? null : `${vos ? "comiste" : "comió"} ${porcionEnPalabras(s.porcion)} de lo servido`;
  const n = s.vasos == null ? 0 : Math.round(s.vasos);
  const tomo = s.vasos == null ? null : `${vos ? "tomaste" : "tomó"} unos ${n} ${n === 1 ? "vaso" : "vasos"} de agua por día`.replace("unos 1 vaso", "un vaso");
  const f = [comio, tomo].filter(Boolean).join(" y ");
  return f ? `${f.charAt(0).toUpperCase()}${f.slice(1)}.` : null;
}
