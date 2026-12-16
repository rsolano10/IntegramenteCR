import type { Escena, Guion, Momento, Parte } from "./tipos";

// Toda actividad tiene tres partes, siempre las mismas y en el mismo
// orden, para que la familia sepa dónde está y qué viene:
//   antes    preparar: cuándo parar, qué tener a mano, dónde va el teléfono
//   durante  hacer: el ejercicio, la conversación, el juego
//   después  cerrar: cómo les fue, con un toque
// Las partes se calculan a partir de las escenas: «antes» es la tanda
// inicial de pantallas de preparación, «después» la tanda final de cierre
// y «durante» todo lo del medio.

export const PARTES: Parte[] = ["antes", "durante", "despues"];

// El nombre dice qué se hace en cada parte: alistarse (solo la familia),
// hacer la actividad, y ver cómo les fue.
export const NOMBRE_PARTE: Record<Parte, string> = { antes: "Alistarse", durante: "Manos a la obra", despues: "Cómo nos fue" };

const DE_ANTES = new Set<Escena["tipo"]>(["seguridad", "preparar", "antes", "cuidados", "video", "pasos", "grupo"]);
const DE_DESPUES = new Set<Escena["tipo"]>(["repaso", "recuerdo", "sentir", "cierre"]);

const esDeAntes = (e: Escena): boolean => (e.tipo === "grupo" ? e.partes.every(esDeAntes) : DE_ANTES.has(e.tipo));

const parteDeclarada = (e: Escena): Parte | undefined => e.parte ?? (e.tipo === "grupo" ? e.partes.find((x) => x.parte)?.parte : undefined);

// La parte de cada escena, en el mismo orden que `escenas`. Si el guion
// las declara (`parte`), mandan esas; si no, se calculan por posición.
export function partesDe(escenas: Escena[]): Parte[] {
  if (escenas.some((e) => parteDeclarada(e))) {
    let ultima: Parte = "antes";
    return escenas.map((e) => (ultima = parteDeclarada(e) ?? (e.tipo === "cierre" ? "despues" : ultima)));
  }
  const out: Parte[] = escenas.map(() => "durante");
  let i = 0;
  while (i < escenas.length && esDeAntes(escenas[i])) out[i++] = "antes";
  let j = escenas.length - 1;
  while (j >= i && DE_DESPUES.has(escenas[j].tipo)) out[j--] = "despues";
  // Si no quedó nada en el medio (el video es la actividad entera, por
  // ejemplo), la última pantalla de preparación es el «durante».
  if (!out.includes("durante")) {
    const k = out.lastIndexOf("antes");
    if (k >= 0) out[k] = "durante";
    else out[Math.max(0, j)] = "durante";
  }
  return out;
}

// Entre «antes» y «durante», el umbral: la pantalla de llamar a la persona
// y empezar. Solo si hubo algo antes (si no, se empieza directo).
export function conUmbral(escenas: Escena[]): Escena[] {
  const partes = partesDe(escenas);
  const k = partes.indexOf("durante");
  if (k <= 0) return escenas;
  return [...escenas.slice(0, k), { tipo: "umbral", titulo: "Ahora sí, a la actividad" }, ...escenas.slice(k)];
}

// La parte de una escena ya con el umbral puesto (el umbral abre «durante»).
export function parteEn(escenas: Escena[], idx: number): Parte {
  if (idx < 0) return "antes";
  const sin = escenas.filter((e) => e.tipo !== "umbral");
  const partes = partesDe(sin);
  const k = escenas.findIndex((e) => e.tipo === "umbral");
  if (k >= 0 && idx === k) return "durante";
  return partes[k >= 0 && idx > k ? idx - 1 : idx] ?? "despues";
}

// El avance dentro de la parte actual (0 a 1) y cuántas pantallas tiene.
export function avanceDeParte(escenas: Escena[], idx: number): { parte: Parte; n: number; de: number } {
  const partes = escenas.map((_, i) => parteEn(escenas, i));
  const parte = parteEn(escenas, idx);
  const de = partes.filter((p) => p === parte).length;
  const n = idx < 0 ? 0 : partes.slice(0, idx + 1).filter((p) => p === parte).length;
  return { parte, n, de: Math.max(1, de) };
}

const HACER: Partial<Record<Escena["tipo"], string>> = {
  manosLibres: "Hacen el ejercicio; la app cuenta en voz alta.",
  repeticiones: "Hacen el ejercicio y tocás la pantalla en cada vuelta.",
  tiempo: "Hacen el ejercicio; la pantalla marca el tiempo.",
  musica: "La app pone la música y dice qué hacer.",
  ritmo: "Ritmos para escuchar e imitar.",
  cartas: "Conversan con cartas que la persona da vuelta.",
  juego: "Un juego en pantalla, a su ritmo.",
  colores: "Una secuencia de colores para tocar.",
  orientacion: "Girar y orientarse con marcas de colores.",
  objetos: "Recordar qué cambió en la mesa.",
  reaccion: "Reaccionar a lo que marca la pantalla.",
  reto: "Moverse y pensar a la vez.",
  mision: "Marcan cada vez que lo hagan esta semana.",
  lista: "Arman juntos una lista en pantalla.",
  ordenar: "Ordenan juntos los pasos en pantalla.",
  elegir: "Eligen y conversan, con la app sugiriendo qué preguntar.",
  decir: "Conversan, con la app sugiriendo qué preguntar.",
  leer: "Leer un texto corto en voz alta y conversar.",
  consigna: "Los pasos, de a uno, con la app guiando.",
  material: "Con el material de apoyo en pantalla.",
  descanso: "Un descanso guiado.",
};
// El orden en que se describe «durante»: lo más interactivo primero.
const PRIORIDAD = Object.keys(HACER) as Escena["tipo"][];

const momentoDe = (es: Escena[], porDefecto: Momento): Momento => es.find((e) => e.momento)?.momento ?? porDefecto;

export interface EntradaMapa {
  parte: Parte;
  momento: Momento;
  texto: string;
}

// El mapa de una actividad: las tres partes, con lo que escribió el guion
// o, si no, un resumen a partir de las escenas. Es el mismo en el tablero,
// en la portada y en el umbral.
export function mapaDe(g: Guion, escenas: Escena[] = g.escenas): EntradaMapa[] {
  const partes = partesDe(escenas);
  const de = (p: Parte) => escenas.filter((_, i) => partes[i] === p);
  const antes = de("antes");
  const durante = de("durante");
  const despues = de("despues");
  const tiene = (es: Escena[], t: Escena["tipo"]) => es.some((e) => e.tipo === t || (e.tipo === "grupo" && e.partes.some((x) => x.tipo === t)));

  const textoAntes = () => {
    const xs: string[] = [];
    if (tiene(antes, "seguridad")) xs.push("cuándo parar");
    if (tiene(antes, "preparar") || tiene(antes, "antes")) xs.push("qué tener a mano");
    if (tiene(antes, "cuidados")) xs.push("los cuidados");
    if (tiene(antes, "video") || tiene(antes, "pasos")) xs.push("cómo se hace");
    if (!xs.length) return "Leés de qué se trata y te sentás al lado.";
    const t = xs.join(", ").replace(/, ([^,]*)$/, " y $1");
    return `Repasás ${t}.`;
  };
  // Lo que más se hace en «durante»; a igual cantidad, lo más interactivo.
  const textoDurante = () => {
    const cuenta = (t: Escena["tipo"]) => durante.filter((e) => e.tipo === t || (e.tipo === "grupo" && e.partes.some((x) => x.tipo === t))).length;
    let mejor: Escena["tipo"] | null = null;
    for (const t of PRIORIDAD) if (cuenta(t) > (mejor ? cuenta(mejor) : 0)) mejor = t;
    if (!mejor && tiene(durante, "video")) return "Miran el video y lo hacen juntos.";
    return (mejor && HACER[mejor]) ?? "La actividad, paso a paso.";
  };
  const textoDespues = () => (tiene(despues, "recuerdo") ? "Marcan cómo salió y guardan algo que contó." : "Marcan cómo salió, con un toque.");

  return [
    { parte: "antes", momento: momentoDe(antes, "vos"), texto: textoAntes(), ...g.mapa?.antes },
    { parte: "durante", momento: momentoDe(durante, "pantalla"), texto: textoDurante(), ...g.mapa?.durante },
    { parte: "despues", momento: momentoDe(despues, "pantalla"), texto: textoDespues(), ...g.mapa?.despues },
  ];
}

// Sin registro (no es el día de la actividad, o se hace para practicar),
// el cierre no pide marcar cómo salió: el mapa no lo promete.
export function sinRegistro(m: EntradaMapa[]): EntradaMapa[] {
  return m.map((x) => {
    if (x.parte !== "despues" || !/cómo salió/.test(x.texto)) return x;
    const texto = x.texto
      .replace(/^(Marcan|Marcás) cómo salió y /, "$1 ")
      .replace(/ y marcan cómo salió/, "")
      .replace(/ y cómo salió/, "");
    const limpio = /cómo salió/.test(texto) ? "Esta vez queda como práctica: no hace falta marcar nada." : texto.charAt(0).toUpperCase() + texto.slice(1);
    return { ...x, texto: limpio };
  });
}
