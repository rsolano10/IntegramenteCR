import type { Respuestas } from "./tipos";

// El video se ve entero, con su voz, al alistarse (VideoCompleto). Mientras lo
// hacen, acompaña el movimiento: se repite el pedacito donde se ve la
// repetición, sin sonido, y la app cuenta. Acá están los segundos de cada pedacito, revisados cuadro por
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
  // En qué se diferencia el video de cómo se hace en casa, según la ficha.
  aviso?: string;
  // Solo si eligieron esa forma de hacerlo.
  si?: { clave: string; es: string[] };
  // Otro pedazo cuando eligieron otra forma (por ejemplo, sentado).
  otra?: { si: { clave: string; es: string[] }; ciclo: Par; texto: string; aviso?: string };
}

const SENTADO = { clave: "forma", es: ["sentado"] };
const SIN_PESO = "En el video lleva peso. En casa, sin peso, salvo que el equipo lo haya indicado.";

export const CLIPS: Record<string, Clip> = {
  "GER-001": { fases: [[[15.8, 18.6], [19, 21.6]]], texto: "Estirá y bajá despacio", aviso: SIN_PESO },
  "GER-002": { fases: [[[11.6, 13.4], [14, 16.2]]], texto: "Levantá la rodilla y apoyá", aviso: SIN_PESO },
  "GER-003": { fases: [[[11.4, 13.4], [13.6, 16.9], [16.9, 17.2]]], texto: "Levantate y sentate despacio", aviso: SIN_PESO },
  "GER-004": { ciclo: [11, 14.6], texto: "Subí y bajá despacio", aviso: "En el video sube sin agarrarse y con pesas. En casa, siempre con la mano en el pasamanos y sin pesas." },
  "GER-005": { fases: [[[17.3, 21], [21.1, 25]]], texto: "Despegá el pie y sostené", aviso: "En el video suelta la silla. En casa, las dos manos siempre en el apoyo, y el pie apenas despegado del suelo." },
  "GER-006": { fases: [[[22, 27], null]], texto: "Pie adelante y sostené", aviso: "En el video los pies casi se tocan. En casa, un poco separados y con las dos manos en el apoyo." },
  "GER-007": { ciclo: [10, 18.4], texto: "Rodeá las marcas, sin apuro", aviso: "En el video lleva una pelota y pesas. En casa, sin peso, y con su bastón o andador si lo usa." },
  "GER-008": { fases: [[[17.5, 19], [19.8, 20.9]]], texto: "Separá la pierna y volvé" },
  // Solo hasta que apoya el pie: después lo hace rodar en círculos.
  "GER-009": { fases: [[[18.3, 19.9], [17.2, 18.2]]], texto: "Tocá la pelota y volvé", aviso: "En el video suelta la silla y hace círculos con el pie sobre la pelota. En casa, bien agarrado y solo un toque: sin pisarla ni hacerla rodar." },
  "GER-011": { ciclo: [11.5, 17], texto: "Toques suaves, alternando las manos" },
  "GER-012": { fases: [[[8.4, 9.6], [9.6, 10.4]], [[11.6, 12.6], [12.6, 13.3]]], texto: "Tocá la marca y volvé", aviso: "En el video lo hace sin agarrarse. En casa, siempre con una mano en el apoyo." },
  "GER-013": { fases: [[[10, 11.7], [12, 13]], [[13, 14], [14.4, 15.5]]], texto: "Girá despacio y volvé", aviso: "En el video usa balón y pesa. En casa, en una silla firme, y empezá sin peso." },
  "GER-014": { ciclo: [7, 17], texto: "Un pie sobre cada color", aviso: "En el video pisa piezas altas. En casa, hojas de colores bien pegadas al suelo." },
  "GER-015": { ciclo: [14.9, 18], texto: "Rodá la pelota, despacio" },
  "GER-016": { fases: [[[10.3, 12], [14.2, 15.8], [18.2, 19.4]], [[22.8, 23.7], [20.4, 22], [24, 24.6]]], texto: "Tocá cada cono y volvé al centro" },
  "GER-017": { ciclo: [16, 21], texto: "Quedate firme, mirando al frente", si: { clave: "superficie", es: ["cojin"] } },
  "GER-018": { ciclo: [8.2, 11.5], texto: "De una mano a la otra" },
  "GER-019": { ciclo: [12.2, 17], texto: "La pelota, por debajo de la pierna" },
  "GER-020": { ciclo: [6.6, 13], texto: "Los dos pies en cada cuadro" },
  "GER-021": { ciclo: [13.6, 16.2], texto: "Subí un pie a la vez", aviso: "El video muestra cómo subir. Al bajar, también con la mano en el apoyo." },
  "GER-022": { fases: [[[7.2, 8.2], [8.3, 9.3]], [[21, 21.6], [21.7, 22.4]]], texto: "Paso al costado, sin cruzar" },
  "GER-023": { fases: [[[10.5, 12], [15, 17]]], texto: "Paso adelante y volvé" },
  "GER-024": { ciclo: [20.5, 25.4], texto: "Extendé los brazos y volvé" },
  // Solo cuando mira los colores: después le vendan los ojos.
  "GER-025": { ciclo: [9.5, 18.8], texto: "Mirá dónde está cada color", si: { clave: "forma", es: ["pie"] }, aviso: "En el video le vendan los ojos. En casa, siempre con los ojos abiertos y con alguien al lado." },
  "GER-026": { ciclo: [17, 24.2], texto: "Tocá cada color y volvé" },
  "GER-027": { ciclo: [20.4, 33.3], texto: "Un toque suave con cada mano" },
  "GER-028": { fases: [[[15.7, 17.5], [19.8, 21]], [[23.3, 25], [27.5, 29]]], texto: "Paso al costado y volvé", aviso: "En el video usa escalón y pesas, y suelta las barras. En casa, en el suelo o con escalón, las dos manos siempre en el apoyo y sin pesas." },
  "GER-029": { fases: [[[24.4, 26.2], [26.4, 27.6]]], texto: "Apretá suave y aflojá" },
  "GER-030": { ciclo: [25.5, 28.8], texto: "Atrapala con las dos manos" },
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
    otra: { si: SENTADO, ciclo: [49.6, 56], texto: "A un lado, al centro y al otro" },
  },
  "GER-044": { ciclo: [41.2, 49.6], texto: "Estirá el brazo que te digan", aviso: "En el video lleva una banda y pesas. En casa, sin nada, salvo que el equipo lo haya indicado." },
  "GER-045": { ciclo: [14, 21.2], texto: "Remá y avanzá", otra: { si: SENTADO, ciclo: [22, 27.6], texto: "Remá, un lado y el otro" } },
  "GER-046": { ciclo: [12.8, 20.8], texto: "Un pie a la vez, con calma" },
  "GER-047": { fases: [[[33.4, 37.4], [38, 39.4]], [[27, 30], [30.4, 31.8]]], texto: "Estirá, sostené y bajá", aviso: "En el video usa un balón. En casa, en una silla firme." },
  "GER-048": { ciclo: [10.6, 19.4], texto: "De un lado al otro", aviso: "En el video los conos están en el suelo. En casa, mejor sobre una mesa o dos sillas." },
  "GER-049": { fases: [[[15.7, 17.3], [18.2, 20]], [[23, 24.7], [25.3, 27]]], texto: "Paso en diagonal y volvé" },
  "GER-050": { ciclo: [22, 41], texto: "Sentí cada textura", aviso: "Más adelante, el video propone vendar los ojos. En casa, siempre con los ojos abiertos." },
  "GER-051": { ciclo: [17.6, 28.4], texto: "De la más pesada a la más liviana", aviso: "En el video usa pesas de gimnasio. En casa, botellas pequeñas con agua." },
  "GER-052": {
    ciclo: [13.8, 16.6],
    texto: "Un pie arriba, bien agarrado",
    aviso: "Más adelante, el video lo hace en puntillas. En casa, el pie entero en el suelo.",
    otra: { si: SENTADO, ciclo: [39.8, 44.2], texto: "Las dos rodillas arriba" },
  },
  "GER-053": { ciclo: [33.8, 36.2], texto: "Un rebote y a la canasta" },
  "GER-054": { ciclo: [14.8, 17.4], texto: "Pateá suave, entre las marcas", aviso: "En el video lo hace sin agarrarse. En casa, con una mano en un apoyo firme." },
  "GER-055": { ciclo: [7.8, 15.4], texto: "Cada aro a su color" },
};

// Videos que no se muestran (van los dibujos), con el porqué. Hoy ninguno:
// los siete que se diferenciaban de la ficha se muestran desde el 2027-01-02
// (decisión del usuario), cada uno con su `aviso` y solo el pedazo que sirve.
export const SIN_VIDEO: Record<string, string> = {};

// El video del recurso es el que se marcó (la clínica puede subir otro).
const esElMarcado = (codigo: string, url: string) => `/${url.split("?")[0]}`.endsWith(`/gerontogimnasia/${codigo.toLowerCase()}.mp4`);

// Si la familia va a ver el video, para la etiqueta «Con video»: los que van
// con dibujos no la llevan, aunque el recurso tenga un video cargado.
export const muestraVideo = (codigo: string | null | undefined, url: string | null | undefined) =>
  !!url && !(codigo && codigo in SIN_VIDEO && esElMarcado(codigo, url));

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

// En qué se diferencia el video completo de cómo se hace en casa. También
// cuando esa forma de hacerlo va con dibujos: el video entero se ve igual.
export function avisoDe(codigo: string, url: string | null, r: Respuestas): string | undefined {
  if (!url || !esElMarcado(codigo, url)) return undefined;
  return (clipDe(codigo, url, r) ?? CLIPS[codigo])?.aviso;
}

// El pedazo de una fase; sin segundo lado marcado, el del primero.
export function parDe(c: Clip, fase: number, lado = 0): Par | null {
  if (c.ciclo) return c.ciclo;
  return (c.fases?.[lado] ?? c.fases?.[0])?.[fase] ?? null;
}
