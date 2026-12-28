// Composición corporal: las métricas del informe de la máquina, los controles
// para cazar una lectura equivocada y cómo se cuenta un cambio. Puro
// (composicion.test.ts). Las claves son las de
// supabase/functions/_shared/composicion.ts.

export type Valores = Record<string, number>;
export type Rangos = Record<string, [number, number]>;
export type MetaPeso = "bajar" | "mantener" | "subir";

export interface Metrica {
  clave: string;
  label: string;
  unidad: string;
  dec: number;
  // Lo admisible para una persona adulta (fuera de esto, casi seguro es un error de lectura).
  min: number;
  max: number;
}
const m = (clave: string, label: string, unidad: string, dec: number, min: number, max: number): Metrica => ({ clave, label, unidad, dec, min, max });
const PARTES = [
  ["brazo_izq", "Brazo izquierdo"],
  ["brazo_der", "Brazo derecho"],
  ["torso", "Torso"],
  ["pierna_izq", "Pierna izquierda"],
  ["pierna_der", "Pierna derecha"],
] as const;

export const GRUPOS: { titulo: string; metricas: Metrica[] }[] = [
  {
    titulo: "Principales",
    metricas: [
      m("altura_cm", "Altura", "cm", 1, 120, 210),
      m("peso", "Peso", "kg", 2, 25, 250),
      m("esqueletica_kg", "Músculo esquelético", "kg", 2, 5, 70),
      m("muscular_kg", "Masa muscular", "kg", 2, 10, 110),
      m("grasa_kg", "Masa grasa", "kg", 2, 1, 150),
      m("grasa_pct", "Grasa corporal", "%", 1, 3, 70),
      m("agua_kg", "Agua corporal", "kg", 2, 10, 100),
      m("proteica_kg", "Masa proteica", "kg", 2, 2, 30),
      m("osea_kg", "Masa ósea", "kg", 2, 0.5, 8),
      m("sin_grasa_kg", "Peso sin grasa", "kg", 2, 15, 130),
      m("imc", "IMC", "", 1, 10, 70),
      m("smi", "Índice de músculo (SMI)", "kg/m²", 1, 2, 16),
    ],
  },
  {
    titulo: "Otros indicadores",
    metricas: [
      m("grasa_visceral", "Grasa visceral", "", 0, 1, 60),
      m("grasa_subcutanea_pct", "Grasa subcutánea", "%", 1, 1, 65),
      m("whr", "Cintura-cadera (WHR)", "", 2, 0.5, 1.6),
      m("tmb_kcal", "Tasa metabólica basal", "kcal", 0, 500, 4000),
      m("edad_metabolica", "Edad metabólica", "años", 0, 10, 120),
      m("puntuacion", "Puntuación corporal", "/100", 0, 0, 150),
      m("obesidad_pct", "Evaluación de obesidad", "%", 0, 40, 350),
      m("peso_optimo", "Peso óptimo", "kg", 2, 25, 150),
    ],
  },
  { titulo: "Músculo por zona", metricas: PARTES.map(([k, l]) => m(`musculo_${k}`, l, "kg", 2, 0.3, 60)) },
  { titulo: "Grasa por zona", metricas: PARTES.map(([k, l]) => m(`grasa_${k}`, l, "kg", 2, 0.05, 80)) },
  { titulo: "Impedancia a 20 kHz", metricas: PARTES.map(([k, l]) => m(`z20_${k}`, l, "Ω", 1, 5, 1200)) },
  { titulo: "Impedancia a 100 kHz", metricas: PARTES.map(([k, l]) => m(`z100_${k}`, l, "Ω", 1, 5, 1200)) },
];
export const METRICAS = GRUPOS.flatMap((g) => g.metricas);
export const metrica = (clave: string) => METRICAS.find((x) => x.clave === clave);

export const numero = (n: number, dec: number) => n.toFixed(dec).replace(".", ",");
export const conUnidad = (clave: string, n: number) => {
  const x = metrica(clave);
  if (!x) return String(n);
  return `${numero(n, Math.min(x.dec, 1))}${x.unidad ? ` ${x.unidad}` : ""}`;
};

// «70,40» o «70.40» → 70.4; vacío → null; otra cosa → NaN.
export function leerNumero(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

// ─── Controles de una lectura ───
export interface Aviso {
  claves: string[];
  texto: string;
}
const lejos = (a: number, b: number, tolerancia: number) => Math.abs(a - b) > tolerancia;

export function revisar(v: Valores, anterior?: Valores | null): Aviso[] {
  const out: Aviso[] = [];
  for (const [k, n] of Object.entries(v)) {
    const x = metrica(k);
    if (x && (!Number.isFinite(n) || n < x.min || n > x.max)) out.push({ claves: [k], texto: `${x.label}: ${Number.isFinite(n) ? numero(n, x.dec) : "ese valor"} parece un error.` });
  }
  if (out.length) return out;
  const { peso, grasa_kg, grasa_pct, sin_grasa_kg, imc, altura_cm, smi } = v;
  if (peso && grasa_kg && sin_grasa_kg && lejos(grasa_kg + sin_grasa_kg, peso, 0.3)) out.push({ claves: ["peso", "grasa_kg", "sin_grasa_kg"], texto: "La grasa y el peso sin grasa no suman el peso." });
  if (peso && grasa_kg && grasa_pct && lejos((grasa_kg / peso) * 100, grasa_pct, 0.6)) out.push({ claves: ["peso", "grasa_kg", "grasa_pct"], texto: "El porcentaje de grasa no coincide con los kilos de grasa." });
  if (peso && imc && altura_cm && lejos(peso / (altura_cm / 100) ** 2, imc, 0.4)) out.push({ claves: ["peso", "imc", "altura_cm"], texto: "El IMC no coincide con el peso y la altura." });
  const ext = ["brazo_izq", "brazo_der", "pierna_izq", "pierna_der"].map((p) => v[`musculo_${p}`]);
  if (smi && altura_cm && ext.every((x) => x) && lejos(ext.reduce((a, b) => a + b, 0) / (altura_cm / 100) ** 2, smi, 0.4)) out.push({ claves: ["smi"], texto: "El SMI no coincide con el músculo de brazos y piernas." });
  if (anterior?.peso && peso && Math.abs(peso - anterior.peso) / anterior.peso > 0.15) out.push({ claves: ["peso"], texto: `El peso cambió mucho desde la medición anterior (${numero(anterior.peso, 1)} kg). ¿Es de la misma persona?` });
  if (anterior?.altura_cm && altura_cm && lejos(anterior.altura_cm, altura_cm, 4)) out.push({ claves: ["altura_cm"], texto: `La altura no coincide con la anterior (${numero(anterior.altura_cm, 1)} cm). ¿Es de la misma persona?` });
  return out;
}

// ─── Cambios, dichos con honestidad ───
// Menos que esto entra en lo que varía la máquina de un día a otro.
export const MARGEN: Record<string, number> = { peso: 0.5, esqueletica_kg: 0.5, muscular_kg: 0.7, grasa_kg: 0.7, grasa_pct: 1, agua_kg: 0.7 };

export type Direccion = "subio" | "bajo" | "igual";
export type Lectura = "bien" | "atencion" | "neutro";
export interface Cambio {
  clave: string;
  antes: number;
  ahora: number;
  dif: number;
  direccion: Direccion;
  lectura: Lectura;
}

export function cambio(clave: string, antes: number, ahora: number, meta: MetaPeso | null = null): Cambio {
  const dif = Math.round((ahora - antes) * 100) / 100;
  const direccion: Direccion = Math.abs(dif) < (MARGEN[clave] ?? 0.5) ? "igual" : dif > 0 ? "subio" : "bajo";
  return { clave, antes, ahora, dif, direccion, lectura: leer(clave, direccion, meta) };
}

// El músculo siempre conviene cuidarlo. El peso y la grasa se leen según la
// meta que puso la nutricionista; sin meta no se opina.
function leer(clave: string, d: Direccion, meta: MetaPeso | null): Lectura {
  if (clave === "esqueletica_kg" || clave === "muscular_kg") return d === "bajo" ? "atencion" : "bien";
  if (clave === "peso") {
    if (!meta) return "neutro";
    if (meta === "mantener") return d === "igual" ? "bien" : "atencion";
    if (d === "igual") return "neutro";
    return (meta === "bajar") === (d === "bajo") ? "bien" : "atencion";
  }
  if (clave === "grasa_pct" || clave === "grasa_kg") {
    if (meta !== "bajar" || d === "igual") return "neutro";
    return d === "bajo" ? "bien" : "atencion";
  }
  return "neutro";
}

const NOMBRE_FAMILIA: Record<string, string> = { peso: "peso", esqueletica_kg: "músculo", muscular_kg: "músculo", grasa_pct: "grasa", agua_kg: "agua del cuerpo" };
export function fraseCambio(c: Cambio): string {
  const n = NOMBRE_FAMILIA[c.clave] ?? "este valor";
  if (c.direccion === "igual") return c.clave.endsWith("_kg") && n === "músculo" ? "El músculo se mantiene. Eso ya es un logro." : "Se mantiene igual.";
  const cuanto = c.clave === "grasa_pct" ? `${numero(Math.abs(c.dif), 1)} puntos` : `${numero(Math.abs(c.dif), 1)} kg`;
  const base = `${c.direccion === "subio" ? "Subió" : "Bajó"} ${cuanto}`;
  if (c.lectura === "bien") return `${base}. ${n === "músculo" ? "¡Muy bien!" : "Va hacia la meta."}`;
  if (c.lectura === "atencion") return `${base}. Vale la pena conversarlo con la nutricionista.`;
  return `${base}.`;
}

// ─── Bajo, Estándar o Alto, según el rango que imprime el informe ───
// `lugar` es dónde cae en una barra de tres partes iguales (0 a 100).
export type Nivel = "bajo" | "estandar" | "alto";
export function nivelEnRango(v: number | undefined, rango: [number, number] | undefined): { nivel: Nivel; lugar: number } | null {
  if (v == null || !rango || !(rango[1] > rango[0])) return null;
  const [min, max] = rango;
  const crudo = 100 / 3 + ((v - min) / (max - min)) * (100 / 3);
  return { nivel: v < min ? "bajo" : v > max ? "alto" : "estandar", lugar: Math.max(4, Math.min(96, crudo)) };
}
