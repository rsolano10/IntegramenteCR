// Ajustes que solo existen en la app instalable y se guardan en este
// teléfono: el tamaño de la letra dentro de la app y las vibraciones.

const CLAVE_LETRA = "im-tamano-letra";
const CLAVE_VIBRACION = "im-vibracion";

// null: el tamaño del teléfono. Si no, un factor (1 = normal).
export const TAMANOS_LETRA = [
  { id: "telefono", texto: "Como el teléfono", valor: null },
  { id: "normal", texto: "Normal", valor: 1 },
  { id: "grande", texto: "Grande", valor: 1.15 },
  { id: "muy-grande", texto: "Muy grande", valor: 1.3 },
] as const;
export type TamanoLetra = (typeof TAMANOS_LETRA)[number]["id"];

function leer(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}
function guardar(clave: string, valor: string | null) {
  try {
    if (valor === null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: queda para esta vez.
  }
}

export function tamanoLetra(): TamanoLetra {
  const v = leer(CLAVE_LETRA);
  return TAMANOS_LETRA.some((t) => t.id === v) ? (v as TamanoLetra) : "telefono";
}
export function tamanoLetraElegido(): number | null {
  return TAMANOS_LETRA.find((t) => t.id === tamanoLetra())?.valor ?? null;
}
export function elegirTamanoLetra(id: TamanoLetra) {
  guardar(CLAVE_LETRA, id === "telefono" ? null : id);
}

export function vibracionActiva(): boolean {
  return leer(CLAVE_VIBRACION) !== "no";
}
export function elegirVibracion(activa: boolean) {
  guardar(CLAVE_VIBRACION, activa ? null : "no");
}
