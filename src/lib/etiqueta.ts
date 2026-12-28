// Leer una etiqueta: las reglas (compartidas con la función nutricion-ia) y
// las frases que lee la familia. Puro: lo prueba etiqueta.test.ts.
import { type Juicio, type Nutriente, type PerfilEtiqueta, type ValoresEtiqueta } from "../../supabase/functions/_shared/etiqueta.ts";

export * from "../../supabase/functions/_shared/etiqueta.ts";

// Las entradas a «Leer una etiqueta» (Ayuda y Compras). Apagadas hasta medir
// la lectura con 40 etiquetas (business/NUTRICION_DEFINICION.md, sección 4);
// mientras tanto la pantalla abre solo por su dirección, para probarla.
export const LECTURA_ETIQUETAS: boolean = false;

export const numero = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

const NOMBRE: Record<Nutriente, [string, string]> = {
  sodio_mg: ["mg", "de sodio"],
  azucar_total_g: ["g", "de azúcar"],
  azucar_anadida_g: ["g", "de azúcar añadida"],
  carbohidratos_g: ["g", "de carbohidratos"],
};
// La porción manda, salvo que diga 0 por redondeo y por 100 g haya algo.
const usaPorcion = (d: { porcion?: number | null; cien?: number | null }) => d.porcion != null && !(d.porcion === 0 && (d.cien ?? 0) > 0);
// El número tal como está impreso (primero la porción, si la dice).
export function leido(v: ValoresEtiqueta, n: Nutriente): { texto: string; base: string; unidad: string } | null {
  const d = v.datos[n];
  if (!d || (d.porcion == null && d.cien == null)) return null;
  const [unidad, que] = NOMBRE[n];
  const u = v.porcion?.unidad ?? (v.bebida ? "ml" : "g");
  const enPorcion = usaPorcion(d);
  const base = enPorcion ? (v.porcion ? `en una porción de ${numero(v.porcion.cantidad)} ${u}` : "en una porción") : `en 100 ${u}`;
  return { texto: `${numero((enPorcion ? d.porcion : d.cien)!)} ${unidad} ${que} ${base}`, base, unidad };
}
// Lo que corrige la familia reemplaza al dato entero: la otra columna pudo
// leerse igual de mal.
export function conCorreccion(v: ValoresEtiqueta, n: Nutriente, valor: number): ValoresEtiqueta {
  const d = v.datos[n];
  const enPorcion = !d || usaPorcion(d) || d.cien == null;
  return { ...v, datos: { ...v.datos, [n]: enPorcion ? { porcion: valor } : { cien: valor } } };
}

interface Frase {
  titulo: string;
  consejo: string | null;
}
// Nunca se sugiere comer menos a quien está en riesgo de desnutrición, ni se
// recomienda un producto con dieta renal o de potasio.
export function fraseSodio(j: Juicio, f?: PerfilEtiqueta | null): Frase {
  const callar = !!(f?.renal || f?.potasio);
  if (j.nivel === "mucha") return { titulo: "Mucha sal", consejo: callar ? null : f?.desnutricion ? "Buscá otra marca parecida con menos sodio. Lo importante es que siga comiendo bien." : "Buscá otra marca con menos sodio, o dejalo para de vez en cuando." };
  if (j.nivel === "algo") return { titulo: "Algo de sal", consejo: callar ? null : "Compará con otra marca: puede haber una con menos." };
  if (j.nivel === "poca") return { titulo: "Poca sal", consejo: callar ? null : "Por la sal, es buena opción." };
  if (j.motivo === "falta_porcion") return { titulo: "Falta un dato de la sal", consejo: "Sin el tamaño de la porción no se puede saber si es mucha o poca." };
  return { titulo: "No dice cuánta sal tiene", consejo: null };
}
export function fraseAzucar(j: Juicio, f?: PerfilEtiqueta | null): Frase {
  const callar = !!(f?.renal || f?.potasio);
  const deLista = j.motivo === "por_ingredientes";
  if (j.nivel === "mucha")
    return {
      titulo: "Mucha azúcar",
      consejo: `${deLista ? "El azúcar está entre los primeros ingredientes. " : ""}${callar ? "" : f?.desnutricion ? "Preguntale a la nutricionista cada cuánto conviene." : "Buscá uno sin azúcar agregada, o dejalo para de vez en cuando."}`.trim() || null,
    };
  if (j.nivel === "algo") return { titulo: "Algo de azúcar", consejo: `${deLista ? "Tiene azúcar agregada entre los ingredientes. " : ""}${callar ? "" : "Compará con otra marca."}`.trim() || null };
  if (j.nivel === "poca") return { titulo: "Poca azúcar", consejo: callar ? null : "Por el azúcar, es buena opción." };
  if (j.motivo === "propia") return { titulo: "Sin azúcar agregada a la vista", consejo: "El azúcar que marca parece ser la propia del alimento, como la de la leche o la fruta." };
  if (j.motivo === "sin_azucar_a_la_vista") return { titulo: "No dice cuánta azúcar tiene", consejo: "En los ingredientes que leí no aparece azúcar agregada." };
  if (j.motivo === "falta_porcion") return { titulo: "Falta un dato del azúcar", consejo: "Sin el tamaño de la porción no se puede saber si es mucha o poca." };
  return { titulo: "Falta saber del azúcar", consejo: "Mostrame los ingredientes y te digo si tiene azúcar agregada." };
}
