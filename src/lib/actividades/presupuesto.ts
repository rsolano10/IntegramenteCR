import type { NombreIcono } from "../sesiones/iconos";
import { barajar, entero, type Azar } from "./azar";
import { enRango, type DefActividad } from "./contrato";

// «La feria del sábado» (evaluación de nutrición, 2026-12-23): con la plata
// que hay, elegir una cosa de cada grupo del plato (fruta, verdura,
// proteína, harina) sin pasarse. Planificación y cálculo con comida. Sin
// castigo: si se pasa, se dice por cuánto y se cambia algo.
// `revisado: false` en los precios: pendiente de la nutricionista.

export type GrupoPlato = "frutas" | "verduras" | "proteinas" | "harinas";
export const GRUPOS_PLATO: Record<GrupoPlato, { nombre: string; toldo: string }> = {
  frutas: { nombre: "Frutas", toldo: "#E2582A" },
  verduras: { nombre: "Verduras", toldo: "#3f6a70" },
  proteinas: { nombre: "Proteínas", toldo: "#A8232B" },
  harinas: { nombre: "Harinas y granos", toldo: "#8A5A36" },
};
const ORDEN: GrupoPlato[] = ["frutas", "verduras", "proteinas", "harinas"];

export interface ArticuloFeria {
  id: string;
  nombre: string;
  grupo: GrupoPlato;
  precio: number; // colones
  icono: NombreIcono;
  color: string;
}
const a = (grupo: GrupoPlato, id: string, nombre: string, precio: number, icono: NombreIcono, color: string): ArticuloFeria => ({ id, nombre, grupo, precio, icono, color });

// Precios redondos de feria del agricultor (diciembre de 2026).
export const ARTICULOS_FERIA: ArticuloFeria[] = [
  a("frutas", "papaya", "Papaya", 1000, "fruta", "#F2A253"),
  a("frutas", "banano", "Banano (manito)", 500, "platano", "#E2B13A"),
  a("frutas", "mandarina", "Mandarinas", 700, "fruta", "#E2582A"),
  a("frutas", "fresa", "Fresas", 1500, "fresa", "#A8232B"),
  a("frutas", "pina", "Piña", 900, "fruta", "#E2B13A"),
  a("verduras", "zanahoria", "Zanahoria", 400, "zanahoria", "#F2A253"),
  a("verduras", "lechuga", "Lechuga", 700, "lechuga", "#9CC48A"),
  a("verduras", "chayote", "Chayote", 300, "fruta", "#9CC48A"),
  a("verduras", "ayote", "Ayote", 800, "fruta", "#E2B13A"),
  a("verduras", "tomate", "Tomate", 600, "fruta", "#E2582A"),
  a("proteinas", "huevos", "Huevos (media docena)", 1200, "huevo", "#F4D096"),
  a("proteinas", "pollo", "Pollo", 2500, "pollo", "#E9C9A0"),
  a("proteinas", "frijoles", "Frijoles", 1100, "frijol", "#5E3B22"),
  a("proteinas", "queso", "Queso tierno", 1800, "queso", "#F4D096"),
  a("proteinas", "pescado", "Pescado", 3000, "pescado", "#9DB8BC"),
  a("harinas", "arroz", "Arroz", 900, "frasco", "#F6F1E4"),
  a("harinas", "tortillas", "Tortillas", 600, "pan", "#D9A66B"),
  a("harinas", "papa", "Papas", 700, "tuberculo", "#D9A66B"),
  a("harinas", "yuca", "Yuca", 500, "tuberculo", "#E9C9A0"),
  a("harinas", "pan", "Pan", 800, "pan", "#D9A66B"),
];
export const articulo = (id: string) => ARTICULOS_FERIA.find((x) => x.id === id)!;

export interface ConfigPresupuesto {
  grupos: number; // 2 a 4
  opciones: number; // por grupo, 2 a 5
  // Cuánta plata sobra respecto a la compra más barata: más holgura, más fácil.
  holgura: number;
  mostrarTotal: boolean;
  semilla?: number;
}

export interface EjercicioPresupuesto {
  plata: number;
  grupos: { grupo: GrupoPlato; opciones: string[] }[];
}

export function generarPresupuesto(c: ConfigPresupuesto, azar: Azar): EjercicioPresupuesto {
  const grupos = ORDEN.slice(0, c.grupos).map((grupo) => ({
    grupo,
    opciones: barajar(ARTICULOS_FERIA.filter((x) => x.grupo === grupo), azar)
      .slice(0, c.opciones)
      .map((x) => x.id),
  }));
  const minimo = grupos.reduce((s, g) => s + Math.min(...g.opciones.map((id) => articulo(id).precio)), 0);
  // La plata, redonda a ₡500, siempre alcanza para la compra más barata.
  const plata = Math.ceil((minimo + c.holgura + entero(azar, 0, 2) * 100) / 500) * 500;
  return { plata, grupos };
}

export function revisarCompra(ej: EjercicioPresupuesto, elegidos: Partial<Record<GrupoPlato, string>>): { faltan: GrupoPlato[]; total: number; sePasa: number } {
  const faltan = ej.grupos.filter((g) => !elegidos[g.grupo]).map((g) => g.grupo);
  const total = ej.grupos.reduce((s, g) => s + (elegidos[g.grupo] ? articulo(elegidos[g.grupo]!).precio : 0), 0);
  return { faltan, total, sePasa: Math.max(0, total - ej.plata) };
}

export const colones = (n: number) => `₡${n.toLocaleString("es-CR").replace(/\u00a0/g, " ")}`;

export const presupuesto: DefActividad<ConfigPresupuesto, EjercicioPresupuesto> = {
  tipo: "feria-presupuesto",
  version: 1,
  nombre: "La feria del sábado",
  area: "Funciones ejecutivas",
  funcion: "Planificación y cálculo (presupuesto)",
  porNivel: {
    suave: { grupos: 2, opciones: 3, holgura: 1500, mostrarTotal: true },
    medio: { grupos: 3, opciones: 4, holgura: 800, mostrarTotal: true },
    retador: { grupos: 4, opciones: 5, holgura: 300, mostrarTotal: false },
  },
  campos: [
    { clave: "grupos", tipo: "numero", etiqueta: "Grupos del plato", min: 2, max: 4, ayuda: "En orden: frutas, verduras, proteínas, harinas." },
    { clave: "opciones", tipo: "numero", etiqueta: "Opciones en cada puesto", min: 2, max: 5 },
    { clave: "holgura", tipo: "numero", etiqueta: "Plata de más (₡)", min: 0, max: 3000, ayuda: "Cuánto sobra si elige lo más barato. Menos, más difícil." },
    { clave: "mostrarTotal", tipo: "booleano", etiqueta: "Mostrar cuánto lleva gastado" },
  ],
  validar(c) {
    const e: string[] = [];
    enRango(e, c.grupos, 2, 4, "Grupos del plato");
    enRango(e, c.opciones, 2, 5, "Opciones en cada puesto");
    enRango(e, c.holgura, 0, 3000, "Plata de más");
    return e;
  },
  generar: (c, n, { azar }) => Array.from({ length: n }, () => generarPresupuesto(c, azar)),
  consigna: (c) => `En la feria: con la plata que tenés, elegí una cosa de cada puesto para el plato, sin pasarte.${c.mostrarTotal ? "" : " Hacé la cuenta vos."}`,
  resumen: (c) => `${c.grupos} puestos con ${c.opciones} opciones; sobran unos ${colones(c.holgura)} si elige lo más barato${c.mostrarTotal ? "; se ve el total" : "; sin ver el total"}.`,
};
