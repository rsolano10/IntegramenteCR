// El menú semanal de Nutrición: cinco momentos por día, con varias opciones
// equivalentes. Puro (menuNutricion.test.ts). Los menús viejos (una sola
// línea por comida) se leen igual.

export type Momento = "desayuno" | "merienda_manana" | "almuerzo" | "merienda_tarde" | "cena";
export const MOMENTOS: { id: Momento; label: string; corto: string; principal: boolean; articulo: "el" | "la"; hasta: number }[] = [
  { id: "desayuno", label: "Desayuno", corto: "Desayuno", principal: true, articulo: "el", hasta: 9.5 },
  { id: "merienda_manana", label: "Merienda de la mañana", corto: "Merienda", principal: false, articulo: "la", hasta: 11 },
  { id: "almuerzo", label: "Almuerzo", corto: "Almuerzo", principal: true, articulo: "el", hasta: 14 },
  { id: "merienda_tarde", label: "Merienda de la tarde", corto: "Merienda", principal: false, articulo: "la", hasta: 17 },
  { id: "cena", label: "Cena", corto: "Cena", principal: true, articulo: "la", hasta: 24 },
];
export const DIAS_MENU = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export interface OpcionMenu {
  nombre: string;
  // En medidas de la casa: «1 taza», «2 cucharadas».
  porcion?: string;
  preparacion?: string;
}
export interface DiaMenuV2 {
  dia: string;
  comidas: Partial<Record<Momento, OpcionMenu[]>>;
}
export interface ContenidoMenu {
  dias: DiaMenuV2[];
  notas: string[];
  compras: string[];
}

const texto = (x: unknown) => (typeof x === "string" ? x.trim() : "");
const lista = (x: unknown) => (Array.isArray(x) ? x.map(texto).filter(Boolean) : []);

function opcion(x: unknown): OpcionMenu | null {
  if (typeof x === "string") return texto(x) ? { nombre: texto(x) } : null;
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const nombre = texto(o.nombre);
  if (!nombre) return null;
  return { nombre, ...(texto(o.porcion) ? { porcion: texto(o.porcion) } : {}), ...(texto(o.preparacion) ? { preparacion: texto(o.preparacion) } : {}) };
}

// Siempre los siete días, de lunes a domingo.
export function normalizarMenu(c: unknown): ContenidoMenu {
  const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
  const dias = Array.isArray(o.dias) ? (o.dias as Record<string, unknown>[]) : [];
  return {
    dias: DIAS_MENU.map((dia, i) => {
      const d = dias.find((x) => texto(x?.dia).toLocaleLowerCase("es") === dia.toLocaleLowerCase("es")) ?? (dias.some((x) => DIAS_MENU.some((y) => y.toLocaleLowerCase("es") === texto(x?.dia).toLocaleLowerCase("es"))) ? undefined : dias[i]);
      const origen = (d?.comidas && typeof d.comidas === "object" ? d.comidas : (d ?? {})) as Record<string, unknown>;
      const comidas: DiaMenuV2["comidas"] = {};
      for (const m of MOMENTOS) {
        const crudo = origen[m.id] ?? (m.id === "merienda_tarde" ? origen.merienda : undefined);
        const ops = (Array.isArray(crudo) ? crudo : [crudo]).map(opcion).filter((x): x is OpcionMenu => !!x);
        if (ops.length) comidas[m.id] = ops;
      }
      return { dia, comidas };
    }),
    notas: lista(o.notas),
    compras: lista(o.compras),
  };
}

export const menuVacio = (): ContenidoMenu => normalizarMenu({});
export const tieneComidas = (c: ContenidoMenu) => c.dias.some((d) => Object.keys(d.comidas).length > 0);
export const diasSinComidas = (c: ContenidoMenu) => c.dias.filter((d) => !Object.keys(d.comidas).length).map((d) => d.dia);

// ─── Fechas (siempre en la hora del teléfono) ───
export const aFecha = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`);
export const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function sumarDias(iso: string, n: number): string {
  const d = aFecha(iso);
  d.setDate(d.getDate() + n);
  return aIso(d);
}
export const lunesDe = (iso: string) => sumarDias(iso, -((aFecha(iso).getDay() + 6) % 7));
export const semanaDe = (iso: string) => Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(iso), i));

// El menú que vale para una fecha: el de su semana o, si no hay, el último
// anterior, que sigue hasta que la nutricionista apruebe otro.
export function menuPara<T extends { semana: string }>(menus: T[], iso: string): { menu: T; sigue: boolean } | null {
  const lunes = lunesDe(iso);
  const m = [...menus].filter((x) => x.semana.slice(0, 10) <= lunes).sort((a, b) => b.semana.localeCompare(a.semana))[0];
  return m ? { menu: m, sigue: m.semana.slice(0, 10) !== lunes } : null;
}
export const diaDelMenu = (c: ContenidoMenu, iso: string) => c.dias[(aFecha(iso).getDay() + 6) % 7];

// Con este nombre va lo del menú en la lista de compras.
export const tituloCompras = (semana: string) => `Menú de la semana del ${aFecha(semana).toLocaleDateString("es-CR", { day: "numeric", month: "long" })}`;

// Qué comida toca a esta hora.
export function momentoDeLaHora(d: Date): Momento {
  const h = d.getHours() + d.getMinutes() / 60;
  return MOMENTOS.find((m) => h < m.hasta)?.id ?? "cena";
}

// ─── El día completo ───
// Un día se completa cuando cada comida asignada tiene algo marcado (del
// menú, otra cosa o «No comió»). Recién ahí se pide evaluarlo: cuánto comió
// y el agua. Un día sin menú nunca se pide.
export const NO_COMIO = "No comió";
export type EstadoDia = "sin_menu" | "faltan" | "completo" | "evaluado";
export interface DiaMenu {
  estado: EstadoDia;
  comidas: DiaMenuV2["comidas"];
  asignadas: Momento[];
  marcadas: Momento[];
  // Desayuno, almuerzo y cena del menú que se comieron: por ellas se pregunta.
  aEvaluar: ("desayuno" | "almuerzo" | "cena")[];
}
interface Anotado {
  elecciones: { fecha: string; momento: Momento; opcion: string }[];
  ingesta: { fecha: string; comida: string }[];
  agua: { fecha: string; vasos: number }[];
}
export function estadoDelDia(menusAprobados: { semana: string; contenido: unknown }[], a: Anotado, iso: string): DiaMenu {
  const vale = menuPara(menusAprobados, iso);
  const comidas = vale ? diaDelMenu(normalizarMenu(vale.menu.contenido), iso).comidas : {};
  const asignadas = MOMENTOS.filter((m) => comidas[m.id]?.length).map((m) => m.id);
  const delDia = a.elecciones.filter((e) => e.fecha === iso);
  const marcadas = asignadas.filter((m) => delDia.some((e) => e.momento === m));
  const aEvaluar = (["desayuno", "almuerzo", "cena"] as const).filter((m) => asignadas.includes(m) && !delDia.some((e) => e.momento === m && e.opcion === NO_COMIO));
  const evaluado = aEvaluar.length ? aEvaluar.every((c) => a.ingesta.some((i) => i.fecha === iso && i.comida === c)) : a.agua.some((x) => x.fecha === iso && x.vasos > 0);
  const estado: EstadoDia = !asignadas.length ? "sin_menu" : marcadas.length < asignadas.length ? "faltan" : evaluado ? "evaluado" : "completo";
  return { estado, comidas, asignadas, marcadas, aEvaluar };
}
