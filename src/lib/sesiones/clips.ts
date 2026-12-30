import type { Respuestas } from "./tipos";

// El video de cada ejercicio acompaña el movimiento: en vez de verse entero
// antes, se repite el pedacito donde se ve la repetición, sin sonido, y la
// app cuenta. Acá están los segundos de cada pedacito, revisados cuadro por
// cuadro el 2026-12-30 sobre los videos gerontogimnasia/ger-0XX.mp4. Si se
// cambia un video, hay que volver a marcar sus segundos.

export type Par = readonly [desde: number, hasta: number];

export interface Clip {
  // Un pedazo por fase del ejercicio (MANOS_LIBRES), y otro juego para el
  // segundo lado. null: el video no muestra esa fase y va el dibujo.
  fases?: (Par | null)[][];
  // O un pedazo que se repite mientras dura el ejercicio.
  ciclo?: Par;
  // Lo que dice la franja (con `ciclo`, donde no hay fases con texto).
  texto: string;
  // El texto grabado en el video ocupa dos renglones en ese pedazo.
  dosRenglones?: boolean;
  // En qué se diferencia el video de cómo se hace en casa, según la ficha.
  aviso?: string;
  // Solo si eligieron esa forma de hacerlo.
  si?: { clave: string; es: string[] };
  // Otro pedazo cuando eligieron otra forma (por ejemplo, sentado).
  otra?: { si: { clave: string; es: string[] }; ciclo: Par; texto: string; dosRenglones?: boolean; aviso?: string };
}

const SENTADO = { clave: "forma", es: ["sentado"] };
const SIN_PESO = "En el video lleva peso. En casa, sin peso, salvo que el equipo lo haya indicado.";

export const CLIPS: Record<string, Clip> = {
  "GER-001": { fases: [[[15.8, 18.6], [19, 21.6]]], texto: "Estirá y bajá despacio", dosRenglones: true, aviso: SIN_PESO },
  "GER-002": { fases: [[[11.6, 13.4], [14, 16.2]]], texto: "Levantá la rodilla y apoyá", dosRenglones: true, aviso: SIN_PESO },
  "GER-003": { fases: [[[11.4, 13.4], [13.6, 16.9], [16.9, 17.2]]], texto: "Levantate y sentate despacio", dosRenglones: true, aviso: SIN_PESO },
  "GER-006": { fases: [[[22, 27], null]], texto: "Pie adelante y sostené", dosRenglones: true, aviso: "En el video los pies casi se tocan. En casa, un poco separados y con las dos manos en el apoyo." },
  "GER-008": { fases: [[[17.5, 19], [19.8, 20.9]]], texto: "Separá la pierna y volvé", dosRenglones: true },
  "GER-011": { ciclo: [11.5, 17], texto: "Toques suaves, alternando las manos", dosRenglones: true },
  "GER-013": { fases: [[[10, 11.7], [12, 13]], [[13, 14], [14.4, 15.5]]], texto: "Girá despacio y volvé", dosRenglones: true, aviso: "En el video usa balón y pesa. En casa, en una silla firme, y empezá sin peso." },
  "GER-014": { ciclo: [7, 17], texto: "Un pie sobre cada color", dosRenglones: true, aviso: "En el video pisa piezas altas. En casa, hojas de colores bien pegadas al suelo." },
  "GER-015": { ciclo: [14.9, 18], texto: "Rodá la pelota, despacio" },
  "GER-016": { fases: [[[10.3, 12], [14.2, 15.8], [18.2, 19.4]], [[22.8, 23.7], [20.4, 22], [24, 24.6]]], texto: "Tocá cada cono y volvé al centro", dosRenglones: true },
  "GER-017": { ciclo: [16, 21], texto: "Quedate firme, mirando al frente", si: { clave: "superficie", es: ["cojin"] } },
  "GER-018": { ciclo: [8.2, 11.5], texto: "De una mano a la otra" },
  "GER-019": { ciclo: [12.2, 17], texto: "La pelota, por debajo de la pierna" },
  "GER-020": { ciclo: [6.6, 13], texto: "Los dos pies en cada cuadro" },
  "GER-021": { ciclo: [13.6, 16.2], texto: "Subí un pie a la vez", aviso: "El video muestra cómo subir. Al bajar, también con la mano en el apoyo." },
  "GER-022": { fases: [[[7.2, 8.2], [8.3, 9.3]], [[21, 21.6], [21.7, 22.4]]], texto: "Paso al costado, sin cruzar" },
  "GER-023": { fases: [[[10.5, 12], [15, 17]]], texto: "Paso adelante y volvé", dosRenglones: true },
  "GER-024": { ciclo: [20.5, 25.4], texto: "Extendé los brazos y volvé" },
  "GER-026": { ciclo: [17, 24.2], texto: "Tocá cada color y volvé" },
  "GER-027": { ciclo: [20.4, 33.3], texto: "Un toque suave con cada mano" },
  "GER-029": { fases: [[[24.4, 26.2], [26.4, 27.6]]], texto: "Apretá suave y aflojá", dosRenglones: true },
  "GER-030": { ciclo: [25.5, 28.8], texto: "Atrapala con las dos manos", dosRenglones: true },
  // GER-036 a GER-055 (videos 31 a 50).
  "GER-036": {
    ciclo: [6.6, 14.2],
    texto: "Caminá hasta el color y volvé",
    aviso: "En el video se agacha a tocar el cono con la mano. En casa, con la punta del pie.",
    otra: { si: SENTADO, ciclo: [28.6, 32.8], texto: "Tocá el color y volvé", aviso: "En el video se agacha a tocarlo con la mano. En casa, con el pie." },
  },
  "GER-037": { ciclo: [18.5, 29], texto: "De la más grande a la más pequeña" },
  "GER-038": { ciclo: [58, 73], texto: "Tocalo y decí el color", aviso: "En el video usa una venda. En casa, alcanza con cerrar los ojos." },
  "GER-039": { ciclo: [13, 17], texto: "Apuntá y rodá la pelota" },
  "GER-040": { ciclo: [27, 29.8], texto: "Tocá los colores en orden" },
  "GER-041": { ciclo: [18.6, 23.4], texto: "Una mano lanza, la otra atrapa" },
  "GER-042": { ciclo: [7, 21], texto: "Levantate, atrapá, devolvé y sentate", aviso: "En el video sube a un escalón. En casa, da un paso hasta una marca en el suelo." },
  "GER-043": {
    ciclo: [21.4, 26],
    texto: "Cinco pasos, contando",
    dosRenglones: true,
    otra: { si: SENTADO, ciclo: [49.6, 56], texto: "A un lado, al centro y al otro", dosRenglones: true },
  },
  "GER-044": { ciclo: [41.2, 49.6], texto: "Estirá el brazo que te digan", aviso: "En el video lleva una banda y pesas. En casa, sin nada, salvo que el equipo lo haya indicado." },
  "GER-045": { ciclo: [14, 21.2], texto: "Remá y avanzá", otra: { si: SENTADO, ciclo: [22, 27.6], texto: "Remá, un lado y el otro" } },
  "GER-046": { ciclo: [12.8, 20.8], texto: "Un pie a la vez, con calma", dosRenglones: true },
  "GER-047": { fases: [[[33.4, 37.4], [38, 39.4]], [[27, 30], [30.4, 31.8]]], texto: "Estirá, sostené y bajá", dosRenglones: true, aviso: "En el video usa un balón. En casa, en una silla firme." },
  "GER-048": { ciclo: [10.6, 19.4], texto: "De un lado al otro", dosRenglones: true, aviso: "En el video los conos están en el suelo. En casa, mejor sobre una mesa o dos sillas." },
  "GER-049": { fases: [[[15.7, 17.3], [18.2, 20]], [[23, 24.7], [25.3, 27]]], texto: "Paso en diagonal y volvé", dosRenglones: true },
  "GER-050": { ciclo: [22, 41], texto: "Sentí cada textura", dosRenglones: true, aviso: "Más adelante, el video propone vendar los ojos. En casa, siempre con los ojos abiertos." },
  "GER-051": { ciclo: [17.6, 28.4], texto: "De la más pesada a la más liviana", aviso: "En el video usa pesas de gimnasio. En casa, botellas pequeñas con agua." },
  "GER-052": {
    ciclo: [13.8, 16.6],
    texto: "Un pie arriba, bien agarrado",
    aviso: "Más adelante, el video lo hace en puntillas. En casa, el pie entero en el suelo.",
    otra: { si: SENTADO, ciclo: [39.8, 44.2], texto: "Las dos rodillas arriba", dosRenglones: true },
  },
  "GER-053": { ciclo: [33.8, 36.2], texto: "Un rebote y a la canasta" },
  "GER-054": { ciclo: [14.8, 17.4], texto: "Pateá suave, entre las marcas", aviso: "En el video lo hace sin agarrarse. En casa, con una mano en un apoyo firme." },
  "GER-055": { ciclo: [7.8, 15.4], texto: "Cada aro a su color" },
};

// Videos que muestran justo lo que la ficha pide no hacer. Mientras el
// equipo los revisa (o se graban de nuevo), esas actividades van con los
// dibujos en vez del video. Para volver a mostrar uno: sacarlo de acá y
// marcar sus segundos en CLIPS.
export const SIN_VIDEO: Record<string, string> = {
  "GER-004": "Sube al escalón sin pasamanos y con tobilleras; la ficha pide pasamanos y sin pesos por cuenta propia.",
  "GER-005": "Suelta la silla para sostenerse en un pie; la ficha pide las dos manos en el apoyo.",
  "GER-007": "Camina con peso en brazos y piernas; la ficha dice sin pesos si no están indicados.",
  "GER-009": "Hace círculos con el pie sobre la pelota; la ficha dice no pisarla ni hacerla rodar.",
  "GER-012": "Toca las marcas sin agarrarse; la ficha pide siempre una mano en el apoyo.",
  "GER-025": "Le vendan los ojos; la ficha dice sin ojos vendados.",
  "GER-028": "Suelta las barras al bajar del escalón y usa tobilleras; la ficha pide las dos manos en el apoyo.",
};

// El video del recurso es el que se marcó (la clínica puede subir otro).
const esElMarcado = (codigo: string, url: string) => url.split("?")[0].endsWith(`/gerontogimnasia/${codigo.toLowerCase()}.mp4`);

// Qué mostrar del video: el pedazo marcado; `null`, los dibujos; y
// `undefined` si no hay nada marcado (el video es otro o no hay).
export function clipDe(codigo: string, url: string | null, r: Respuestas): Clip | null | undefined {
  if (!url || !esElMarcado(codigo, url)) return undefined;
  if (codigo in SIN_VIDEO) return null;
  const c = CLIPS[codigo];
  if (!c) return undefined;
  const eligio = (si: { clave: string; es: string[] }) => si.es.includes(String(r[si.clave] ?? ""));
  if (c.si && !eligio(c.si)) return null;
  if (c.otra && eligio(c.otra.si)) return c.otra;
  return c;
}

// El pedazo de una fase; sin segundo lado marcado, el del primero.
export function parDe(c: Clip, fase: number, lado = 0): Par | null {
  if (c.ciclo) return c.ciclo;
  return (c.fases?.[lado] ?? c.fases?.[0])?.[fase] ?? null;
}
