// Leer una etiqueta (sodio y azúcar). La IA solo transcribe los números; acá
// se decide el color, con reglas fijas, para que la misma etiqueta dé siempre
// lo mismo. Puro: lo prueba src/lib/etiqueta.test.ts. Lo usan la función
// nutricion-ia y la app. Umbrales aprobados: business/NUTRICION_DEFINICION.md.

export type Nutriente = "sodio_mg" | "azucar_total_g" | "azucar_anadida_g" | "carbohidratos_g";
export const NUTRIENTES: Nutriente[] = ["sodio_mg", "azucar_total_g", "azucar_anadida_g", "carbohidratos_g"];

// Un nutriente como lo dice la etiqueta: por porción, por 100 (g o ml) o los dos.
export interface Dato {
  porcion?: number | null;
  cien?: number | null;
}
export interface ValoresEtiqueta {
  bebida: boolean;
  // Tamaño de la porción (g o ml), si lo dice.
  porcion: { cantidad: number; unidad: "g" | "ml" } | null;
  datos: Partial<Record<Nutriente, Dato>>;
  // En el orden de la etiqueta; null: no se fotografiaron.
  ingredientes: string[] | null;
}

// Lo que devuelve la IA, sin interpretar.
export interface Lectura {
  // Los dígitos se distinguen uno por uno: si no, dos lecturas pueden adivinar igual.
  nitida?: boolean;
  es_etiqueta: boolean;
  producto?: string | null;
  bebida?: boolean;
  porcion_cantidad?: number | null;
  porcion_unidad?: string | null;
  sodio_porcion_mg?: number | null;
  sodio_100_mg?: number | null;
  sal_porcion_g?: number | null;
  sal_100_g?: number | null;
  azucar_total_porcion_g?: number | null;
  azucar_total_100_g?: number | null;
  azucar_anadida_porcion_g?: number | null;
  azucar_anadida_100_g?: number | null;
  carbohidratos_porcion_g?: number | null;
  carbohidratos_100_g?: number | null;
  ingredientes?: string[] | null;
}

const num = (x: unknown, max: number): number | null => (typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max ? x : null);
const redondear = (n: number) => Math.round(n * 100) / 100;

// Une dos lecturas independientes de la misma foto: vale solo lo que las dos
// dicen igual. Lo que no coincide va en `dudas` y no se muestra.
export function unirLecturas(a: Lectura, b: Lectura): { valores: ValoresEtiqueta; dudas: Nutriente[]; producto: string | null } {
  const igual = (k: keyof Lectura, max: number): number | null | undefined => {
    const x = num(a[k], max);
    const y = num(b[k], max);
    return x === y ? x : undefined;
  };
  const dudas = new Set<Nutriente>();
  const datos: ValoresEtiqueta["datos"] = {};
  const dato = (n: Nutriente, kp: keyof Lectura, kc: keyof Lectura, max: number, factor = 1): Dato | null => {
    const p = igual(kp, max);
    const c = igual(kc, max);
    if (p === undefined || c === undefined) dudas.add(n);
    const d: Dato = {};
    if (p != null) d.porcion = redondear(p * factor);
    if (c != null) d.cien = redondear(c * factor);
    return d.porcion != null || d.cien != null ? d : null;
  };
  // Sin sodio, sirve la sal: 1 g de sal = 400 mg de sodio.
  const sodio = dato("sodio_mg", "sodio_porcion_mg", "sodio_100_mg", 40_000) ?? dato("sodio_mg", "sal_porcion_g", "sal_100_g", 100, 400);
  if (sodio) datos.sodio_mg = sodio;
  const total = dato("azucar_total_g", "azucar_total_porcion_g", "azucar_total_100_g", 500);
  if (total) datos.azucar_total_g = total;
  const anadida = dato("azucar_anadida_g", "azucar_anadida_porcion_g", "azucar_anadida_100_g", 500);
  if (anadida) datos.azucar_anadida_g = anadida;
  const carbos = dato("carbohidratos_g", "carbohidratos_porcion_g", "carbohidratos_100_g", 500);
  if (carbos) datos.carbohidratos_g = carbos;

  const cantidad = igual("porcion_cantidad", 2000);
  const unidad: "g" | "ml" | null = a.porcion_unidad === b.porcion_unidad && (a.porcion_unidad === "g" || a.porcion_unidad === "ml") ? a.porcion_unidad : null;
  const porcion: ValoresEtiqueta["porcion"] = cantidad && unidad ? { cantidad, unidad } : null;

  // La etiqueta se contradice (o se leyó mal la columna): no se usa.
  for (const n of NUTRIENTES) {
    const d = datos[n];
    if (!d) continue;
    const esperado = porcion && d.porcion != null ? (d.porcion / porcion.cantidad) * 100 : null;
    const tolerancia = n === "sodio_mg" ? 25 : 3;
    if (esperado != null && d.cien != null && Math.abs(esperado - d.cien) > Math.max(tolerancia, d.cien * 0.25)) dudas.add(n);
    // Por 100 g no puede haber más de 100 g de azúcar ni más sodio que en la sal pura.
    const tope = n === "sodio_mg" ? 39_500 : 100;
    if ((d.cien ?? esperado ?? 0) > tope * 1.02) dudas.add(n);
  }
  for (const n of dudas) delete datos[n];
  const ing = [a.ingredientes, b.ingredientes].find((x) => Array.isArray(x) && x.length) ?? null;
  return {
    valores: { bebida: a.bebida === true && b.bebida === true, porcion, datos, ingredientes: limpiarIngredientes(ing) },
    dudas: [...dudas],
    producto: typeof a.producto === "string" && a.producto.trim() ? a.producto.trim().slice(0, 120) : null,
  };
}
export const limpiarIngredientes = (xs: unknown): string[] | null => {
  const r = Array.isArray(xs) ? xs.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 40).map((x) => x.trim().slice(0, 80)) : [];
  return r.length ? r : null;
};

export function porPorcion(v: ValoresEtiqueta, n: Nutriente): number | null {
  const d = v.datos[n];
  if (d?.porcion != null) return d.porcion;
  return d?.cien != null && v.porcion ? redondear((d.cien * v.porcion.cantidad) / 100) : null;
}
export function porCien(v: ValoresEtiqueta, n: Nutriente): number | null {
  const d = v.datos[n];
  if (d?.cien != null) return d.cien;
  return d?.porcion != null && v.porcion ? redondear((d.porcion / v.porcion.cantidad) * 100) : null;
}

export type Nivel = "poca" | "algo" | "mucha";
// falta: qué foto haría falta para poder decirlo.
export interface Juicio {
  nivel: Nivel | null;
  motivo: "ok" | "sin_dato" | "falta_porcion" | "faltan_ingredientes" | "propia" | "por_ingredientes" | "sin_azucar_a_la_vista";
}

// 140 mg = «bajo en sodio» del RTCA; 300 mg/100 g = exceso (OPS); 460 mg y
// los de azúcar = 20 % y 5 % del valor diario (FDA).
export const UMBRAL = { sodioBajo: 140, sodioAlto100: 300, sodioAltoPorcion: 460, azucarBaja: 2.5, azucarAlta: 10, vaso: 200 };

export function juzgarSodio(v: ValoresEtiqueta): Juicio {
  if (!v.datos.sodio_mg) return { nivel: null, motivo: "sin_dato" };
  const c = porCien(v, "sodio_mg");
  let p = porPorcion(v, "sodio_mg");
  const ok = (nivel: Nivel): Juicio => ({ nivel, motivo: "ok" });
  if (v.bebida) {
    p ??= c != null ? (c * UMBRAL.vaso) / 100 : null;
    if (p == null) return { nivel: null, motivo: "sin_dato" };
    return ok(p >= UMBRAL.sodioAltoPorcion ? "mucha" : p <= UMBRAL.sodioBajo ? "poca" : "algo");
  }
  if ((c != null && c >= UMBRAL.sodioAlto100) || (p != null && p >= UMBRAL.sodioAltoPorcion)) return ok("mucha");
  // Sin el tamaño de la porción, un número chico puede engañar.
  if (c == null) return p != null && p <= 5 ? ok("poca") : { nivel: null, motivo: "falta_porcion" };
  return ok(c <= UMBRAL.sodioBajo && (p == null || p <= UMBRAL.sodioBajo) ? "poca" : "algo");
}

const AZUCAR = /az[uú]car|jarabe|sirope|\bmiel\b|melaza|panela|tapa de dulce|dextrosa|glucosa|fructosa|sacarosa|jugos? concentrad|\bsugar|syrup|\bhoney\b|molasses|dextrose|fructose|sucrose/i;
const SIN_AZUCAR = /sin az[uú]car|sugar[- ]free|no sugar/i;
const esAzucar = (x: string) => AZUCAR.test(x) && !SIN_AZUCAR.test(x);

export function juzgarAzucar(v: ValoresEtiqueta): Juicio {
  const por = (n: Nutriente) => porPorcion(v, n) ?? (v.bebida && porCien(v, n) != null ? (porCien(v, n)! * UMBRAL.vaso) / 100 : null);
  const nivelDe = (g: number): Nivel => (g >= UMBRAL.azucarAlta ? "mucha" : g <= UMBRAL.azucarBaja ? "poca" : "algo");
  if (v.datos.azucar_anadida_g) {
    const g = por("azucar_anadida_g");
    return g == null ? { nivel: null, motivo: "falta_porcion" } : { nivel: nivelDe(g), motivo: "ok" };
  }
  const total = v.datos.azucar_total_g ? por("azucar_total_g") : null;
  // Si toda el azúcar es poca, la añadida también.
  if (total != null && total <= UMBRAL.azucarBaja) return { nivel: "poca", motivo: "ok" };
  if (!v.ingredientes) return { nivel: null, motivo: "faltan_ingredientes" };
  const i = v.ingredientes.findIndex(esAzucar);
  if (i < 0) return { nivel: null, motivo: v.datos.azucar_total_g ? "propia" : "sin_azucar_a_la_vista" };
  // Entre los tres primeros es de lo que más lleva.
  if (i > 2) return { nivel: "algo", motivo: "por_ingredientes" };
  return { nivel: total != null && total < UMBRAL.azucarAlta ? "algo" : "mucha", motivo: "por_ingredientes" };
}

export const conPotasio = (v: ValoresEtiqueta, producto?: string | null) =>
  /cloruro de potasio|potassium chloride/i.test((v.ingredientes ?? []).join(" ")) || /\bsal\b.*(light|liviana|baja en sodio|reducida en sodio|dietética)/i.test(producto ?? "");

export interface PerfilEtiqueta {
  diabetes?: boolean;
  sodio?: boolean;
  renal?: boolean;
  potasio?: boolean;
  desnutricion?: boolean;
}
// Qué va primero: la sal, salvo diabetes sin indicación de sal.
export const primeroAzucar = (f: PerfilEtiqueta | null | undefined) => !!f?.diabetes && !f.sodio;
// Con dieta renal o de potasio se leen los números, pero no se recomienda.
export const soloLeer = (f: PerfilEtiqueta | null | undefined) => !!(f?.renal || f?.potasio);

// ─── Comparar dos ───
export interface Comparacion {
  gana: "a" | "b" | null;
  por: "sal" | "azucar" | null;
  // El que gana en lo primero pierde en lo otro.
  ojo: "sal" | "azucar" | null;
  motivo: "ok" | "parecidos" | "sin_datos";
}
// Siempre por 100: la porción la elige cada marca y no se puede comparar.
export function par(a: ValoresEtiqueta, b: ValoresEtiqueta, n: Nutriente): { a: number; b: number } | null {
  const [ca, cb] = [porCien(a, n), porCien(b, n)];
  return ca != null && cb != null ? { a: ca, b: cb } : null;
}
function mejor(p: { a: number; b: number } | null, minimo: number): "a" | "b" | "igual" | null {
  if (!p) return null;
  const dif = Math.abs(p.a - p.b);
  if (dif < minimo || dif < Math.max(p.a, p.b) * 0.15) return "igual";
  return p.a < p.b ? "a" : "b";
}
export function comparar(a: ValoresEtiqueta, b: ValoresEtiqueta, f?: PerfilEtiqueta | null): Comparacion {
  const sal = mejor(par(a, b, "sodio_mg"), 20);
  const az = mejor(par(a, b, "azucar_anadida_g") ?? par(a, b, "azucar_total_g"), 1);
  const orden: ["sal" | "azucar", typeof sal][] = primeroAzucar(f) ? [["azucar", az], ["sal", sal]] : [["sal", sal], ["azucar", az]];
  const [[k1, r1], [k2, r2]] = orden;
  if (r1 == null && r2 == null) return { gana: null, por: null, ojo: null, motivo: "sin_datos" };
  if (r1 === "a" || r1 === "b") return { gana: r1, por: k1, ojo: (r2 === "a" || r2 === "b") && r2 !== r1 ? k2 : null, motivo: "ok" };
  // Lo primero no se pudo comparar: no se decide por lo segundo.
  if (r1 == null) return { gana: null, por: null, ojo: null, motivo: "sin_datos" };
  if (r2 === "a" || r2 === "b") return { gana: r2, por: k2, ojo: null, motivo: "ok" };
  return { gana: null, por: null, ojo: null, motivo: "parecidos" };
}
