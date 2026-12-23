// Valoraciones clínicas (evaluación neuropsicológica 2026-12-23, puntos 1 y
// 5): instrumentos breves y de uso libre que aplica la clínica o el equipo,
// en la línea base y cada 6 meses. La familia nunca ve puntajes.
//
//   IQCODE-16   Jorm (1994), versión corta; responde un familiar comparando
//               con hace 10 años. Uso libre.
//   Lawton      Lawton y Brody (1969), actividades instrumentales. Dominio público.
//   GDS-15      Yesavage y Sheikh (1986), ánimo. Dominio público.
//   CDR / FAST  Solo el puntaje global, para confirmar la etapa (no se
//               reproduce el instrumento).
//
// Los ítems van con la redacción validada en español (en «usted»: es el texto
// que el profesional lee tal cual; cambiarlo invalida el instrumento). No se
// incluyen AD8 ni QoL-AD: piden permiso de sus autores.
// Puro; lo prueba instrumentos.test.ts. El servidor valida el rango del
// puntaje (guardar_valoracion_clinica).

export type InstrumentoId = "iqcode16" | "lawton" | "gds15" | "cdr" | "gds_fast" | "mna_sf";
export type Etapa = "preventivo" | "dcl" | "leve" | "moderada" | "avanzada";

export interface Opcion {
  value: string;
  label: string;
  puntos: number;
}
export interface Item {
  id: string;
  texto: string;
  opciones: Opcion[];
}
export interface Instrumento {
  id: InstrumentoId;
  nombre: string;
  corto: string;
  que: string;
  quien: string;
  items: Item[];
  // Puntaje e interpretación; null si faltan respuestas.
  puntuar: (r: Record<string, string>) => { puntaje: number; resultado: string; alerta: boolean } | null;
  etapaDe?: (puntaje: number) => Etapa;
}

// ─── IQCODE-16 ───
const IQ_OPC: Opcion[] = [
  { value: "1", label: "Mucho mejor", puntos: 1 },
  { value: "2", label: "Un poco mejor", puntos: 2 },
  { value: "3", label: "Igual, sin cambios", puntos: 3 },
  { value: "4", label: "Un poco peor", puntos: 4 },
  { value: "5", label: "Mucho peor", puntos: 5 },
  { value: "ns", label: "No sabe", puntos: 0 },
];
const IQ_ITEMS = [
  "Recordar cosas sobre la familia y los amigos, por ejemplo profesiones, cumpleaños y direcciones",
  "Recordar cosas que han sucedido recientemente",
  "Recordar conversaciones de unos días antes",
  "Recordar su dirección y su número de teléfono",
  "Recordar en qué día y mes estamos",
  "Recordar dónde se guardan las cosas habitualmente",
  "Recordar dónde encontrar cosas que se han guardado en un sitio diferente del habitual",
  "Saber manejar los aparatos de la casa",
  "Aprender a manejar un aparato nuevo de la casa",
  "Aprender cosas nuevas en general",
  "Seguir una historia en un libro o en la televisión",
  "Tomar decisiones en asuntos cotidianos",
  "Manejar dinero para las compras",
  "Manejar sus asuntos económicos, por ejemplo la pensión o los asuntos del banco",
  "Manejar otros problemas aritméticos cotidianos, por ejemplo saber cuánta comida comprar o cuánto tiempo pasa entre visitas",
  "Usar su inteligencia para comprender y razonar lo que pasa a su alrededor",
];
const IQCODE: Instrumento = {
  id: "iqcode16",
  nombre: "IQCODE (versión corta de 16 preguntas)",
  corto: "IQCODE",
  que: "Cambio cognitivo en la vida diaria",
  quien: "Responde un familiar que la conozca hace al menos 10 años. Compará cómo es ahora con cómo era hace 10 años.",
  items: IQ_ITEMS.map((texto, i) => ({ id: `q${i + 1}`, texto, opciones: IQ_OPC })),
  puntuar: (r) => {
    const v = IQ_ITEMS.map((_, i) => r[`q${i + 1}`]).filter((x): x is string => !!x);
    if (v.length < IQ_ITEMS.length) return null;
    const validas = v.filter((x) => x !== "ns").map(Number);
    // Con más de 3 «No sabe» el promedio deja de ser confiable.
    if (validas.length < 13) return null;
    const p = Math.round((validas.reduce((s, x) => s + x, 0) / validas.length) * 100) / 100;
    const resultado =
      p < 3.31
        ? "Sin cambio cognitivo relevante respecto a hace 10 años."
        : p <= 3.6
          ? "Zona dudosa: posible cambio cognitivo (puntos de corte habituales entre 3,3 y 3,6)."
          : "Sugiere deterioro cognitivo respecto a hace 10 años.";
    return { puntaje: p, resultado, alerta: p > 3.6 };
  },
};

// ─── Lawton y Brody ───
const LAWTON: Instrumento = {
  id: "lawton",
  nombre: "Escala de Lawton y Brody",
  corto: "Lawton",
  que: "Actividades instrumentales de la vida diaria",
  quien: "Con la persona y quien la acompaña. Marcá lo que hace hoy, no lo que podría hacer.",
  items: [
    {
      id: "telefono",
      texto: "Capacidad para usar el teléfono",
      opciones: [
        { value: "a", label: "Utiliza el teléfono por iniciativa propia", puntos: 1 },
        { value: "b", label: "Es capaz de marcar bien algunos números familiares", puntos: 1 },
        { value: "c", label: "Es capaz de contestar el teléfono, pero no de marcar", puntos: 1 },
        { value: "d", label: "No utiliza el teléfono", puntos: 0 },
      ],
    },
    {
      id: "compras",
      texto: "Hacer compras",
      opciones: [
        { value: "a", label: "Realiza todas las compras necesarias independientemente", puntos: 1 },
        { value: "b", label: "Realiza independientemente pequeñas compras", puntos: 0 },
        { value: "c", label: "Necesita ir acompañado para cualquier compra", puntos: 0 },
        { value: "d", label: "Totalmente incapaz de comprar", puntos: 0 },
      ],
    },
    {
      id: "comida",
      texto: "Preparación de la comida",
      opciones: [
        { value: "a", label: "Organiza, prepara y sirve las comidas por sí solo adecuadamente", puntos: 1 },
        { value: "b", label: "Prepara adecuadamente las comidas si se le proporcionan los ingredientes", puntos: 0 },
        { value: "c", label: "Prepara, calienta y sirve las comidas, pero no sigue una dieta adecuada", puntos: 0 },
        { value: "d", label: "Necesita que le preparen y sirvan las comidas", puntos: 0 },
      ],
    },
    {
      id: "casa",
      texto: "Cuidado de la casa",
      opciones: [
        { value: "a", label: "Mantiene la casa solo o con ayuda ocasional (para trabajos pesados)", puntos: 1 },
        { value: "b", label: "Realiza tareas ligeras, como lavar los platos o hacer las camas", puntos: 1 },
        { value: "c", label: "Realiza tareas ligeras, pero no puede mantener un adecuado nivel de limpieza", puntos: 1 },
        { value: "d", label: "Necesita ayuda en todas las labores de la casa", puntos: 1 },
        { value: "e", label: "No participa en ninguna labor de la casa", puntos: 0 },
      ],
    },
    {
      id: "ropa",
      texto: "Lavado de la ropa",
      opciones: [
        { value: "a", label: "Lava por sí solo toda su ropa", puntos: 1 },
        { value: "b", label: "Lava por sí solo pequeñas prendas", puntos: 1 },
        { value: "c", label: "Todo el lavado de ropa debe ser realizado por otra persona", puntos: 0 },
      ],
    },
    {
      id: "transporte",
      texto: "Uso de medios de transporte",
      opciones: [
        { value: "a", label: "Viaja solo en transporte público o conduce su propio carro", puntos: 1 },
        { value: "b", label: "Es capaz de tomar un taxi, pero no usa otro medio de transporte", puntos: 1 },
        { value: "c", label: "Viaja en transporte público cuando va acompañado por otra persona", puntos: 1 },
        { value: "d", label: "Utiliza el taxi o el automóvil solo con ayuda de otros", puntos: 0 },
        { value: "e", label: "No viaja", puntos: 0 },
      ],
    },
    {
      id: "medicacion",
      texto: "Responsabilidad respecto a su medicación",
      opciones: [
        { value: "a", label: "Es capaz de tomar su medicación a la hora y en la dosis correctas", puntos: 1 },
        { value: "b", label: "Toma su medicación si la dosis se le prepara previamente", puntos: 0 },
        { value: "c", label: "No es capaz de administrarse su medicación", puntos: 0 },
      ],
    },
    {
      id: "dinero",
      texto: "Manejo de sus asuntos económicos",
      opciones: [
        { value: "a", label: "Se encarga de sus asuntos económicos por sí solo", puntos: 1 },
        { value: "b", label: "Realiza las compras de cada día, pero necesita ayuda en las grandes compras y en los bancos", puntos: 1 },
        { value: "c", label: "Incapaz de manejar dinero", puntos: 0 },
      ],
    },
  ],
  puntuar: (r) => {
    const items = LAWTON.items;
    if (items.some((i) => !r[i.id])) return null;
    const p = items.reduce((s, i) => s + (i.opciones.find((o) => o.value === r[i.id])?.puntos ?? 0), 0);
    const resultado = p === 8 ? "Independiente en las actividades instrumentales." : p >= 6 ? "Dependencia leve en actividades instrumentales." : p >= 4 ? "Dependencia moderada en actividades instrumentales." : "Dependencia importante en actividades instrumentales.";
    return { puntaje: p, resultado, alerta: p < 6 };
  },
};

// ─── GDS-15 (Yesavage) ───
// [texto, respuesta que suma un punto]
const GDS_ITEMS: [string, "si" | "no"][] = [
  ["¿En general, está satisfecho/a con su vida?", "no"],
  ["¿Ha abandonado muchas de sus tareas habituales y aficiones?", "si"],
  ["¿Siente que su vida está vacía?", "si"],
  ["¿Se siente con frecuencia aburrido/a?", "si"],
  ["¿Se encuentra de buen humor la mayor parte del tiempo?", "no"],
  ["¿Teme que algo malo pueda ocurrirle?", "si"],
  ["¿Se siente feliz la mayor parte del tiempo?", "no"],
  ["¿Con frecuencia se siente desamparado/a, desprotegido/a?", "si"],
  ["¿Prefiere quedarse en casa, más que salir y hacer cosas nuevas?", "si"],
  ["¿Cree que tiene más problemas de memoria que la mayoría de la gente?", "si"],
  ["¿En estos momentos, piensa que es estupendo estar vivo/a?", "no"],
  ["¿Actualmente se siente un/a inútil?", "si"],
  ["¿Se siente lleno/a de energía?", "no"],
  ["¿Se siente sin esperanza en este momento?", "si"],
  ["¿Piensa que la mayoría de la gente está en mejor situación que usted?", "si"],
];
const GDS15: Instrumento = {
  id: "gds15",
  nombre: "Escala de Depresión Geriátrica (GDS-15, Yesavage)",
  corto: "GDS-15",
  que: "Estado de ánimo",
  quien: "Responde la propia persona, pensando en la última semana. No es para demencia moderada o avanzada.",
  items: GDS_ITEMS.map(([texto, suma], i) => ({
    id: `q${i + 1}`,
    texto,
    opciones: [
      { value: "si", label: "Sí", puntos: suma === "si" ? 1 : 0 },
      { value: "no", label: "No", puntos: suma === "no" ? 1 : 0 },
    ],
  })),
  puntuar: (r) => {
    if (GDS_ITEMS.some((_, i) => !r[`q${i + 1}`])) return null;
    const p = GDS15.items.reduce((s, it) => s + (it.opciones.find((o) => o.value === r[it.id])?.puntos ?? 0), 0);
    const resultado = p <= 4 ? "Sin síntomas depresivos relevantes." : p <= 8 ? "Síntomas depresivos leves: conviene seguirlos." : p <= 11 ? "Síntomas depresivos moderados: conviene una valoración." : "Síntomas depresivos importantes: derivar a valoración.";
    return { puntaje: p, resultado, alerta: p >= 5 };
  },
};

// ─── Etapa: CDR global y GDS/FAST de Reisberg ───
const CDR_NIVELES: { value: string; label: string; etapa: Etapa }[] = [
  { value: "0", label: "0 · Normal", etapa: "preventivo" },
  { value: "0.5", label: "0,5 · Cuestionable o muy leve", etapa: "dcl" },
  { value: "1", label: "1 · Demencia leve", etapa: "leve" },
  { value: "2", label: "2 · Demencia moderada", etapa: "moderada" },
  { value: "3", label: "3 · Demencia grave", etapa: "avanzada" },
];
const CDR: Instrumento = {
  id: "cdr",
  nombre: "Clinical Dementia Rating (puntaje global)",
  corto: "CDR",
  que: "Confirmar la etapa",
  quien: "El puntaje global que obtuvo un profesional con la entrevista del CDR.",
  items: [{ id: "global", texto: "Puntaje global", opciones: CDR_NIVELES.map((n) => ({ value: n.value, label: n.label, puntos: Number(n.value) })) }],
  puntuar: (r) => {
    const n = CDR_NIVELES.find((x) => x.value === r.global);
    return n ? { puntaje: Number(n.value), resultado: `CDR ${n.label}.`, alerta: false } : null;
  },
  etapaDe: (p) => CDR_NIVELES.find((n) => Number(n.value) === p)?.etapa ?? "preventivo",
};
const FAST_NIVELES: { value: string; label: string; etapa: Etapa }[] = [
  { value: "1", label: "1 · Sin deterioro", etapa: "preventivo" },
  { value: "2", label: "2 · Deterioro muy leve (quejas subjetivas)", etapa: "preventivo" },
  { value: "3", label: "3 · Deterioro leve (deterioro cognitivo leve)", etapa: "dcl" },
  { value: "4", label: "4 · Deterioro moderado (demencia leve)", etapa: "leve" },
  { value: "5", label: "5 · Deterioro moderadamente grave (demencia moderada)", etapa: "moderada" },
  { value: "6", label: "6 · Deterioro grave (demencia moderadamente grave)", etapa: "avanzada" },
  { value: "7", label: "7 · Deterioro muy grave (demencia grave)", etapa: "avanzada" },
];
const GDS_FAST: Instrumento = {
  id: "gds_fast",
  nombre: "Escala de Deterioro Global / FAST (Reisberg)",
  corto: "GDS/FAST",
  que: "Confirmar la etapa",
  quien: "El estadio que fijó un profesional con la GDS o la FAST de Reisberg.",
  items: [{ id: "estadio", texto: "Estadio", opciones: FAST_NIVELES.map((n) => ({ value: n.value, label: n.label, puntos: Number(n.value) })) }],
  puntuar: (r) => {
    const n = FAST_NIVELES.find((x) => x.value === r.estadio);
    return n ? { puntaje: Number(n.value), resultado: `GDS/FAST ${n.label}.`, alerta: false } : null;
  },
  etapaDe: (p) => FAST_NIVELES.find((n) => Number(n.value) === p)?.etapa ?? "preventivo",
};

// ─── MNA-SF (Mini Nutritional Assessment, forma corta) ───
// Rubenstein y otros (2001), Kaiser y otros (2009). © Nestlé: uso clínico
// libre; se identifica la fuente. Con la pantorrilla (F2) en lugar del IMC,
// porque la app no tiene la talla. Lo aplica la nutricionista (evaluación
// de nutrición, 2026-12-23); src/lib/nutricion.ts propone las respuestas.
const MNA_SF: Instrumento = {
  id: "mna_sf",
  nombre: "Mini Nutritional Assessment, forma corta (MNA-SF)",
  corto: "MNA-SF",
  que: "Riesgo de desnutrición",
  quien: "Con la persona y quien la acompaña. La pantorrilla se mide en la parte más ancha, sentada, con la pierna relajada.",
  items: [
    { id: "A", texto: "¿Ha comido menos por falta de apetito, problemas digestivos, dificultades de masticación o deglución en los últimos 3 meses?", opciones: [
      { value: "0", label: "Ha comido mucho menos", puntos: 0 },
      { value: "1", label: "Ha comido menos", puntos: 1 },
      { value: "2", label: "Ha comido igual", puntos: 2 },
    ] },
    { id: "B", texto: "Pérdida reciente de peso (menos de 3 meses)", opciones: [
      { value: "0", label: "Pérdida de peso mayor a 3 kg", puntos: 0 },
      { value: "1", label: "No lo sabe", puntos: 1 },
      { value: "2", label: "Pérdida de peso entre 1 y 3 kg", puntos: 2 },
      { value: "3", label: "No ha habido pérdida de peso", puntos: 3 },
    ] },
    { id: "C", texto: "Movilidad", opciones: [
      { value: "0", label: "De la cama al sillón", puntos: 0 },
      { value: "1", label: "Autonomía en el interior", puntos: 1 },
      { value: "2", label: "Sale del domicilio", puntos: 2 },
    ] },
    { id: "D", texto: "¿Ha tenido una enfermedad aguda o situación de estrés psicológico en los últimos 3 meses?", opciones: [
      { value: "0", label: "Sí", puntos: 0 },
      { value: "2", label: "No", puntos: 2 },
    ] },
    { id: "E", texto: "Problemas neuropsicológicos", opciones: [
      { value: "0", label: "Demencia o depresión grave", puntos: 0 },
      { value: "1", label: "Demencia leve", puntos: 1 },
      { value: "2", label: "Sin problemas psicológicos", puntos: 2 },
    ] },
    { id: "F", texto: "Circunferencia de la pantorrilla (CP, en cm)", opciones: [
      { value: "0", label: "CP menor a 31", puntos: 0 },
      { value: "3", label: "CP de 31 o más", puntos: 3 },
    ] },
  ],
  puntuar: (r) => {
    if (MNA_SF.items.some((i) => !r[i.id])) return null;
    const p = MNA_SF.items.reduce((s, i) => s + (i.opciones.find((o) => o.value === r[i.id])?.puntos ?? 0), 0);
    const resultado = p >= 12 ? "Estado nutricional normal." : p >= 8 ? "Riesgo de desnutrición." : "Desnutrición.";
    return { puntaje: p, resultado, alerta: p < 12 };
  },
};

export const INSTRUMENTOS: Record<InstrumentoId, Instrumento> = { iqcode16: IQCODE, lawton: LAWTON, gds15: GDS15, cdr: CDR, gds_fast: GDS_FAST, mna_sf: MNA_SF };
// Nutrición: cada 3 meses si hay riesgo (pendientes_nutricion).
export const DE_NUTRICION: InstrumentoId[] = ["mna_sf"];
// La valoración de base y de control (cada 6 meses).
export const BASICOS: InstrumentoId[] = ["iqcode16", "lawton", "gds15"];
export const DE_ETAPA: InstrumentoId[] = ["cdr", "gds_fast"];
export const MESES_CONTROL = 6;

// Cómo cambió respecto a la anterior del mismo instrumento. En IQCODE y GDS
// más es peor; en Lawton, menos es peor.
export function tendencia(id: InstrumentoId, antes: number, ahora: number): "mejor" | "igual" | "peor" {
  const umbral = id === "iqcode16" ? 0.15 : id === "gds15" ? 2 : 1;
  const d = ahora - antes;
  if (Math.abs(d) < umbral) return "igual";
  const peor = id === "lawton" || id === "mna_sf" ? d < 0 : d > 0;
  return peor ? "peor" : "mejor";
}

export const formatoPuntaje = (id: InstrumentoId, p: number) =>
  id === "iqcode16" ? p.toFixed(2).replace(".", ",") : id === "lawton" ? `${p}/8` : id === "gds15" ? `${p}/15` : id === "mna_sf" ? `${p}/14` : String(p).replace(".", ",");
