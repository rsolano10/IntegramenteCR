import type { Escena } from "./tipos";

// Las partes con el teléfono en la mesa se arman como una línea de tiempo:
// tramos con su duración y lo que dice la voz al empezar cada uno. La
// pantalla solo avanza por la línea (y se puede pausar o ir más despacio).

type ManosLibres = Extract<Escena, { tipo: "manosLibres" }>;
type Musica = Extract<Escena, { tipo: "musica" }>;

export interface Tramo {
  tipo: "inicio" | "fase" | "cambio" | "descanso" | "parte" | "juego" | "suena" | "alto" | "fin";
  segundos: number;
  // Lo que se dice en voz alta al empezar el tramo.
  voz?: string;
  texto: string;
  rep?: number;
  fase?: number;
  lado?: number;
  serie?: number;
  parte?: number;
  ronda?: number;
  // En la música: si suena durante el tramo.
  musica?: boolean;
}

const NUMEROS = ["cero", "Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez", "Once", "Doce", "Trece", "Catorce", "Quince"];
export const numeroEnPalabras = (n: number) => NUMEROS[n] ?? String(n);

export function lineaManosLibres(e: ManosLibres, lento = false): Tramo[] {
  const k = lento ? 1.5 : 1;
  const series = e.series ?? 1;
  const lados = e.lados ? 2 : 1;
  const out: Tramo[] = [{ tipo: "inicio", segundos: e.directo ? 8 : 5, voz: e.lados ? `Empezamos. Primero, ${e.lados.primero}.` : "Empezamos.", texto: "Ya empezamos…" }];
  for (let serie = 1; serie <= series; serie++) {
    for (let lado = 0; lado < lados; lado++) {
      for (let rep = 1; rep <= e.veces; rep++) {
        e.fases.forEach((f, fase) => {
          out.push({ tipo: "fase", segundos: f.segundos * k, voz: fase === 0 && e.veces > 1 ? `${numeroEnPalabras(rep)}. ${f.texto}.` : `${f.texto}.`, texto: f.texto, rep, fase, lado, serie });
        });
      }
      if (lado === 0 && e.lados) out.push({ tipo: "cambio", segundos: 6, voz: `Muy bien. Ahora, ${e.lados.segundo}.`, texto: `Ahora, ${e.lados.segundo}`, lado: 1, serie });
    }
    if (serie < series) out.push({ tipo: "descanso", segundos: e.descansoEntre ?? 45, voz: "Descansen un momento, respirando con calma. Después, otra vuelta.", texto: "Un descanso", serie });
  }
  out.push({ tipo: "fin", segundos: 3, voz: "¡Muy bien! Terminaron.", texto: "¡Muy bien!" });
  return out;
}

// La música: las partes de a una y, al final, el juego del alto (la música
// suena un rato y se corta; las pausas cambian para que no se adivinen).
export function lineaMusica(e: Musica, azar: () => number = Math.random): Tramo[] {
  const out: Tramo[] = e.partes.map((p, parte) => ({ tipo: "parte" as const, segundos: p.segundos, voz: `${p.titulo}. ${p.texto}`, texto: p.texto, parte, musica: true }));
  out.push({ tipo: "juego", segundos: 7, voz: "Ahora, el juego del alto: cuando la música para, paran. Cuando vuelve, siguen.", texto: "Cuando la música para, paran. Cuando vuelve, siguen.", parte: e.partes.length, musica: true });
  for (let ronda = 1; ronda <= e.altos; ronda++) {
    out.push({ tipo: "suena", segundos: Math.round(6 + azar() * 6), texto: "¡A moverse!", ronda, musica: true });
    out.push({ tipo: "alto", segundos: Math.round(3 + azar() * 2), texto: "¡Alto!", ronda, musica: false });
  }
  out.push({ tipo: "fin", segundos: 4, voz: "¡Muy bien! Terminamos.", texto: "¡Muy bien!", musica: false });
  return out;
}

// Todas las frases que va a decir la voz (para bajarlas antes de empezar).
export const vocesDe = (linea: Tramo[]) => [...new Set(linea.map((t) => t.voz).filter((v): v is string => !!v))];

// Cuánto falta de toda la línea, desde un tramo (para mostrar el tiempo).
export const segundosRestantes = (linea: Tramo[], i: number, dentro: number) => Math.max(0, linea.slice(i).reduce((s, t) => s + t.segundos, 0) - dentro);
