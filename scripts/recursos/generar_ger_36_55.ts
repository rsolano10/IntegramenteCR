// Genera la migración de GER-036 a GER-055 (videos 31 a 50).
//
//   npx tsx scripts/recursos/generar_ger_36_55.ts <carpeta de .vtt> <función.sql> > supabase/migrations/20270106000000_recursos_ger_36_55.sql
//
// Estos videos no traen documento clínico: la ficha sale de la sesión guiada
// (guiones/gerontogimnasia3.ts) más la tabla de abajo, y lo que dice el video
// queda en las notas internas. Todo entra «En revisión». Al volver a correrla
// no toca `estado_clinico`, para no deshacer una aprobación.
import { readFileSync } from "node:fs";
import { GERONTOGIMNASIA_3 } from "../../src/lib/sesiones/guiones/gerontogimnasia3";

const [, , carpetaVtt, archivoFuncion] = process.argv;

interface Extra {
  titulo: string;
  dosis: string;
  porQue: string;
  areas: string[];
  objetivo: string;
  etapas?: string[];
  rutas?: string[];
  // Dónde la versión para la casa se aparta del video.
  difiere?: string;
  duracion?: [number, number];
}

const HASTA_LEVE = ["preventivo", "dcl", "leve"];
const HASTA_MODERADA = [...HASTA_LEVE, "moderada"];
const VERDE = ["verde"];
const VERDE_AMARILLA = ["verde", "amarillo"];

const EXTRAS: Record<string, Extra> = {
  "GER-036": { titulo: "Pasos a colores", dosis: "Hacé 4 recorridos, con descansos.", porQue: "Practica escuchar una pista, decidir y moverse hacia un lugar, como al buscar algo en la casa.", areas: ["Marcha y coordinación"], objetivo: "Levantarse y sentarse, marcha dirigida, comprensión de una pista y selección de un color.", difiere: "El video pide tocar el cono con la mano, agachándose; en casa, con el pie." },
  "GER-037": { titulo: "De menor a mayor", dosis: "Hacé de 2 a 4 rondas.", porQue: "Practica comparar tamaños y ordenar, como al acomodar las compras.", areas: ["Coordinación y destreza manual"], objetivo: "Percepción visoespacial, comparación de tamaños, seriación y alcance sentado.", etapas: HASTA_MODERADA },
  "GER-038": { titulo: "Memoria al tacto", dosis: "Usá de 3 a 5 objetos, de a uno.", porQue: "Practica reconocer cosas con las manos, como al buscar las llaves en un bolso.", areas: ["Coordinación y destreza manual"], objetivo: "Discriminación táctil, denominación y memoria de la relación entre un objeto y su color.", difiere: "El video usa una venda; en casa, ojos cerrados o las manos debajo de un paño." },
  "GER-039": { titulo: "Apuntá al color", dosis: "Hacé 4 secuencias, sin apuro.", porQue: "Practica calcular la distancia y medir la fuerza, como al servir un vaso.", areas: ["Coordinación y destreza manual"], objetivo: "Coordinación ojo-mano, control del tronco sentado, precisión y selección de un color.", etapas: HASTA_MODERADA },
  "GER-040": { titulo: "Manos en acción", dosis: "Hacé 4 secuencias, de 2 a 5 colores.", porQue: "Practica recordar una indicación mientras se hace, como al seguir una receta.", areas: ["Coordinación y destreza manual"], objetivo: "Memoria de trabajo, lateralidad, secuenciación y alcance de brazos." },
  "GER-041": { titulo: "Rebotes con palabras", dosis: "Hacé 2 series de 6 a 8 lanzamientos.", porQue: "Practica que las dos manos trabajen juntas mientras los ojos siguen la pelota.", areas: ["Coordinación y destreza manual"], objetivo: "Coordinación bilateral y ojo-mano, estabilidad de pie y, con el reto, fluidez verbal." },
  "GER-042": { titulo: "Un paso más", dosis: "Hacé 2 series de 4 a 6 veces.", porQue: "Practica levantarse, avanzar, usar las manos y volver a sentarse, todo seguido.", areas: ["Marcha y coordinación"], objetivo: "Levantarse y sentarse, transferencia del peso, coordinación ojo-mano y, con el reto, cálculo simple.", rutas: VERDE, difiere: "El video sube a un escalón (step) sin apoyo; en casa, una marca en el suelo." },
  "GER-043": { titulo: "Equilibrio en movimiento", dosis: "De pie, 3 o 4 vueltas. Sentado, de 4 a 6 giros.", porQue: "Practica llevar algo en las manos mientras se camina, como un plato a la mesa.", areas: ["Marcha y coordinación"], objetivo: "Marcha con transporte de un objeto, control postural, giro y conteo en voz alta." },
  "GER-044": { titulo: "Pasos con fuerza", dosis: "Hacé 2 series de 4 a 6 recorridos cortos.", porQue: "Practica moverse y seguir una indicación al mismo tiempo.", areas: ["Marcha y coordinación"], objetivo: "Marcha, lateralidad, respuesta a una indicación y coordinación de brazos y piernas. En consulta, marcha contra resistencia leve.", rutas: VERDE, difiere: "El video usa una banda de resistencia en la cintura (la sostiene el terapeuta) y pesas; en casa, sin banda y sin pesas." },
  "GER-045": { titulo: "Remá y avanzá", dosis: "Hacé 3 series de 20 a 30 segundos.", porQue: "Practica coordinar los brazos y las piernas, como al caminar.", areas: ["Marcha y coordinación"], objetivo: "Coordinación de brazos y piernas, movimiento alternado y ritmo de la marcha.", etapas: HASTA_MODERADA },
  "GER-046": { titulo: "Superá los obstáculos", dosis: "Hacé de 4 a 6 recorridos, con alguien al lado.", porQue: "Practica levantar bien los pies y planear el paso, como en un umbral o una alfombra.", areas: ["Equilibrio y coordinación"], objetivo: "Elevación del pie, apoyo en una pierna, planificación motora y lateralidad.", rutas: VERDE },
  "GER-047": { titulo: "Levantá la pierna en el balón terapéutico", dosis: "Hacé 2 series de 5 veces con cada pierna, sosteniendo 3 segundos.", porQue: "Practica el control de la espalda y de las piernas, que se usan al levantarse de una silla.", areas: ["Fuerza y movilidad"], objetivo: "Extensión de rodilla sostenida, control del tronco sentado y orientación corporal.", difiere: "El video se hace sobre un balón terapéutico; en casa, en una silla firme, salvo indicación del equipo." },
  "GER-048": { titulo: "Recogé y colocá", dosis: "Hacé de 4 a 6 veces hacia cada lado.", porQue: "Practica tomar y acomodar cosas, como al ordenar la casa.", areas: ["Equilibrio y coordinación"], objetivo: "Alcance, transferencia del peso, coordinación ojo-mano y planificación.", difiere: "El video tiene los conos en el suelo; en casa se empieza con todo sobre una mesa o dos sillas." },
  "GER-049": { titulo: "Pasos en diagonal", dosis: "Hacé 2 series de 5 a 8 pasos hacia cada lado.", porQue: "Practica cambiar de dirección con calma, como al moverse en la cocina.", areas: ["Marcha y coordinación"], objetivo: "Paso en diagonal, cambio de dirección, transferencia del peso y atención.", rutas: VERDE },
  "GER-050": { titulo: "Texturas bajo tus pies", dosis: "Hacé 3 o 4 rondas por las tres texturas.", porQue: "Practica poner atención a lo que sienten los pies y recordarlo.", areas: ["Equilibrio y coordinación"], objetivo: "Discriminación táctil en los pies, memoria asociativa (textura con número o color) y estabilidad de pie.", difiere: "El video propone vendar los ojos para aumentar la dificultad; en casa, nunca de pie con los ojos vendados." },
  "GER-051": { titulo: "¿Cuál pesa más?", dosis: "Hacé de 2 a 4 rondas.", porQue: "Practica calcular cuánta fuerza hace falta para levantar cada cosa.", areas: ["Coordinación y destreza manual"], objetivo: "Percepción del peso, comparación y seriación.", etapas: HASTA_MODERADA, difiere: "El video usa pesas de gimnasio (una de 4 kg); en casa, botellas pequeñas con distinta cantidad de agua." },
  "GER-052": { titulo: "Celebrá la vida en movimiento", dosis: "De pie, 2 veces con cada pie. Sentado, 3 veces. Hasta 10 segundos.", porQue: "Es una forma distinta de celebrar un cumpleaños: con movimiento y contando juntos.", areas: ["Equilibrio y coordinación"], objetivo: "Apoyo en un pie con las dos manos sostenidas; sentado, elevación de rodillas y control del tronco.", difiere: "El video lo hace en puntillas sobre un pie; en casa, con el pie entero en el suelo." },
  "GER-053": { titulo: "Navidad entre renos y regalos", dosis: "Hacé 2 series de 4 a 6 lanzamientos.", porQue: "Junta el movimiento, los recuerdos y un rato en familia en Navidad.", areas: ["Coordinación y destreza manual"], objetivo: "Coordinación ojo-mano, atención, memoria de una lista corta y participación en familia." },
  "GER-054": { titulo: "Gol con precisión", dosis: "Hacé 2 series de 4 a 6 tiros con cada pie.", porQue: "Practica medir la fuerza y la dirección del pie.", areas: ["Equilibrio y coordinación"], objetivo: "Apoyo en una pierna, coordinación ojo-pie, lateralidad y control de la fuerza.", rutas: VERDE, difiere: "El video patea sin apoyo; en casa, con una mano en un apoyo firme." },
  "GER-055": { titulo: "Aros de colores", dosis: "Hacé 4 rondas de tres aros.", porQue: "Practica apuntar y relacionar cada aro con su color.", areas: ["Coordinación y destreza manual"], objetivo: "Coordinación ojo-mano, precisión, correspondencia de colores y alcance.", etapas: HASTA_MODERADA },
};

const q = (s: string) => {
  if (s.includes("$c$")) throw new Error("delimitador");
  return `$c$${s}$c$`;
};
const arr = (xs: string[]) => `array[${xs.map(q).join(", ")}]::text[]`;
const textoVtt = (codigo: string) =>
  readFileSync(`${carpetaVtt}/${codigo.toLowerCase()}.vtt`, "utf8")
    .split("\n\n")
    .slice(1)
    .map((b) => b.split("\n").slice(2).join(" ").trim())
    .filter(Boolean)
    .join(" ");

const PUBLICAS = ["titulo", "detalle", "modulo", "tipo", "media_kind", "storage_path", "poster_path", "duracion", "duracion_min", "duracion_max", "materiales", "actividad", "por_que", "adaptacion", "reto_cognitivo", "ten_en_cuenta", "niveles_cognitivos", "niveles_motores", "permite_doble_tarea", "orden", "activo"];
const INTERNAS = ["objetivo", "areas_trabajo", "reglas", "etiquetas", "video_notas", "pendientes"];

const out: string[] = [
  "-- GER-036 a GER-055: los videos 31 a 50 de gerontogimnasia.",
  "-- Generada con scripts/recursos/generar_ger_36_55.ts. No editar a mano.",
  "-- El video N es GER-(N+5): GER-031 a GER-035 ya son los juegos con cámara.",
  "-- Sin documento clínico: contenido tomado de los videos, «En revisión».",
  "",
];
for (const g of GERONTOGIMNASIA_3) {
  const x = EXTRAS[g.codigo];
  const n = Number(g.codigo.slice(4));
  const preparar = g.escenas.find((e) => e.tipo === "preparar");
  const pasos = g.escenas.find((e) => e.tipo === "pasos");
  const retoE = g.escenas.find((e) => e.tipo === "reto");
  if (!x || preparar?.tipo !== "preparar" || pasos?.tipo !== "pasos") throw new Error(g.codigo);
  const [min, max] = x.duracion ?? [3, 5];
  const soloDe = (si?: { es: string[] }) => (!si ? "" : si.es[0] === "pie" ? "De pie: " : "Sentado: ");
  const reto = retoE?.tipo === "reto" ? (retoE.categorias ? `Si ya domina el movimiento, que diga una palabra ${retoE.cada}: ${retoE.categorias.map((c) => c.texto.toLowerCase().replace("nombres con m", "nombres con M").replace("nombres con a", "nombres con A")).join(" o ")}.` : `Si ya domina el movimiento, decile un número ${retoE.cada} y que responda cuánto da al sumarle tres.`) : null;
  const pub: Record<string, string> = {
    titulo: q(x.titulo),
    detalle: q(g.frase),
    modulo: "'gerontogimnasia'::resource_modulo",
    tipo: "'ejercicio'::task_tipo",
    media_kind: "'video'",
    storage_path: q(`gerontogimnasia/${g.codigo.toLowerCase()}.mp4`),
    poster_path: q(`gerontogimnasia/${g.codigo.toLowerCase()}-poster.jpg`),
    duracion: q(`${min} a ${max} min`),
    duracion_min: String(min),
    duracion_max: String(max),
    materiales: q(preparar.items.map((i) => `${i.texto}.`).join("\n")),
    actividad: q([x.dosis, ...pasos.pasos.map((p) => soloDe(p.si) + p.texto)].map((t) => `• ${t}`).join("\n")),
    por_que: q(x.porQue),
    adaptacion: q(`Para hacerlo más sencillo: ${g.ayuda.slice(1).join(" ")}`),
    reto_cognitivo: reto ? q(reto) : "null",
    ten_en_cuenta: q(`${g.cuidado} Detené el ejercicio si hay dolor, mareo o inestabilidad.`),
    niveles_cognitivos: arr(x.etapas ?? HASTA_LEVE),
    niveles_motores: arr(x.rutas ?? VERDE_AMARILLA),
    permite_doble_tarea: String(!!reto),
    orden: String(n),
    activo: "true",
  };
  const pendientes = [
    "- El video no traía guion ni documento clínico: el equipo tiene que revisar la ficha, las cantidades, las etapas y las rutas antes de aprobarla.",
    "- Falta la fuente científica.",
    ...(x.difiere ? [`- Diferencia con el video: ${x.difiere}`] : []),
    ...(n === 53 ? ["- El video habla de «la lista que te compartimos»: los nombres de los renos son una propuesta, falta confirmarlos.", "- De temporada: asignarla solo en Navidad."] : []),
    ...(n === 52 ? ["- De ocasión: asignarla para un cumpleaños."] : []),
  ].join("\n");
  const int: Record<string, string> = {
    objetivo: q(x.objetivo),
    areas_trabajo: arr(x.areas),
    reglas: q(`Propuesta por revisar. Rutas: ${(x.rutas ?? VERDE_AMARILLA).join(" y ")}. No indicada en ruta roja sin valoración del equipo.`),
    etiquetas: arr([`Video ${n - 5}`]),
    video_notas: q(`Texto del video: ${textoVtt(g.codigo)}`),
    pendientes: q(pendientes),
  };
  out.push(
    `-- Video ${n - 5} → ${g.codigo} · ${x.titulo}`,
    `insert into public.media_resources (codigo, ${PUBLICAS.join(", ")}, estado_clinico)`,
    `values (${q(g.codigo)}, ${PUBLICAS.map((c) => pub[c]).join(", ")}, 'en_revision')`,
    `on conflict (codigo) do update set ${PUBLICAS.map((c) => `${c} = excluded.${c}`).join(", ")}, updated_at = now();`,
    `insert into public.media_resources_interno (resource_id, ${INTERNAS.join(", ")})`,
    `select id, ${INTERNAS.map((c) => int[c]).join(", ")} from public.media_resources where codigo = ${q(g.codigo)}`,
    `on conflict (resource_id) do update set ${INTERNAS.map((c) => `${c} = excluded.${c}`).join(", ")}, updated_at = now();`,
    "",
  );
}

out.push("-- Un ejercicio de gerontogimnasia en revisión no se sugiere solo (igual que vida diaria).", readFileSync(archivoFuncion, "utf8").trim() + ";");
console.log(out.join("\n"));
