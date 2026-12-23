import type { Guion, Item } from "../tipos";
import type { NombreIcono } from "../iconos";

// Vida diaria (VID-001 a VID-010), terapia ocupacional: tareas de verdad
// (vestirse, alistar el baño, lavar los platos), en pasos cortos y con tres
// niveles de ayuda. La idea es hacer con la persona, no por ella.
//
// Los pasos van en infinitivo: sirven igual para la familia y para quien los
// hace por su cuenta. Lo demás se escribe para la familia y pasa a la voz
// de la persona en singular.ts (por eso `juntos` tiene siempre la misma
// forma: «Vos … Que haga todo lo demás.»).
//
// En revisión: las aprueba Terapia Ocupacional en la Biblioteca. Hasta
// entonces no se sugieren a las familias (actividades_sugeridas).

interface Tarea {
  codigo: string;
  frase: string;
  icono: NombreIcono;
  duracion: string;
  invitacion: string;
  cuidado?: string;
  cuidados?: Item[];
  tener: Item[];
  /** Con ayuda de verdad: qué hace la familia. */
  juntos: string;
  pasos: [titulo: string, texto: string, icono: NombreIcono][];
  ayuda: string[];
  cierre: string;
}

function tarea(x: Tarea): Guion {
  return {
    codigo: x.codigo,
    revisado: false,
    frase: x.frase,
    icono: x.icono,
    etiquetas: [x.duracion, "Vida diaria", "Paso a paso"],
    invitacion: x.invitacion,
    ...(x.cuidado ? { cuidado: x.cuidado } : {}),
    mapa: {
      antes: { momento: "vos", texto: "Dejás todo a mano y elegís cuánta ayuda dar hoy." },
      durante: { momento: "pantalla", texto: "Siguen los pasos de la pantalla, a su ritmo." },
      despues: { momento: "pantalla", texto: "Marcan cómo salió, con un toque, y cuánta ayuda hizo falta." },
    },
    ayuda: x.ayuda,
    ayudaPorEtapa: {
      preventivo: "Que decida el orden y la forma de hacerlo.",
      dcl: "Dejá los pasos a la vista, por si pierde el hilo.",
      leve: "Decile un paso a la vez y esperá a que termine.",
      moderada: "Mostrale el paso con tus manos y dale una sola cosa a la vez.",
    },
    escenas: [
      ...(x.cuidados ? [{ tipo: "cuidados" as const, parte: "antes" as const, momento: "vos" as const, titulo: "Primero, la seguridad", items: x.cuidados }] : []),
      {
        tipo: "antes",
        parte: "antes",
        momento: "vos",
        titulo: "Antes de empezar",
        items: x.tener,
        aMano: true,
        consejo: { icono: "reloj", texto: "Sin apuro: elegí un rato tranquilo." },
        telefono: "Dejalo a la vista: los pasos van todos en una pantalla.",
      },
      {
        tipo: "elegir",
        parte: "antes",
        momento: "vos",
        clave: "nivel_ayuda",
        titulo: "¿Cuánta ayuda necesita hoy?",
        nota: "Empezá por la menor ayuda posible. Siempre pueden cambiar.",
        opciones: [
          { id: "sin_ayuda", texto: "Lo hace sin ayuda", icono: "bien" },
          { id: "recordar", texto: "Recordarle los pasos", icono: "conversar" },
          { id: "juntos", texto: "Hacerlo juntos", icono: "mano" },
        ],
      },
      { tipo: "consigna", parte: "antes", momento: "vos", titulo: "Cómo hacerlo hoy", icono: "bien", texto: "Quedate cerca, sin intervenir. Terminar despacio también es hacerlo.", si: { clave: "nivel_ayuda", es: ["sin_ayuda"] } },
      { tipo: "consigna", parte: "antes", momento: "vos", titulo: "Cómo hacerlo hoy", icono: "conversar", texto: "Decile un paso a la vez, con pocas palabras. Esperá antes de repetir.", si: { clave: "nivel_ayuda", es: ["recordar"] } },
      { tipo: "consigna", parte: "antes", momento: "vos", titulo: "Cómo hacerlo hoy", icono: "mano", texto: x.juntos, si: { clave: "nivel_ayuda", es: ["juntos"] } },
      { tipo: "pasos", parte: "durante", momento: "pantalla", titulo: "Paso a paso", pasos: x.pasos.map(([titulo, texto, icono]) => ({ titulo, texto, icono })) },
      { tipo: "cierre", parte: "despues", texto: x.cierre },
    ],
  };
}

const vid001 = tarea({
  codigo: "VID-001",
  frase: "Elegir la ropa de hoy según el clima y los planes del día.",
  icono: "ropa",
  duracion: "5 a 10 minutos",
  invitacion: "¿Qué te gustaría ponerte hoy?",
  tener: [
    { icono: "ropa", texto: "Dos o tres mudadas limpias" },
    { icono: "luz", texto: "Buena luz en el cuarto" },
  ],
  juntos: "Vos mostrás dos opciones, una en cada mano. Que haga todo lo demás.",
  pasos: [
    ["Mirar el día", "Asomarse a la ventana y pensar qué hay que hacer hoy.", "sol"],
    ["Ver las opciones", "Poner dos o tres mudadas sobre la cama, separadas.", "ropa"],
    ["Elegir", "Escoger la parte de arriba, la de abajo y los zapatos.", "senalar"],
    ["Dejarla en orden", "Acomodar la ropa en el orden en que se pone, con la interior arriba.", "lista"],
  ],
  ayuda: ["Si cuesta decidir, ofrecé solo dos opciones.", "Respetá lo que elija, aunque no combine."],
  cierre: "Elegir la propia ropa también es decidir sobre el día.",
});

const vid002 = tarea({
  codigo: "VID-002",
  frase: "Vestirse con calma, en orden y con apoyo firme.",
  icono: "ropa",
  duracion: "10 a 20 minutos",
  invitacion: "¿Nos alistamos para el día?",
  cuidado: "Para meter las piernas en la ropa, siempre en una silla firme. De pie, con apoyo.",
  cuidados: [
    { icono: "silla", texto: "Una silla firme, con brazos si es posible, y los pies en el piso." },
    { icono: "mareo", texto: "Si hay mareo o dolor, parar y descansar." },
  ],
  tener: [
    { icono: "ropa", texto: "La ropa, en el orden en que se pone" },
    { icono: "silla", texto: "Una silla firme" },
    { icono: "zapato", texto: "Zapatos cerrados, con suela que no resbale" },
  ],
  juntos: "Vos ayudás con botones, cierres y medias. Que haga todo lo demás.",
  pasos: [
    ["Sentarse", "Usar la silla firme, con los dos pies en el piso.", "silla"],
    ["La parte de arriba", "Meter primero el brazo que más cuesta y después el otro.", "ropa"],
    ["La parte de abajo", "Pasar los pies, empezando por el lado que más cuesta, y subir la ropa hasta las rodillas.", "figura-inclinada"],
    ["Pararse con apoyo", "Agarrarse de algo firme para ponerse de pie y terminar de subir la ropa.", "apoyo"],
    ["Medias y zapatos", "Volver a la silla para ponerse las medias y los zapatos cerrados.", "zapato"],
  ],
  ayuda: ["La ropa floja, con elástico o velcro, es más fácil de poner.", "Si se cansa, hagan una pausa después de la parte de arriba."],
  cierre: "Vestirse sin apuro también mantiene la autonomía.",
});

const vid003 = tarea({
  codigo: "VID-003",
  frase: "Dejar el baño listo y seguro antes de bañarse.",
  icono: "lavar",
  duracion: "5 a 10 minutos",
  invitacion: "¿Alistamos juntos el baño?",
  cuidado: "El piso, seco, y el agua, tibia. El paño y el lavatorio no sirven de apoyo.",
  cuidados: [
    { icono: "suelo", texto: "Secar el piso antes de entrar y usar alfombra antideslizante." },
    { icono: "apoyo", texto: "Apoyarse en una agarradera fija, nunca en el paño ni en el lavatorio." },
    { icono: "mareo", texto: "Con mareo o debilidad, dejar el baño para otro momento." },
  ],
  tener: [
    { icono: "lavar", texto: "Jabón y champú" },
    { icono: "manta", texto: "Un paño grande" },
    { icono: "ropa", texto: "La ropa limpia" },
    { icono: "suelo", texto: "Alfombra antideslizante" },
  ],
  juntos: "Vos secás el piso y probás el agua. Que haga todo lo demás.",
  pasos: [
    ["Despejar y dar luz", "Prender la luz y quitar del piso lo que estorbe.", "luz"],
    ["Asegurar el piso", "Poner la alfombra antideslizante y revisar que no se mueva.", "suelo"],
    ["Dejar todo a mano", "Acomodar jabón, paño y ropa a la altura del pecho, para no agacharse.", "manta"],
    ["Probar el agua", "Abrir primero la fría y después la caliente. Probarla con la mano: tibia.", "mano"],
    ["Empezar sin prisa", "Desvestirse en una silla firme y entrar a la ducha con apoyo.", "silla"],
  ],
  ayuda: ["Una silla de baño y una ducha de teléfono hacen el baño más seguro.", "Cubrile los hombros con el paño: da calor y cuida su intimidad."],
  cierre: "Un baño bien alistado es un baño más seguro.",
});

const vid004 = tarea({
  codigo: "VID-004",
  frase: "Dientes, cara y peinado, de a uno y frente al espejo.",
  icono: "peine",
  duracion: "10 minutos",
  invitacion: "¿Nos arreglamos frente al espejo?",
  tener: [
    { icono: "lavar", texto: "Cepillo de dientes y pasta" },
    { icono: "manta", texto: "Un paño pequeño" },
    { icono: "peine", texto: "Un peine o cepillo" },
    { icono: "silla", texto: "Una silla firme, por si se cansa" },
  ],
  juntos: "Vos ponés la pasta y alcanzás cada cosa. Que haga todo lo demás.",
  pasos: [
    ["Los dientes", "Poner la pasta, cepillar arriba y abajo, y enjuagarse.", "lavar"],
    ["La cara", "Mojar el paño con agua tibia y pasarlo por la cara y el cuello.", "manta"],
    ["El pelo", "Peinarse mirando el espejo, primero un lado y después el otro.", "peine"],
    ["El toque final", "Ponerse crema, perfume o lo que use siempre.", "flor"],
  ],
  ayuda: ["Dejá a la vista solo lo que se usa en cada paso.", "Si usa dentadura, limpiala aparte y revisá que quede cómoda."],
  cierre: "Verse bien en el espejo también anima el día.",
});

const vid005 = tarea({
  codigo: "VID-005",
  frase: "Lavar, enjuagar y secar unos platos después de comer.",
  icono: "plato",
  duracion: "10 a 15 minutos",
  invitacion: "¿Me ayudás con los platos?",
  cuidado: "Cuchillos y vidrios, aparte. El piso, siempre seco.",
  tener: [
    { icono: "plato", texto: "Pocos platos y vasos que no se quiebren" },
    { icono: "lavar", texto: "Jabón y esponja" },
    { icono: "manta", texto: "Un limpión seco" },
  ],
  juntos: "Vos lavás y le pasás cada plato. Que haga todo lo demás.",
  pasos: [
    ["Separar", "Apartar los cuchillos y lo que se quiebra. Botar los restos.", "cajas"],
    ["Enjabonar", "Pasar la esponja con jabón, un plato a la vez.", "lavar"],
    ["Enjuagar", "Usar agua tibia y dejar cada plato en el escurridor.", "plato"],
    ["Secar y guardar", "Secar con el limpión y guardar en un lugar que se alcance sin estirarse.", "manta"],
  ],
  ayuda: ["Si se cansa de pie, puede secar los platos en la mesa.", "Una alfombra antideslizante frente al fregadero ayuda a no resbalar."],
  cierre: "Colaborar en la casa hace sentir útil y parte de la familia.",
});

const vid006 = tarea({
  codigo: "VID-006",
  frase: "Separar, doblar y guardar la ropa limpia, en la mesa.",
  icono: "ropa",
  duracion: "10 a 15 minutos",
  invitacion: "¿Doblamos la ropa limpia?",
  tener: [
    { icono: "ropa", texto: "Ocho a diez prendas limpias" },
    { icono: "mesa", texto: "Una mesa despejada y una silla" },
  ],
  juntos: "Vos doblás una prenda para mostrar cómo. Que haga todo lo demás.",
  pasos: [
    ["Separar", "Hacer montones: camisas, medias, paños.", "cajas"],
    ["Buscar pares", "Juntar cada media con la que le corresponde.", "senalar"],
    ["Doblar", "Estirar la prenda en la mesa y doblarla con las dos manos.", "ropa"],
    ["Guardar", "Llevar pocos montones a la vez y ponerlos en su lugar.", "casa"],
  ],
  ayuda: ["Empezá por lo más fácil: paños y limpiones.", "Si no queda perfecto, no lo vuelvas a doblar enfrente."],
  cierre: "La ropa quedó lista, y las manos hicieron ejercicio.",
});

const vid007 = tarea({
  codigo: "VID-007",
  frase: "Regar y cuidar unas plantas, en la mesa o en el jardín.",
  icono: "flor",
  duracion: "10 a 15 minutos",
  invitacion: "¿Vemos cómo están las plantas?",
  cuidado: "Con las matas a la altura de la mesa, para no agacharse. Sin levantar macetas pesadas.",
  tener: [
    { icono: "flor", texto: "Dos o tres matas" },
    { icono: "jarra", texto: "Una regadera o jarra pequeña, a medio llenar" },
    { icono: "sombrero", texto: "Sombrero, si van a salir al sol" },
  ],
  juntos: "Vos cargás el agua y las macetas. Que haga todo lo demás.",
  pasos: [
    ["Mirar", "Ver cómo están las hojas y si salió algo nuevo.", "lupa"],
    ["Tocar la tierra", "Meter un dedo: si está seca, le falta agua.", "mano"],
    ["Regar", "Echar poca agua, despacio, en cada mata.", "jarra"],
    ["Limpiar", "Quitar las hojas secas con los dedos.", "hoja"],
    ["Cerrar", "Secar el agua que haya caído al piso y lavarse las manos.", "lavar"],
  ],
  ayuda: ["Marcá en el calendario los días de riego.", "Hablen de las plantas que había en su casa de antes."],
  cierre: "Cuidar algo vivo da un motivo para volver mañana.",
});

const vid008 = tarea({
  codigo: "VID-008",
  frase: "Preparar una merienda sencilla, sin usar la cocina.",
  icono: "bandeja",
  duracion: "10 a 15 minutos",
  invitacion: "¿Preparamos algo para la merienda?",
  cuidado: "Sin fuego y sin cuchillos de filo. Solo alimentos que ya coma sin problema.",
  cuidados: [
    { icono: "plato", texto: "Usar alimentos que ya coma bien y que no le den alergia." },
    { icono: "cuchara", texto: "Si le cuesta tragar, consultar con el equipo antes de hacerla." },
  ],
  tener: [
    { icono: "pan", texto: "Pan o galletas" },
    { icono: "queso", texto: "Algo para untar o acompañar" },
    { icono: "fruta", texto: "Una fruta suave" },
    { icono: "plato", texto: "Un plato, una servilleta y un cuchillo sin filo" },
  ],
  juntos: "Vos abrís los empaques y cortás. Que haga todo lo demás.",
  pasos: [
    ["Lavarse las manos", "Con agua y jabón, y secarlas bien.", "lavar"],
    ["Sacar todo", "Poner en la mesa solo lo que se va a usar.", "mesa"],
    ["Preparar", "Untar el pan o partir la fruta suave, con calma.", "pan"],
    ["Servir", "Acomodar el plato con su servilleta y algo de tomar.", "bandeja"],
    ["Guardar", "Devolver cada cosa a su lugar y limpiar la mesa.", "manta"],
  ],
  ayuda: ["Dejá las cosas en la mesa en el orden en que se usan.", "Coman juntos lo que preparó: es la mejor parte."],
  cierre: "Preparar algo con las propias manos sabe mejor.",
});

const vid009 = tarea({
  codigo: "VID-009",
  frase: "Hacer la lista, buscar las cosas y guardar las compras.",
  icono: "mercado",
  duracion: "15 a 30 minutos",
  invitacion: "¿Qué nos hace falta en la casa?",
  tener: [
    { icono: "libreta", texto: "Papel y lápiz" },
    { icono: "bolso", texto: "Una bolsa liviana" },
    { icono: "plata", texto: "La plata que van a usar" },
    { icono: "lentes", texto: "Los lentes, si usa" },
  ],
  juntos: "Vos llevás la lista y vas leyendo. Que haga todo lo demás.",
  pasos: [
    ["Revisar", "Abrir la alacena y la refrigeradora, y ver qué falta.", "lupa"],
    ["Anotar", "Escribir de tres a seis cosas, con letra grande.", "lapiz"],
    ["Buscar", "En la pulpería o el súper, encontrar cada cosa y tacharla.", "mercado"],
    ["Pagar", "Contar la plata con calma y revisar el vuelto.", "plata"],
    ["Guardar", "En la casa, poner cada cosa en su lugar: primero lo frío.", "casa"],
  ],
  ayuda: ["Vayan a una hora con poca gente.", "Si hoy no salen, hagan la lista y guarden juntos las compras."],
  cierre: "Hacer los mandados mantiene la memoria y las piernas en uso.",
});

const vid010 = tarea({
  codigo: "VID-010",
  frase: "Ordenar un rincón de la casa y dejar el paso libre.",
  icono: "casa",
  duracion: "10 a 15 minutos",
  invitacion: "¿Ordenamos juntos este rincón?",
  cuidado: "Sin subirse a sillas ni bancos y sin levantar cosas pesadas.",
  tener: [
    { icono: "cajas", texto: "Dos cajas o bolsas" },
    { icono: "luz", texto: "Buena luz" },
  ],
  juntos: "Vos movés lo pesado y lo que está en el piso. Que haga todo lo demás.",
  pasos: [
    ["Elegir un lugar", "Un rincón pequeño: una mesa, una gaveta o un pasillo.", "senalar"],
    ["Despejar el paso", "Quitar del camino alfombras sueltas, cables y objetos.", "suelo"],
    ["Decidir", "Separar en tres: lo que queda, lo que se guarda y lo que se va.", "cajas"],
    ["Poner en su lugar", "Dejar lo de todos los días entre la cintura y los hombros.", "casa"],
    ["Probar el camino", "Caminar por ahí y ver que haya luz y espacio.", "figura-camina"],
  ],
  ayuda: ["Preguntale antes de botar algo suyo.", "Un solo rincón por día alcanza."],
  cierre: "Una casa con el paso libre es una casa más segura.",
});

export const VIDA_DIARIA: Guion[] = [vid001, vid002, vid003, vid004, vid005, vid006, vid007, vid008, vid009, vid010];
