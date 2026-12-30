import type { Carta, Escena, Guion, Item, Momento, Parte, PasoGuia } from "./tipos";
import type { NombreIcono } from "./iconos";
import { INVITACIONES } from "./invitaciones";
import { A_MANO } from "./aMano";

// Migración al formato de actividades en casa (business/ACTIVIDADES_EN_CASA.md):
// cada guion escrito en el formato anterior se convierte, al registrarse,
// a las tres partes (antes, durante, después) con el momento del teléfono
// en cada escena. No reescribe los textos validados: los reparte, junta y
// marca. Lo único nuevo son las frases de «el teléfono», el mapa y la
// invitación, iguales para cada familia de actividades.
//
// Lo que hace, en orden:
//  1. Ejercicios rítmicos → manos libres (tabla MANOS_LIBRES, a mano).
//  2. Preguntas seguidas (`decir`) → un mazo de cartas.
//  3. Consignas seguidas → una sola pantalla de pasos.
//  4. Lo de preparar (cuándo parar, cuidados, qué tener) al principio, en
//     una escena «antes» sin casillas, con dónde va el teléfono.
//  5. La parte y el momento de cada escena; «Lo de hoy» si hubo cartas.
//  6. Mapa e invitación.

type Familia = "GER" | "MOV" | "COG" | "REM" | "PRE" | "MUS" | "SEN" | "BIE";
const familiaDe = (codigo: string): Familia => (codigo.slice(0, 3) as Familia) ?? "COG";
const CONVERSAR = new Set<Familia>(["COG", "REM", "MUS", "SEN"]);
const MOVER = new Set<Familia>(["GER", "MOV"]);

// ─── 1. Manos libres: las fases que dice la voz, escritas a mano ───
interface Manos {
  titulo: string;
  lados?: { primero: string; segundo: string };
  // Cada intento es una serie, con su descanso (los de un rato seguido).
  porSeries?: boolean;
  fases: { texto: string; segundos: number; icono: NombreIcono }[];
}
const pierna = { primero: "la pierna derecha", segundo: "la pierna izquierda" };
const pie = { primero: "el pie derecho", segundo: "el pie izquierdo" };
const rodilla = { primero: "la rodilla derecha", segundo: "la rodilla izquierda" };
const levantarse: Manos = {
  titulo: "3 veces, con calma",
  fases: [
    { texto: "Inclinate y levantate", segundos: 4, icono: "figura-inclinada" },
    { texto: "Sentate despacio", segundos: 4, icono: "figura-sentada" },
    { texto: "Descansá", segundos: 3, icono: "figura-sentada" },
  ],
};
export const MANOS_LIBRES: Record<string, Manos> = {
  "GER-002": { titulo: "5 veces con cada rodilla", lados: rodilla, fases: [{ texto: "Levantá la rodilla", segundos: 3, icono: "figura-rodilla-arriba" }, { texto: "Apoyá el pie", segundos: 3, icono: "figura-sentada" }] },
  "GER-003": levantarse,
  "GER-008": { titulo: "5 veces con cada pierna", lados: pierna, fases: [{ texto: "Separá la pierna", segundos: 3, icono: "figura-lado" }, { texto: "Volvé despacio", segundos: 3, icono: "figura-de-pie" }] },
  "GER-009": { titulo: "3 toques con cada pie", lados: pie, fases: [{ texto: "Tocá la pelota suave", segundos: 3, icono: "figura-pelota" }, { texto: "Apoyá el pie", segundos: 3, icono: "figura-de-pie" }] },
  "GER-012": { titulo: "6 toques con cada pie", lados: pie, fases: [{ texto: "Tocá la marca", segundos: 3, icono: "figura-un-pie" }, { texto: "Volvé al centro", segundos: 3, icono: "figura-de-pie" }] },
  "GER-013": { titulo: "6 giros hacia cada lado", lados: { primero: "hacia un lado", segundo: "hacia el otro lado" }, fases: [{ texto: "Girá despacio", segundos: 3, icono: "figura-gira" }, { texto: "Volvé al centro", segundos: 3, icono: "figura-sentada" }] },
  "GER-016": {
    titulo: "4 secuencias con cada pie",
    lados: pie,
    fases: [
      { texto: "Tocá el cono de este lado", segundos: 3, icono: "figura-un-pie" },
      { texto: "Ahora el del otro lado", segundos: 3, icono: "figura-lado" },
      { texto: "Volvé al centro", segundos: 2, icono: "figura-de-pie" },
    ],
  },
  "GER-019": {
    titulo: "6 pases con cada pierna",
    lados: pierna,
    fases: [
      { texto: "Levantá la pierna", segundos: 3, icono: "figura-rodilla-arriba" },
      { texto: "Pasá la pelota por debajo", segundos: 3, icono: "pelota" },
      { texto: "Bajá la pierna", segundos: 2, icono: "figura-sentada" },
    ],
  },
  "GER-022": { titulo: "6 pasos hacia cada lado", lados: { primero: "hacia un lado", segundo: "hacia el otro lado" }, fases: [{ texto: "Paso al costado", segundos: 3, icono: "figura-lado" }, { texto: "Acercá el otro pie", segundos: 3, icono: "figura-de-pie" }] },
  "GER-023": { titulo: "6 pasos con cada pierna", lados: pierna, fases: [{ texto: "Llevá el pie adelante", segundos: 3, icono: "figura-tandem" }, { texto: "Volvé despacio", segundos: 3, icono: "figura-de-pie" }] },
  "GER-028": { titulo: "6 veces con cada pierna", lados: pierna, fases: [{ texto: "Paso al costado", segundos: 3, icono: "figura-lado" }, { texto: "Volvé al centro", segundos: 3, icono: "figura-de-pie" }] },
  "GER-029": { titulo: "8 veces, apretando suave", fases: [{ texto: "Apretá suave", segundos: 3, icono: "aro" }, { texto: "Aflojá despacio", segundos: 3, icono: "figura-sentada" }] },
  "GER-047": { titulo: "5 veces con cada pierna", lados: pierna, fases: [{ texto: "Estirá la pierna y sostené", segundos: 4, icono: "figura-rodilla" }, { texto: "Bajá despacio", segundos: 3, icono: "figura-sentada" }] },
  "GER-049": { titulo: "5 pasos hacia cada lado", lados: { primero: "hacia la derecha", segundo: "hacia la izquierda" }, fases: [{ texto: "Paso en diagonal", segundos: 4, icono: "figura-lado" }, { texto: "Volvé al centro", segundos: 4, icono: "figura-de-pie" }] },
  "MOV-005": levantarse,
  // Sostener una posición: la voz cuenta el tiempo y avisa cuándo bajar.
  "GER-005": { titulo: "Dos veces con cada pie", lados: pie, fases: [{ texto: "Despegá el pie y sostené", segundos: 5, icono: "figura-un-pie" }, { texto: "Apoyá y descansá", segundos: 5, icono: "figura-de-pie" }] },
  // Un rato seguido, en series: el tiempo es el mínimo de la dosis.
  "GER-015": { titulo: "2 series con cada pie", lados: pie, porSeries: true, fases: [{ texto: "Rodá la pelota, despacio", segundos: 20, icono: "figura-pelota" }] },
  "GER-017": { titulo: "3 veces, con descansos", porSeries: true, fases: [{ texto: "Quedate firme", segundos: 15, icono: "figura-de-pie" }] },
  "GER-018": { titulo: "3 series pasando la pelota", porSeries: true, fases: [{ texto: "Pasá la pelota de mano a mano", segundos: 30, icono: "pelota" }] },
  "GER-006": { titulo: "Dos veces con cada pie adelante", lados: pie, fases: [{ texto: "Pie adelante y sostené", segundos: 5, icono: "figura-tandem" }, { texto: "Volvé a abrir los pies", segundos: 5, icono: "figura-de-pie" }] },
};

function aManosLibres(e: Escena, m: Manos, guia?: PasoGuia[]): Escena {
  if (e.tipo !== "repeticiones" && e.tipo !== "tiempo") return e;
  const intentos = e.tipo === "repeticiones" ? e.min : e.intentos;
  const veces = m.porSeries ? 1 : intentos;
  return {
    tipo: "manosLibres",
    titulo: m.titulo,
    nota: "Apoyá el teléfono donde los dos lo vean. La app cuenta en voz alta; vos acompañás el movimiento.",
    veces,
    ...(m.lados ? { lados: m.lados } : {}),
    ...(m.porSeries ? { series: intentos } : e.tipo === "repeticiones" && e.series ? { series: e.series } : {}),
    ...(e.descansoEntre ? { descansoEntre: e.descansoEntre } : {}),
    fases: m.fases,
    recordatorios: e.recordatorios,
    guia: e.guia ?? guia,
  };
}

// ─── 2. Preguntas seguidas → cartas ───
const esPregunta = (e: Escena) => e.tipo === "decir" && !e.si && !e.doble && !e.contar;
const esCierreDeCharla = (e: Escena) => e.tipo === "decir" && /cerrar|final/i.test(e.titulo);

function aCartas(run: Extract<Escena, { tipo: "decir" }>[], k: number): Escena {
  const cartas: Carta[] = run.map((d, i) => ({
    id: `p${i + 1}`,
    texto: d.frase,
    etiqueta: d.titulo,
    preguntas: d.otras ?? [],
    ...(d.nota ? { nota: d.nota } : {}),
    ...(d.pista ? { siNo: d.pista } : {}),
  }));
  return {
    tipo: "cartas",
    clave: `_cartas${k}`,
    titulo: "Conversen",
    nota: "Una pregunta a la vez. No hace falta hacerlas todas.",
    cartas,
    preguntas: [],
    siNo: "dale tiempo. Si no sale, preguntale de otra forma o pasen a otra pregunta.",
    minimo: 1,
  };
}

// ─── 3. Consignas seguidas → una pantalla de pasos ───
const esConsigna = (e: Escena) => e.tipo === "consigna" && !e.doble;

function aPasos(run: Extract<Escena, { tipo: "consigna" }>[], cocina: boolean): Escena {
  return {
    tipo: "pasos",
    titulo: cocina ? "Paso a paso" : "Así se hace",
    pasos: run.map((c) => ({ titulo: c.titulo, texto: c.nota ? `${c.texto} ${c.nota}` : c.texto, icono: c.icono ?? "estrella", ...(c.si ? { si: c.si } : {}) })),
  };
}

function juntar(es: Escena[], familia: Familia): Escena[] {
  const out: Escena[] = [];
  let mazos = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (esPregunta(e)) {
      const run = [e];
      while (i + 1 < es.length && esPregunta(es[i + 1])) run.push(es[++i]);
      // La de cerrar la charla queda aparte, al final del mazo.
      const cierre = run.length > 2 && esCierreDeCharla(run[run.length - 1]) ? run.pop() : null;
      if (run.length >= 2) out.push(aCartas(run as Extract<Escena, { tipo: "decir" }>[], ++mazos));
      else out.push(...run);
      if (cierre) out.push(cierre);
      continue;
    }
    if (esConsigna(e)) {
      const run = [e];
      while (i + 1 < es.length && esConsigna(es[i + 1])) run.push(es[++i]);
      out.push(run.length >= 2 ? aPasos(run as Extract<Escena, { tipo: "consigna" }>[], familia === "PRE") : e);
      continue;
    }
    out.push(e);
  }
  return out;
}

// ─── 4. Lo de preparar, al principio ───

// No todo lo de nutrición es cocinar: también se sirve algo que no lleva
// cocción, se comparan productos o se cuida cómo se come.
export type TipoNutricion = "cocinar" | "servir" | "comparar" | "mesa";
const TIPO_NUTRICION: Record<string, TipoNutricion> = {
  ...Object.fromEntries(["002", "003", "006", "007", "012", "015", "021", "024", "026", "031", "036", "038", "039", "043", "044", "046"].map((n) => [`PRE-${n}`, "servir" as const])),
  ...Object.fromEntries(["008", "018", "019", "034"].map((n) => [`PRE-${n}`, "comparar" as const])),
  ...Object.fromEntries(["009", "010", "023", "027", "030"].map((n) => [`PRE-${n}`, "mesa" as const])),
};
export const tipoNutricion = (codigo: string): TipoNutricion | null => (codigo.startsWith("PRE-") ? (TIPO_NUTRICION[codigo] ?? "cocinar") : null);
const NUTRICION_TEXTOS: Record<TipoNutricion, { titulo: string; telefono: string; consejo: Item; durante: string }> = {
  cocinar: {
    titulo: "Antes de cocinar",
    telefono: "Dejalo en la cocina, a la vista: los pasos van todos en una pantalla.",
    consejo: { icono: "lista", texto: "Revisá que tengan todo antes de empezar." },
    durante: "Cocinás con los pasos a la vista, todos en una pantalla.",
  },
  servir: {
    titulo: "Antes de empezar",
    telefono: "Dejalo en la cocina, a la vista: los pasos van todos en una pantalla.",
    consejo: { icono: "lista", texto: "Revisá que tengan todo antes de empezar." },
    durante: "Lo preparás con los pasos a la vista, todos en una pantalla.",
  },
  comparar: {
    titulo: "Antes de empezar",
    telefono: "Tenelo a mano mientras eligen.",
    consejo: { icono: "reloj", texto: "Sin apuro: elegí un rato tranquilo." },
    durante: "Comparan y eligen juntos, con los pasos a la vista.",
  },
  mesa: {
    titulo: "Antes de empezar",
    telefono: "Dejalo cerca, a la vista.",
    consejo: { icono: "reloj", texto: "Sin apuro: elegí un rato tranquilo." },
    durante: "Lo hacen a su ritmo, siguiendo los pasos de la pantalla.",
  },
};
const TELEFONO: Record<Familia, string> = {
  GER: "Apoyalo frente a la silla o al apoyo, donde los dos lo vean y lo escuchen. Subí el volumen.",
  MOV: "Apoyalo donde los dos lo vean y lo escuchen. Subí el volumen.",
  COG: "Sentate al lado, con el teléfono entre los dos.",
  REM: "Sentate al lado, con el teléfono entre los dos.",
  MUS: "Sentate al lado, con el teléfono entre los dos y el volumen alto.",
  SEN: "Sentate al lado, con el teléfono entre los dos y lo que van a usar a mano.",
  PRE: NUTRICION_TEXTOS.cocinar.telefono,
  BIE: "Leelo con calma, por tu cuenta o con tu familiar.",
};
const CONSEJO: Record<Familia, Item> = {
  GER: { icono: "corazon", texto: "Hacé el movimiento vos primero y esperá." },
  MOV: { icono: "corazon", texto: "Hacé el movimiento vos primero y esperá." },
  COG: { icono: "conversar", texto: "No hay respuestas correctas: lo valioso es conversar." },
  REM: { icono: "conversar", texto: "No hay respuestas correctas: lo valioso es lo que recuerda." },
  MUS: { icono: "musica", texto: "No importa cantar bien: importa disfrutarlo." },
  SEN: { icono: "nariz", texto: "Mejor un rato corto: los sentidos se cansan rápido." },
  PRE: NUTRICION_TEXTOS.cocinar.consejo,
  BIE: { icono: "estrella", texto: "Es un recorrido corto, para conocer el programa." },
};

const DESPUES = new Set<Escena["tipo"]>(["repaso", "sentir", "cierre", "recuerdo", "mision"]);
const PREPARACION = new Set<Escena["tipo"]>(["seguridad", "cuidados", "preparar"]);
const DE_TRABAJO = new Set<Escena["tipo"]>(["repeticiones", "tiempo", "manosLibres", "colores", "orientacion", "objetos", "reaccion", "reto", "decir", "cartas", "lista", "ordenar", "ritmo", "leer", "material", "mision", "juego", "musica", "consigna", "repaso"]);

function ordenarAntes(es: Escena[], familia: Familia, codigo: string): { antes: Escena[]; resto: Escena[] } {
  // Hasta la primera escena de trabajo: lo de preparar va adelante (sin
  // condiciones ni desafíos, para no cambiar lo que se muestra).
  const primera = es.findIndex((e) => DE_TRABAJO.has(e.tipo) || DESPUES.has(e.tipo) || (e.tipo === "pasos" && familia === "PRE"));
  const corte = primera < 0 ? es.length : primera;
  const cabeza = es.slice(0, corte);
  const fijas = cabeza.filter((e) => PREPARACION.has(e.tipo) && !e.si && !e.doble);
  let otras = cabeza.filter((e) => !fijas.includes(e));
  const resto = es.slice(corte);
  // Elegir qué cocinar (PRE) o la variante del ejercicio (GER) es de
  // preparar; en las de conversar, elegir el tema ya es la actividad.
  if (!(familia === "PRE" || MOVER.has(familia))) {
    resto.unshift(...otras.filter((e) => e.tipo !== "video" && e.tipo !== "pasos"));
    otras = otras.filter((e) => e.tipo === "video" || e.tipo === "pasos");
  }
  const seguridad = fijas.filter((e) => e.tipo === "seguridad");
  const cuidados = fijas.filter((e) => e.tipo === "cuidados");
  const preparar = fijas.find((e) => e.tipo === "preparar");
  const masPreparar = fijas.filter((e) => e.tipo === "preparar" && e !== preparar);
  const nut = tipoNutricion(codigo);
  const consejo = nut ? NUTRICION_TEXTOS[nut].consejo : CONSEJO[familia];
  const antes: Escena = {
    tipo: "antes",
    titulo: nut ? NUTRICION_TEXTOS[nut].titulo : familia === "BIE" ? "Antes de empezar" : "Antes de llamar a tu familiar",
    ...(preparar?.tipo === "preparar"
      ? { items: preparar.items, aMano: true }
      : A_MANO[codigo]
        ? { items: A_MANO[codigo], aMano: true, consejo }
        : { items: [consejo] }),
    telefono: nut ? NUTRICION_TEXTOS[nut].telefono : TELEFONO[familia],
  };
  // Lo propio de este ejercicio primero; «cuándo parar» (igual en todos) después.
  // En nutrición, lo que se elige (cocida o cruda, en qué comida) se decide
  // antes de cocinar, no con la olla en el fuego.
  const decidir = familia === "PRE" ? resto.filter((e) => e.tipo === "elegir" && !e.doble) : [];
  const resto2 = resto.filter((e) => !decidir.includes(e));
  return { antes: [...cuidados, antes, ...seguridad, ...masPreparar, ...otras, ...decidir], resto: resto2 };
}

// ─── 5. Parte y momento de cada escena ───

function momentoDe(e: Escena, parte: Parte, familia: Familia): Momento {
  // Antes de llamar a la persona, todo lo lee la familia sola.
  // En nutrición cocina y cierra la familia.
  if (familia === "BIE" || parte === "antes" || (familia === "PRE" && parte === "despues")) return "vos";
  switch (e.tipo) {
    case "seguridad":
    case "cuidados":
    case "preparar":
    case "antes":
      return "vos";
    case "manosLibres":
    case "descanso":
    case "musica":
      return "mesa";
    case "pasos":
    case "consigna":
      return familia === "PRE" && parte === "durante" ? "vos" : "pantalla";
    default:
      return "pantalla";
  }
}

// ─── 6. El mapa, por familia ───
function mapaDeFamilia(codigo: string, familia: Familia, es: Escena[], antes: Escena[]): Guion["mapa"] {
  const hay = (t: Escena["tipo"]) => es.some((e) => e.tipo === t);
  const conVideo = antes.some((e) => e.tipo === "video");
  const durante = es.filter((e) => e.parte === "durante");
  const momentoDurante = durante.find((e) => DE_TRABAJO.has(e.tipo) || e.tipo === "pasos")?.momento ?? durante[0]?.momento ?? "pantalla";
  const despues = es.some((e) => e.tipo === "mision" && e.veces > 1)
    ? familia === "PRE" ? "Marcás cómo salió y las veces que lo hagan esta semana." : "Marcan cómo salió y las veces que lo hagan esta semana."
    : hay("recuerdo")
    ? "Si quieren, guardan algo que contó, escrito o con su voz."
    : hay("repaso")
      ? "Repasan lo que armaron y marcan cómo salió."
      : hay("sentir")
        ? "Marcan cómo se siente y cómo salió."
        : familia === "PRE"
          ? "Marcás cómo salió, con un toque."
          : "Marcan cómo salió, con un toque.";
  const textoDurante = (): string => {
    if (hay("manosLibres")) return "El teléfono cuenta en voz alta y vos acompañás el movimiento.";
    if (hay("colores") || hay("orientacion") || hay("objetos") || hay("reaccion")) return "Hacen el ejercicio con un juego en pantalla.";
    if (hay("repeticiones")) return "Hacen el ejercicio y tocás la pantalla en cada vuelta.";
    if (hay("tiempo")) return "Hacen el ejercicio; la pantalla marca el tiempo.";
    if (familia === "PRE") return codigo === "PRE-018" ? "Arman juntos la lista de compras." : NUTRICION_TEXTOS[tipoNutricion(codigo) ?? "cocinar"].durante;
    if (familia === "BIE") return "Un recorrido corto para conocer el programa.";
    if (hay("ritmo")) return "Escuchan ritmos en el teléfono y los imitan.";
    if (hay("cartas")) return "Conversan, con una pregunta a la vez en la pantalla.";
    if (hay("lista") || hay("ordenar")) return "Arman juntos en pantalla lo que va contando.";
    if (hay("leer")) return "Leen un texto corto en voz alta y conversan.";
    return "Siguen juntos los pasos de la pantalla.";
  };
  const textoAntes = (): string => {
    if (MOVER.has(familia)) return hay("seguridad") ? (conVideo ? "Repasás qué tener y cuándo parar, y mirás cómo se hace." : "Repasás qué tener a mano y cuándo parar.") : "Preparás el lugar y mirás cómo se hace.";
    if (familia === "PRE") {
      if (!antes.some((e) => e.tipo === "elegir")) return "Repasás los cuidados y qué tener a mano.";
      const cocina = ["cocinar", "servir"].includes(tipoNutricion(codigo) ?? "");
      return cocina ? "Elegís qué preparar y repasás los cuidados." : "Repasás los cuidados y elegís una opción.";
    }
    if (familia === "BIE") return "Un minuto para leer de qué se trata.";
    return "Leés de qué se trata y te sentás al lado.";
  };
  return {
    antes: { momento: "vos", texto: textoAntes() },
    durante: { momento: momentoDurante, texto: textoDurante() },
    despues: { momento: familia === "BIE" || familia === "PRE" ? "vos" : "pantalla", texto: familia === "BIE" ? "Terminás con un toque." : despues },
  };
}

export const yaEnCasa = (g: Guion) => g.escenas.some((e) => e.momento || (e.tipo === "grupo" && e.partes.some((x) => x.momento)));

export function aCasa(g: Guion): Guion {
  if (yaEnCasa(g)) return { ...g, invitacion: g.invitacion ?? INVITACIONES[g.codigo] };
  const familia = familiaDe(g.codigo);
  const guia = g.escenas.find((e) => e.tipo === "pasos");
  const manos = MANOS_LIBRES[g.codigo];
  // 1.
  let es = g.escenas.map((e) => (manos && (e.tipo === "repeticiones" || e.tipo === "tiempo") ? aManosLibres(e, manos, guia?.tipo === "pasos" ? guia.pasos : undefined) : e));
  // 2 y 3. (En los ejercicios, «Así se hace» ya viene armado.)
  es = juntar(es, familia);
  // 4. La bienvenida no tiene a quién llamar: no lleva «antes».
  let antes: Escena[] = [];
  if (familia !== "BIE") {
    const o = ordenarAntes(es, familia, g.codigo);
    antes = o.antes;
    es = o.resto;
  }
  // 5. «Para el álbum» después de conversar con cartas, y en todas las de
  //    reminiscencia: justo antes del cierre (después del repaso, si hay).
  const mazos = es.filter((e) => e.tipo === "cartas").map((e) => (e.tipo === "cartas" ? e.clave : ""));
  if (((mazos.length && CONVERSAR.has(familia)) || familia === "REM") && !es.some((e) => e.tipo === "recuerdo")) {
    const k = es.findIndex((e) => e.tipo === "cierre");
    const nota = mazos.length ? "De esto hablaron hoy. Si contó algo lindo, guárdenlo en el álbum." : "Si contó algo lindo, guárdenlo en el álbum.";
    es.splice(k < 0 ? es.length : k, 0, { tipo: "recuerdo", clave: "_recuerdo", titulo: "Para el álbum", nota, desde: mazos });
  }
  // Después: lo que cierra, al final y seguido.
  let k = es.length;
  while (k > 0 && DESPUES.has(es[k - 1].tipo)) k--;
  // Si no quedó nada para hacer (el video es la actividad), el video y lo
  // que lo sigue pasan a «durante».
  if (k === 0) {
    const v = antes.findIndex((e) => e.tipo === "video");
    const desde = v >= 0 ? v : antes.length - 1;
    const pasan = antes.splice(desde);
    es.unshift(...pasan);
    k = pasan.length;
  }
  // «Así se hace» antes de llamar: lo mira la familia, para poder decírselo.
  if (MOVER.has(familia)) {
    const conVideo = antes.some((e) => e.tipo === "video");
    antes = antes.map((e) =>
      e.tipo === "video"
        ? { ...e, titulo: "Miralo vos primero", nota: "Así sabés cómo se hace antes de llamar a tu familiar." }
        : e.tipo === "pasos"
          ? { ...e, nota: conVideo ? "Después se lo vas diciendo, paso a paso." : "Miralo vos primero. Después se lo vas diciendo, paso a paso." }
          : e,
    );
  }
  const marcar = (xs: Escena[], parte: Parte) => xs.map((e) => ({ ...e, parte, momento: momentoDe(e, parte, familia) }) as Escena);
  const escenas = [...marcar(antes, "antes"), ...marcar(es.slice(0, k), "durante"), ...marcar(es.slice(k), "despues")];
  // 6.
  return { ...g, escenas, mapa: g.mapa ?? mapaDeFamilia(g.codigo, familia, escenas, antes), invitacion: g.invitacion ?? INVITACIONES[g.codigo] };
}
