// Nutrición (evaluación de la profesional de nutrición, 2026-12-23). Puro:
// lo prueba nutricion.test.ts. Las reglas que se repiten en SQL
// (pendientes_nutricion, receta_bloqueada_por_dieta, migración
// 20261225000000_nutricion.sql) tienen que coincidir con estas.

import type { Etapa } from "./instrumentos";
import type { NutricionFlags } from "./reglasRecursos";

type Answers = Record<string, unknown>;

// ─── Medidas y pérdida de peso ───
export interface Medida {
  id?: string;
  fecha: string; // YYYY-MM-DD
  peso_kg: number | null;
  pantorrilla_cm: number | null;
  nota?: string | null;
}

const dias = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00`) - Date.parse(`${b}T12:00:00`)) / 86_400_000);

export interface PerdidaPeso {
  // Porcentaje perdido (positivo = bajó). null si no hay con qué comparar.
  mes: number | null;
  seisMeses: number | null;
  alerta: "mes" | "seis_meses" | null;
}

// ≥5 % en un mes (contra la medida de hace 3 a 6 semanas) o ≥10 % en seis
// meses (contra la más vieja de hace 3 a 6,5 meses). Igual que en SQL.
export function perdidaPeso(medidas: Medida[]): PerdidaPeso {
  const conPeso = medidas.filter((m) => m.peso_kg != null && m.peso_kg > 0).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ult = conPeso[0];
  if (!ult) return { mes: null, seisMeses: null, alerta: null };
  const r1 = conPeso.find((m) => {
    const d = dias(ult.fecha, m.fecha);
    return d >= 21 && d <= 45;
  });
  const r6 = [...conPeso].reverse().find((m) => {
    const d = dias(ult.fecha, m.fecha);
    return d >= 90 && d <= 200;
  });
  const pct = (ref?: Medida) => (ref ? Math.round(((ref.peso_kg! - ult.peso_kg!) / ref.peso_kg!) * 1000) / 10 : null);
  const mes = pct(r1);
  const seisMeses = pct(r6);
  const alerta = mes != null && mes >= 5 ? "mes" : seisMeses != null && seisMeses >= 10 ? "seis_meses" : null;
  return { mes, seisMeses, alerta };
}

// La fecha de hoy según el teléfono (YYYY-MM-DD).
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ¿Toca anotar las medidas del mes? (sin medidas, o la última hace 30 días o más)
export function tocaMedir(medidas: Medida[], hoy: string): boolean {
  const ult = [...medidas].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return !ult || dias(hoy, ult.fecha) >= 30;
}

// ─── MNA-SF (Mini Nutritional Assessment, forma corta; Nestlé) ───
// A ingesta, B pérdida de peso, C movilidad, D estrés o enfermedad aguda,
// E problemas neuropsicológicos, F2 circunferencia de pantorrilla (se usa la
// pantorrilla porque la app no tiene la talla para el IMC).
export type ItemMna = "A" | "B" | "C" | "D" | "E" | "F";
export interface PrellenadoMna {
  respuestas: Partial<Record<ItemMna, string>>;
  // De dónde salió cada respuesta (para que la clínica la confirme).
  origen: Partial<Record<ItemMna, string>>;
  faltan: ItemMna[];
}

// Propone respuestas con lo que ya se sabe; la clínica confirma o corrige.
export function prellenarMna(a: Answers, medidas: Medida[], etapa: Etapa | null, hoy: string): PrellenadoMna {
  const r: PrellenadoMna["respuestas"] = {};
  const o: PrellenadoMna["origen"] = {};

  const apetito = a.cambio_apetito;
  if (apetito === "disminuido_importante") (r.A = "0"), (o.A = "Cuestionario: el apetito bajó de manera importante.");
  else if (apetito === "disminuido_poco") (r.A = "1"), (o.A = "Cuestionario: el apetito bajó un poco.");
  else if (apetito && apetito !== "no_se") (r.A = "2"), (o.A = "Cuestionario: sin baja del apetito.");

  // B: primero las medidas (últimos 3 meses), si no, el cuestionario.
  const conPeso = medidas.filter((m) => m.peso_kg != null).sort((x, y) => y.fecha.localeCompare(x.fecha));
  const ult = conPeso[0];
  const ref = ult ? [...conPeso].reverse().find((m) => dias(ult.fecha, m.fecha) >= 30 && dias(hoy, m.fecha) <= 100) : undefined;
  if (ult && ref) {
    const kg = ref.peso_kg! - ult.peso_kg!;
    r.B = kg > 3 ? "0" : kg >= 1 ? "2" : "3";
    o.B = `Medidas: ${ref.peso_kg} → ${ult.peso_kg} kg.`;
  } else {
    const p = a.perdida_peso_no_intencional;
    if (p === "si_evidente") (r.B = "0"), (o.B = "Cuestionario: perdió peso de manera evidente.");
    else if (p === "si_poco") (r.B = "2"), (o.B = "Cuestionario: perdió un poco de peso.");
    else if (p === "ropa_holgada" || p === "no_se") (r.B = "1"), (o.B = "Cuestionario: no conocen el peso.");
    else if (p === "no") (r.B = "3"), (o.B = "Cuestionario: no perdió peso.");
  }

  const dentro = a.movilidad_dentro_casa;
  if (dentro === "cama" || dentro === "silla_ruedas") (r.C = "0"), (o.C = "Cuestionario: en cama o en silla de ruedas.");
  else if (a.movilidad_fuera_casa === "no_sale") (r.C = "1"), (o.C = "Cuestionario: se levanta, pero no sale de la casa.");
  else if (a.movilidad_fuera_casa && a.movilidad_fuera_casa !== "no_se") (r.C = "2"), (o.C = "Cuestionario: sale de la casa.");

  if (etapa) {
    // 0 demencia grave, 1 demencia leve (o moderada), 2 sin problemas: el
    // deterioro cognitivo leve no es demencia.
    r.E = etapa === "avanzada" ? "0" : etapa === "leve" || etapa === "moderada" ? "1" : "2";
    o.E = "Etapa cognitiva registrada.";
  }

  const cal = [...medidas].filter((m) => m.pantorrilla_cm != null).sort((x, y) => y.fecha.localeCompare(x.fecha))[0];
  if (cal) (r.F = cal.pantorrilla_cm! < 31 ? "0" : "3"), (o.F = `Pantorrilla: ${String(cal.pantorrilla_cm).replace(".", ",")} cm.`);

  const faltan = (["A", "B", "C", "D", "E", "F"] as ItemMna[]).filter((k) => r[k] === undefined);
  return { respuestas: r, origen: o, faltan };
}

export function interpretarMna(p: number): { nivel: "normal" | "riesgo" | "desnutricion"; texto: string } {
  if (p >= 12) return { nivel: "normal", texto: "Estado nutricional normal." };
  if (p >= 8) return { nivel: "riesgo", texto: "Riesgo de desnutrición: conviene seguir de cerca la alimentación y el peso." };
  return { nivel: "desnutricion", texto: "Desnutrición: requiere valoración nutricional." };
}

// ─── Cuánto comió ───
export type Comida = "desayuno" | "almuerzo" | "cena";
export const COMIDAS: { id: Comida; label: string }[] = [
  { id: "desayuno", label: "Desayuno" },
  { id: "almuerzo", label: "Almuerzo" },
  { id: "cena", label: "Cena" },
];
export const PORCIONES: { valor: 0 | 25 | 50 | 75 | 100; label: string; corto: string }[] = [
  { valor: 0, label: "Casi nada", corto: "Nada" },
  { valor: 25, label: "Un cuarto", corto: "¼" },
  { valor: 50, label: "La mitad", corto: "½" },
  { valor: 75, label: "Casi todo", corto: "¾" },
  { valor: 100, label: "Todo", corto: "Todo" },
];
export interface Ingesta {
  fecha: string;
  comida: Comida;
  porcion: number;
  origen?: string;
}

// Días de la última semana (hasta hoy) con dos o más comidas anotadas y
// promedio de la mitad o menos. Con 3 o más hay señal (igual que en SQL).
export function diasIngestaBaja(registros: Ingesta[], hoy: string): number {
  const porDia = new Map<string, number[]>();
  for (const r of registros) {
    const d = dias(hoy, r.fecha);
    if (d < 0 || d >= 7) continue;
    porDia.set(r.fecha, [...(porDia.get(r.fecha) ?? []), r.porcion]);
  }
  let n = 0;
  for (const v of porDia.values()) if (v.length >= 2 && v.reduce((s, x) => s + x, 0) / v.length <= 50) n++;
  return n;
}
export const SENAL_INGESTA_DIAS = 3;

// ─── Agua ───
// Meta de vasos: 8 de unos 200 ml. Con restricción de líquidos no hay meta:
// la cantidad la indica su médico.
export function metaVasos(nut: NutricionFlags | null | undefined, respuestas?: Answers): number | null {
  if (nut?.restriccion_liquidos) return null;
  const ind = respuestas?.indicaciones_alimentarias;
  if (Array.isArray(ind) && ind.includes("restriccion_liquidos")) return null;
  if (respuestas?.patron_hidratacion === "restriccion_indicada") return null;
  return 8;
}

// ─── Texturas IDDSI ───
// International Dysphagia Diet Standardisation Initiative: niveles de
// alimentos (3 a 7) y de líquidos (0 a 4). La indicación la da un
// profesional; la app solo la recuerda.
export interface NivelIddsi {
  id: string;
  nombre: string;
  corto: string;
  // Cómo adaptar una receta a esta textura, en una línea, para la familia.
  adaptar: string;
}
export const IDDSI_ALIMENTOS: NivelIddsi[] = [
  { id: "7", nombre: "Nivel 7 · Normal", corto: "Normal", adaptar: "Sin cambios de textura." },
  { id: "7EC", nombre: "Nivel 7 · Fácil de masticar", corto: "Fácil de masticar", adaptar: "Elegí lo blando y tierno; evitá lo duro, fibroso o crujiente." },
  { id: "6", nombre: "Nivel 6 · Suave y en trozos", corto: "Suave y en trozos", adaptar: "Cociná hasta que esté suave y cortá en trozos de 1,5 cm, que se aplasten con el tenedor." },
  { id: "5", nombre: "Nivel 5 · Picado y húmedo", corto: "Picado y húmedo", adaptar: "Picá muy fino (trocitos de 4 mm) y servilo húmedo, con salsa o caldo espeso, sin líquido suelto." },
  { id: "4", nombre: "Nivel 4 · Puré", corto: "Puré", adaptar: "Licuá o majá hasta un puré liso, sin grumos, que se sostenga en la cuchara." },
  { id: "3", nombre: "Nivel 3 · Licuado", corto: "Licuado", adaptar: "Licuá hasta que quede líquido y espeso, para tomar con cuchara o vaso." },
];
export const IDDSI_LIQUIDOS: NivelIddsi[] = [
  { id: "L0", nombre: "Líquidos nivel 0 · Fino", corto: "Líquido fino", adaptar: "Líquidos normales." },
  { id: "L1", nombre: "Líquidos nivel 1 · Ligeramente espeso", corto: "Ligeramente espeso", adaptar: "Espesá un poco los líquidos, como indicó su profesional." },
  { id: "L2", nombre: "Líquidos nivel 2 · Levemente espeso", corto: "Levemente espeso", adaptar: "Espesá los líquidos hasta que corran lento de la cuchara." },
  { id: "L3", nombre: "Líquidos nivel 3 · Moderadamente espeso", corto: "Moderadamente espeso", adaptar: "Espesá los líquidos hasta una consistencia de néctar espeso." },
  { id: "L4", nombre: "Líquidos nivel 4 · Muy espeso", corto: "Muy espeso", adaptar: "Espesá los líquidos hasta que se sostengan en la cuchara." },
];

// textura_prescrita guarda «5» o «5|L2» (alimento|líquidos). Un texto libre
// anterior se conserva como está.
export function leerTextura(t: string | null | undefined): { alimento: NivelIddsi | null; liquido: NivelIddsi | null; libre: string | null } {
  if (!t) return { alimento: null, liquido: null, libre: null };
  const [a, l] = t.split("|");
  const alimento = IDDSI_ALIMENTOS.find((n) => n.id === a) ?? null;
  const liquido = IDDSI_LIQUIDOS.find((n) => n.id === (l ?? a)) ?? null;
  return { alimento, liquido, libre: alimento || liquido ? null : t };
}
export const escribirTextura = (alimento: string | null, liquido: string | null): string | null =>
  alimento && liquido ? `${alimento}|${liquido}` : alimento || liquido || null;

// Para la familia, cómo adaptar una receta a la textura indicada (o null si
// no hay textura cargada o es la normal).
export function adaptarTextura(nut: NutricionFlags | null | undefined): string[] {
  const t = leerTextura(nut?.textura_prescrita);
  const out: string[] = [];
  if (t.alimento && t.alimento.id !== "7") out.push(`${t.alimento.corto}: ${t.alimento.adaptar}`);
  if (t.liquido && t.liquido.id !== "L0") out.push(`${t.liquido.corto}: ${t.liquido.adaptar}`);
  if (t.libre) out.push(`Textura indicada: ${t.libre}.`);
  return out;
}

// ─── Indicaciones de cada receta ───
export type Dieta = "diabetes" | "baja_sal" | "renal" | "restriccion_liquidos" | "colesterol" | "sin_gluten" | "textura_modificada";
export const DIETAS: { id: Dieta; label: string }[] = [
  { id: "diabetes", label: "Diabetes" },
  { id: "baja_sal", label: "Baja en sal" },
  { id: "renal", label: "Renal" },
  { id: "restriccion_liquidos", label: "Restricción de líquidos" },
  { id: "colesterol", label: "Colesterol" },
  { id: "sin_gluten", label: "Sin gluten" },
  { id: "textura_modificada", label: "Textura modificada" },
];

// Las indicaciones de la persona, desde la ficha de la clínica.
export function dietasDe(nut: NutricionFlags | null | undefined): Dieta[] {
  if (!nut) return [];
  const d: Dieta[] = [];
  if (nut.diabetes) d.push("diabetes");
  if (nut.sodio) d.push("baja_sal");
  if (nut.renal || nut.potasio) d.push("renal");
  if (nut.restriccion_liquidos) d.push("restriccion_liquidos");
  if (nut.celiaquia) d.push("sin_gluten");
  if (nut.disfagia || nut.textura_prescrita) d.push("textura_modificada");
  return d;
}

export interface RecetaConDietas {
  modulo: string;
  extras?: unknown;
  apto_dietas?: string[] | null;
  apto_dietas_revisado?: boolean | null;
}
const esJuego = (r: RecetaConDietas) => !!(r.extras && typeof r.extras === "object" && (r.extras as { modo?: string }).modo === "interactiva");

// Igual que receta_bloqueada_por_dieta en SQL: con dieta renal, de potasio o
// con restricción de líquidos, solo recetas revisadas y aptas.
export function dietaBloquea(r: RecetaConDietas, nut: NutricionFlags | null | undefined): string | null {
  if (r.modulo !== "nutricion" || esJuego(r) || !nut) return null;
  const apta = (d: Dieta) => !!r.apto_dietas_revisado && (r.apto_dietas ?? []).includes(d);
  if ((nut.renal || nut.potasio) && !apta("renal")) return "Dieta renal: solo recetas revisadas por la nutricionista como aptas.";
  if (nut.restriccion_liquidos && !apta("restriccion_liquidos")) return "Restricción de líquidos: solo recetas revisadas por la nutricionista como aptas.";
  return null;
}

// Para ordenar y marcar: qué indicaciones de la persona cubre la receta.
export function dietasCubiertas(r: RecetaConDietas, nut: NutricionFlags | null | undefined): { cubre: Dieta[]; falta: Dieta[] } {
  const suyas = dietasDe(nut);
  const apto = r.apto_dietas ?? [];
  return { cubre: suyas.filter((d) => apto.includes(d)), falta: suyas.filter((d) => !apto.includes(d)) };
}

// ─── Lista de compras de la semana ───
// Junta lo que piden las recetas de la semana (sin repetir, sin importar
// mayúsculas), en el orden en que aparecen.
export function listaCompras(recetas: { titulo: string; ingredientes: string[] }[]): { item: string; para: string[] }[] {
  const out = new Map<string, { item: string; para: string[] }>();
  for (const r of recetas) {
    for (const raw of r.ingredientes) {
      const item = raw.trim().replace(/\.$/, "");
      if (!item) continue;
      const k = item.toLocaleLowerCase("es");
      const prev = out.get(k);
      if (prev) {
        if (!prev.para.includes(r.titulo)) prev.para.push(r.titulo);
      } else out.set(k, { item: item[0].toLocaleUpperCase("es") + item.slice(1), para: [r.titulo] });
    }
  }
  return [...out.values()];
}
