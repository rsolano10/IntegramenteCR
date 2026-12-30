import type { Categoria, Escena, Guion, Item } from "../tipos";
import { acompanante, apoyoFirme, calzado, CAT, ejercicio, respirar, reto, sillaFirme, sillaRespaldo, suelo } from "./gerontogimnasia2";

// Gerontogimnasia 36 a 55: los videos 31 a 50 (el video N es GER-(N+5),
// porque GER-031 a GER-035 son los juegos con cámara). No hay documento
// clínico de estos videos: los textos salen de lo que se ve y se dice en
// cada uno, con las cantidades y los cuidados de los anteriores. Los recursos
// están «En revisión» hasta que el equipo los apruebe.
// Donde el video usa equipo o ayuda de un terapeuta (banda, pesas, balón,
// puntillas, ojos vendados), acá va la forma de hacerlo en casa.

const forma = (nota: string): Escena => ({
  tipo: "elegir",
  clave: "forma",
  titulo: "¿Cómo lo hacen hoy?",
  nota,
  opciones: [
    { id: "pie", texto: "De pie", icono: "figura-de-pie" },
    { id: "sentado", texto: "Sentado", icono: "figura-sentada" },
  ],
});
const pie = { clave: "forma", es: ["pie"] };
const sentado = { clave: "forma", es: ["sentado"] };

const NOMBRES_M: Categoria = { id: "nombres-m", texto: "Nombres con M", icono: "conversar", ejemplos: ["María", "Manuel", "Marta", "Mario", "Miguel", "Mercedes", "Marcos"] };
const NOMBRES_A: Categoria = { id: "nombres-a", texto: "Nombres con A", icono: "conversar", ejemplos: ["Ana", "Antonio", "Alicia", "Alberto", "Andrea", "Arturo", "Amalia"] };
const espacioPared: Item = { icono: "suelo", texto: "Una pared libre, sin cuadros ni adornos cerca" };

export const ger036 = ejercicio({
  codigo: "GER-036",
  frase: "Levantarse y caminar hasta el color que dice la pista.",
  icono: "cono",
  etiquetas: ["4 recorridos", "Dos colores", "De pie o sentado"],
  cuidado: "Si se marea al levantarse, háganlo sentado. Conos bajos y a la vista, nunca en el paso.",
  ayuda: ["Decí el color directamente («el amarillo») y señalalo.", "Usen un solo cono y, cuando salga bien, sumen el otro."],
  antes: [forma("Si se ha caído o camina con ayuda, sentado.")],
  preparar: [sillaFirme, { icono: "cono", texto: "Dos conos o marcas: uno amarillo y uno azul" }, suelo, calzado],
  consignas: [
    { titulo: "Levantarse", texto: "Levantate despacio y quedate firme un momento.", icono: "figura-de-pie", si: pie },
    { titulo: "Ir al color", texto: "Caminá hasta el color de la pista y tocalo con el pie.", icono: "figura-camina", si: pie },
    { titulo: "Volver", texto: "Volvé a la silla y sentate con calma.", icono: "figura-sentada", si: pie },
    { titulo: "Sentarse firme", texto: "La espalda derecha y los dos pies en el suelo.", icono: "figura-sentada", si: sentado },
    { titulo: "Tocar el color", texto: "Tocá con el pie el cono de la pista y volvé.", icono: "cono", si: sentado },
  ],
  trabajo: [
    {
      tipo: "colores",
      titulo: "¿A qué color vamos?",
      nota: "Decíselo con pistas: amarillo es «el color del sol»; azul, «el color del cielo».",
      colores: ["amarillo", "azul"],
      largo: 2,
      maxLargo: 4,
      accion: "Andá al color de la pista, tocalo y volvé.",
      meta: 4,
    },
  ],
  descanso: 60,
  cierre: "Escuchar una pista y decidir adónde ir: algo de todos los días.",
});

export const ger037 = ejercicio({
  codigo: "GER-037",
  sentado: true,
  frase: "Ordenar cuatro pelotas u objetos, del más grande al más pequeño.",
  icono: "pelota",
  etiquetas: ["2 a 4 rondas", "Cuatro objetos", "Sentado"],
  cuidado: "Objetos livianos y sin filo. Nada tan pequeño que pueda llevarse a la boca.",
  ayuda: ["Empiecen con dos objetos de tamaños muy distintos.", "Preguntá de a uno: «¿cuál es el más grande de estos?»."],
  preparar: [sillaRespaldo, { icono: "mesa", texto: "Una mesa firme" }, { icono: "pelota", texto: "Cuatro pelotas, vasos o cajas de distinto tamaño" }],
  consignas: [
    { titulo: "Mirar", texto: "Mirá los cuatro objetos sobre la mesa.", icono: "mesa" },
    { titulo: "Ordenar", texto: "Ponelos en fila, del más grande al más pequeño.", icono: "pelota" },
    { titulo: "Revisar", texto: "Repasá la fila y cambiá lo que haga falta.", icono: "mano" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 2 a 4 rondas",
      nota: "Mezclá los objetos entre ronda y ronda. Tocá el círculo al terminar cada una.",
      min: 2,
      max: 4,
      recordatorios: ["Sin apuro.", "Otra ronda: del más pequeño al más grande.", "Los pies apoyados."],
    },
  ],
  descanso: 30,
  cierre: "Así también se acomodan las compras o las cosas de la casa.",
});

export const ger038 = ejercicio({
  codigo: "GER-038",
  sentado: true,
  frase: "Reconocer un objeto con las manos y recordar de qué color es.",
  icono: "mano",
  etiquetas: ["3 a 5 objetos", "Sentado", "Con las manos"],
  cuidado: "Si no ver le incomoda, no insistan: que toque los objetos debajo de un paño.",
  ayuda: ["Usen dos objetos muy distintos, como una esponja y una cuchara.", "Preguntá qué es, en vez del color."],
  preparar: [
    sillaRespaldo,
    { icono: "mano", texto: "De 3 a 5 objetos de distinta textura y color, sin filo" },
    { icono: "manta", texto: "Un paño para tapar los objetos", opcional: true },
  ],
  consignas: [
    { titulo: "Conocerlos", texto: "Tomá cada objeto, sentí su textura y fijate en el color.", icono: "mano" },
    { titulo: "Sin mirar", texto: "Cerrá los ojos y recibí un objeto en la mano.", icono: "manta" },
    { titulo: "Decir el color", texto: "Tocalo con calma y decí de qué color es.", icono: "conversar" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 3 a 5 objetos",
      nota: "Dáselos de a uno, en otro orden. Tocá el círculo con cada objeto.",
      min: 3,
      max: 5,
      recordatorios: ["Dale tiempo para tocarlo.", "Si duda, preguntá: «¿es suave o áspero?».", "Si no se acuerda, que lo mire y sigan."],
    },
  ],
  descanso: 30,
  cierre: "Así encontramos las llaves en el bolso sin mirar.",
});

export const ger039 = ejercicio({
  codigo: "GER-039",
  sentado: true,
  frase: "Rodar una pelota desde la silla hacia el color que le digan.",
  icono: "pelota",
  etiquetas: ["4 tiros o más", "Cuatro colores", "Sentado"],
  cuidado: "La cadera siempre en la silla. La pelota la recoge quien acompaña.",
  ayuda: ["Usen dos bolos, más cerca y bien separados.", "Que ruede la pelota sobre una mesa, si le cuesta inclinarse."],
  preparar: [
    { icono: "silla", texto: "Silla firme con respaldo, contra la pared" },
    { icono: "pelota", texto: "Una pelota liviana, que ruede fácil" },
    { icono: "cono", texto: "Cuatro bolos o botellas: amarillo, rojo, morado y azul" },
  ],
  consignas: [
    { titulo: "Sentarse firme", texto: "Los pies separados y bien apoyados en el suelo.", icono: "figura-sentada" },
    { titulo: "Apuntar", texto: "Mirá el color que te digan antes de soltar.", icono: "cono" },
    { titulo: "Rodar", texto: "Inclinate un poco y rodá la pelota con las dos manos.", icono: "figura-alcance" },
  ],
  trabajo: [
    {
      tipo: "colores",
      titulo: "¿A cuál le apuntamos?",
      nota: "Un tiro por color. Levantá el bolo y devolvele la pelota cada vez.",
      colores: ["amarillo", "rojo", "morado", "azul"],
      largo: 2,
      maxLargo: 4,
      accion: "Rodá la pelota hacia cada color, en este orden.",
      meta: 4,
    },
  ],
  descanso: 30,
  cierre: "Apuntar y medir la fuerza: lo mismo que al servir un vaso.",
});

export const ger040 = ejercicio({
  codigo: "GER-040",
  frase: "Tocar colores en la pared, en orden y con la mano que le digan.",
  icono: "mano",
  etiquetas: ["4 secuencias", "Cinco colores", "De pie o sentado"],
  cuidado: "Colores a la altura del pecho. Si le duele el hombro, más abajo.",
  ayuda: ["Decí un color a la vez y esperá a que lo toque.", "Sentado, con los colores sobre la mesa."],
  preparar: [
    { icono: "marcas", texto: "Hojas verde, azul, naranja, negra y roja, pegadas en la pared" },
    { icono: "silla", texto: "Una silla firme cerca, por si quiere hacerlo sentado" },
    calzado,
  ],
  consignas: [
    { titulo: "Ponerse al frente", texto: "Los pies firmes, a un brazo de distancia de la pared.", icono: "figura-de-pie" },
    { titulo: "Escuchar", texto: "Escuchá con qué mano y qué colores, en orden.", icono: "conversar" },
    { titulo: "Tocar", texto: "Tocá los colores en ese orden y bajá la mano.", icono: "mano" },
  ],
  trabajo: [
    {
      tipo: "colores",
      titulo: "La secuencia de colores",
      nota: "Empiecen con dos colores. Si sale bien, sumen uno más, hasta cinco.",
      colores: ["verde", "azul", "naranja", "negro", "rojo"],
      fijas: [
        { etiqueta: "Mano derecha", colores: ["azul", "naranja", "verde"] },
        { etiqueta: "Mano izquierda", colores: ["negro", "naranja", "verde"] },
      ],
      memorizar: true,
      largo: 2,
      maxLargo: 5,
      accion: "Tocá cada color con la mano que te dijeron.",
      meta: 4,
    },
  ],
  descanso: 30,
  cierre: "Recordar una indicación mientras se hace: como seguir una receta.",
});

export const ger041 = ejercicio({
  codigo: "GER-041",
  frase: "Lanzar una pelota a la pared y atraparla con la otra mano.",
  icono: "figura-atrapa",
  etiquetas: ["2 series", "6 a 8 lanzamientos", "Una pelota"],
  cuidado: "Si la pelota se cae, la recoge quien acompaña. Que no la persiga.",
  ayuda: ["Que la atrape con las dos manos, más cerca de la pared.", "Sentado, pasándose la pelota con vos."],
  preparar: [{ icono: "pelota", texto: "Una pelota pequeña y suave, que rebote" }, espacioPared, suelo, calzado],
  consignas: [
    { titulo: "Pararse firme", texto: "Los pies separados, a un paso o dos de la pared.", icono: "figura-de-pie" },
    { titulo: "Lanzar", texto: "Lanzá la pelota a la pared con una mano, suave.", icono: "pelota" },
    { titulo: "Atrapar", texto: "Atrapala con la otra mano y lanzá con esa.", icono: "figura-atrapa" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 6 a 8 lanzamientos",
      nota: "Una mano lanza y la otra atrapa. Tocá el círculo en cada lanzamiento.",
      min: 6,
      max: 8,
      series: 2,
      descansoEntre: 45,
      recordatorios: ["Suave, sin fuerza.", "Los pies quietos.", "Si se cae, volvemos a empezar.", respirar],
    },
  ],
  reto: reto("cada vez que atrapa la pelota", { categorias: [NOMBRES_M, NOMBRES_A] }),
  descanso: 45,
  cierre: "Mirar, calcular y atrapar: las dos manos trabajan juntas.",
});

export const ger042 = ejercicio({
  codigo: "GER-042",
  frase: "Levantarse, dar un paso adelante, atrapar la pelota y volver a sentarse.",
  icono: "figura-atrapa",
  etiquetas: ["2 series", "4 a 6 veces", "Con acompañante"],
  cuidado: "En casa, una marca en el suelo. El escalón, solo si el equipo lo indicó.",
  ayuda: ["Que se levante, atrape la pelota al lado de la silla y se siente.", "Entregale la pelota en las manos, sin lanzarla."],
  preparar: [
    { icono: "silla", texto: "Silla firme, sin ruedas, contra la pared" },
    { icono: "marcas", texto: "Una marca bien pegada al suelo, a un paso de la silla" },
    { icono: "pelota", texto: "Una pelota liviana" },
    calzado,
    acompanante,
  ],
  consignas: [
    { titulo: "Levantarse", texto: "Levantate despacio y avanzá hasta la marca.", icono: "figura-de-pie" },
    { titulo: "Atrapar", texto: "Con los dos pies firmes, atrapá la pelota y devolvela.", icono: "figura-atrapa" },
    { titulo: "Volver", texto: "Paso atrás, sentí la silla en las piernas y sentate.", icono: "figura-sentada" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 veces",
      nota: "Una vez es ir, atrapar, devolver y sentarse. Tocá el círculo al sentarse.",
      min: 4,
      max: 6,
      series: 2,
      descansoEntre: 60,
      recordatorios: ["Primero firme, después la pelota.", "Lanzala suave, a las manos.", "Que mire la silla antes de sentarse.", respirar],
    },
  ],
  reto: reto("al llegar a la marca", {
    secuencia: ["3 y 3: 6", "10 y 3: 13", "5 y 3: 8", "7 y 3: 10", "12 y 3: 15", "20 y 3: 23"],
    titulo: "Reto: sumar tres",
    nota: "Decile el primer número. Que responda cuánto da al sumarle tres.",
  }),
  descanso: 60,
  cierre: "Levantarse, avanzar y volver: así nos movemos por la casa.",
});

export const ger043 = ejercicio({
  codigo: "GER-043",
  frase: "Llevar una bandeja con una pelota encima, sin que se caiga.",
  icono: "bandeja",
  etiquetas: ["3 a 4 vueltas", "5 pasos de ida y 5 de vuelta", "De pie o sentado"],
  cuidado: "Si usa bastón o andadera, sentado. Bandeja liviana, que deje ver el suelo.",
  ayuda: ["Lleven la bandeja vacía, o con una servilleta en vez de la pelota.", "Contá vos los pasos en voz alta."],
  antes: [forma("Si camina con bastón, andadera o apoyo, sentado.")],
  preparar: [
    { icono: "bandeja", texto: "Una bandeja liviana o una tapa plana" },
    { icono: "pelota", texto: "Una pelota pequeña y suave" },
    sillaFirme,
    { icono: "suelo", texto: "Un pasillo libre de cinco pasos" },
    calzado,
  ],
  consignas: [
    { titulo: "Sostener", texto: "Tomá la bandeja con las dos manos, cerca del cuerpo.", icono: "bandeja" },
    { titulo: "Avanzar", texto: "Da cinco pasos, contándolos en voz alta.", icono: "figura-camina", si: pie },
    { titulo: "Volver", texto: "Girá despacio, con pasos cortos, y volvé contando.", icono: "figura-gira", si: pie },
    { titulo: "Girar", texto: "Llevá la bandeja a un lado, volvé al centro y al otro.", icono: "figura-gira", si: sentado },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 3 a 4 vueltas",
      nota: "Cinco pasos de ida y cinco de vuelta. Tocá el círculo al volver.",
      min: 3,
      max: 4,
      recordatorios: ["Los pasos, en voz alta.", "Si la pelota se cae, la recogés vos.", "Girá con pasos cortos."],
      si: pie,
    },
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 giros",
      nota: "A un lado, al centro y al otro lado. Tocá el círculo en cada giro.",
      min: 4,
      max: 6,
      recordatorios: ["Despacio, sin forzar la espalda.", "Los pies apoyados.", respirar],
      si: sentado,
    },
  ],
  descanso: 60,
  cierre: "Así practican llevar un plato o una taza a la mesa.",
});

export const ger044 = ejercicio({
  codigo: "GER-044",
  frase: "Caminar despacio y estirar el brazo que le digan.",
  icono: "figura-camina",
  etiquetas: ["2 series", "4 a 6 recorridos", "Con acompañante"],
  cuidado: "En casa, sin banda y sin pesas, salvo que el equipo lo haya indicado.",
  ayuda: ["Que estire los brazos quieto, de pie junto a un apoyo o sentado.", "Tocale el brazo que tiene que estirar."],
  preparar: [{ icono: "suelo", texto: "Un pasillo libre de cinco o seis pasos" }, apoyoFirme, calzado, acompanante],
  consignas: [
    { titulo: "Caminar", texto: "Avanzá despacio, con pasos firmes.", icono: "figura-camina" },
    { titulo: "Escuchar", texto: "Esperá a que te digan «derecho» o «izquierdo».", icono: "conversar" },
    { titulo: "Estirar", texto: "Estirá ese brazo al frente y recogelo.", icono: "figura-alcance" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 recorridos",
      nota: "Vos vas al lado y decís «derecho» o «izquierdo». Tocá el círculo al llegar.",
      min: 4,
      max: 6,
      series: 2,
      descansoEntre: 60,
      recordatorios: ["Cambiá el orden: que no lo adivine.", "Si se confunde de brazo, está bien: sigan.", "Mejor firme que rápido.", respirar],
    },
  ],
  descanso: 60,
  cierre: "Moverse y seguir una indicación a la vez, paso a paso.",
});

export const ger045 = ejercicio({
  codigo: "GER-045",
  frase: "Mover los brazos como si remara, caminando o en la silla.",
  icono: "figura-camina",
  etiquetas: ["3 series", "20 a 30 segundos", "De pie o sentado"],
  cuidado: "Si camina con ayuda o se cansa pronto, sentado. Sin forzar los hombros.",
  ayuda: ["Primero solo los brazos, sentado; después, los pasos.", "Remá vos al frente, para que te imite."],
  antes: [forma("Si le cuesta caminar o usa un apoyo, sentado.")],
  preparar: [{ icono: "otra", texto: "Un tubo de espuma o una toalla enrollada, livianos" }, sillaFirme, suelo, calzado],
  consignas: [
    { titulo: "Tomar el remo", texto: "Tomalo con las dos manos separadas, frente al pecho.", icono: "mano" },
    { titulo: "Remar", texto: "Bajá una mano y después la otra, como remando.", icono: "figura-alcance" },
    { titulo: "Avanzar", texto: "Cuando los brazos vayan bien, sumá pasos cortos.", icono: "figura-camina", si: pie },
  ],
  trabajo: [
    {
      tipo: "tiempo",
      modo: "recorrido",
      titulo: "3 series caminando",
      nota: "De 20 a 30 segundos cada una. Tocá el círculo al terminar.",
      segundos: 30,
      minimo: 20,
      intentos: 3,
      descansoEntre: 45,
      recordatorios: ["Un lado y después el otro.", "Pasos cortos y firmes.", respirar],
      si: pie,
    },
    {
      tipo: "tiempo",
      modo: "recorrido",
      titulo: "3 series en la silla",
      nota: "De 20 a 30 segundos cada una. Tocá el círculo al terminar.",
      segundos: 30,
      minimo: 20,
      intentos: 3,
      descansoEntre: 45,
      recordatorios: ["Un lado y después el otro.", "La espalda derecha.", respirar],
      si: sentado,
    },
  ],
  descanso: 60,
  cierre: "Brazos y piernas al mismo ritmo, como al caminar.",
});

export const ger046 = ejercicio({
  codigo: "GER-046",
  frase: "Pasar por encima de dos obstáculos bajos, un pie a la vez.",
  icono: "figura-rodilla-arriba",
  etiquetas: ["4 a 6 recorridos", "Dos obstáculos bajos", "Con acompañante"],
  cuidado: "Alguien al lado todo el tiempo. Obstáculos muy bajos, que se muevan si los toca.",
  ayuda: ["Pongan cintas planas en el suelo, en vez de obstáculos.", "Que se agarre de un mostrador o de tu brazo."],
  preparar: [
    { icono: "marcas", texto: "Dos obstáculos bajos y blandos: un tubo de espuma o una toalla enrollada" },
    { icono: "suelo", texto: "Espacio libre entre uno y otro, para apoyar los dos pies" },
    apoyoFirme,
    calzado,
    acompanante,
  ],
  consignas: [
    { titulo: "Acercarse", texto: "Parate cerca del obstáculo, con los dos pies firmes.", icono: "figura-de-pie" },
    { titulo: "El primero", texto: "Pasá primero la pierna derecha y después la otra.", icono: "figura-rodilla-arriba" },
    { titulo: "El segundo", texto: "Ahora empezá con la pierna izquierda.", icono: "figura-camina" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 recorridos",
      nota: "Un recorrido es pasar los dos obstáculos. Tocá el círculo al terminar.",
      min: 4,
      max: 6,
      recordatorios: ["Levantá bien la rodilla.", "Los dos pies firmes antes del siguiente.", "Volvé por el lado libre.", respirar],
    },
  ],
  descanso: 60,
  cierre: "Así se pasa un umbral o una alfombra en casa.",
});

export const ger047 = ejercicio({
  codigo: "GER-047",
  sentado: true,
  frase: "Estirar una pierna y sostenerla tres segundos, sentado y con apoyo.",
  icono: "figura-rodilla",
  etiquetas: ["2 series", "5 veces por pierna", "Con acompañante"],
  cuidado: "En casa, en una silla firme. El balón, solo si el equipo lo indicó.",
  ayuda: ["Que estire la pierna menos, o que solo levante el talón."],
  preparar: [{ icono: "silla", texto: "Silla firme, sin ruedas, contra la pared" }, { icono: "apoyo", texto: "Una mesa o barra firme al lado, para una mano" }, acompanante],
  consignas: [
    { titulo: "Sentarse firme", texto: "La espalda derecha y una mano en el apoyo.", icono: "figura-sentada" },
    { titulo: "Estirar", texto: "Levantá un pie, estirá la rodilla y sostené.", icono: "figura-rodilla" },
    { titulo: "Bajar", texto: "Bajá despacio y seguí con la otra pierna.", icono: "figura-sentada" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "5 veces con cada pierna",
      nota: "Sostené tres segundos arriba. Tocá el círculo cada vez que baja.",
      min: 5,
      max: 8,
      lados: true,
      series: 2,
      descansoEntre: 45,
      recordatorios: ["Sin trabar la rodilla.", "La espalda derecha.", respirar],
    },
  ],
  descanso: 45,
  cierre: "Piernas y espalda trabajan juntas al levantarse de la silla.",
});

export const ger048 = ejercicio({
  codigo: "GER-048",
  frase: "Tomar una pelota de un lado y llevarla al otro.",
  icono: "figura-alcance",
  etiquetas: ["4 a 6 veces", "Dos pelotas", "De pie o sentado"],
  cuidado: "Si agacharse le marea o le duele, pongan todo sobre una mesa.",
  ayuda: ["Sentado frente a una mesa, con un plato a cada lado."],
  preparar: [
    { icono: "cono", texto: "Dos conos o platos hondos, uno a cada lado" },
    { icono: "mesa", texto: "Dos sillas o una mesa, para que no tenga que agacharse" },
    { icono: "pelota", texto: "Una o dos pelotas pequeñas" },
    calzado,
  ],
  consignas: [
    { titulo: "Tomar", texto: "Tomá la pelota del lado derecho.", icono: "figura-alcance" },
    { titulo: "Quedarse firme", texto: "Enderezate y pasala a la otra mano.", icono: "figura-de-pie" },
    { titulo: "Colocar", texto: "Dejala con cuidado en el lado izquierdo.", icono: "cono" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 veces",
      nota: "Una vez hacia cada lado. Tocá el círculo cada vez que la coloca.",
      min: 4,
      max: 6,
      recordatorios: ["Enderezate antes de seguir.", "Sin apuro.", "Doblá las rodillas, no la espalda.", respirar],
    },
  ],
  descanso: 60,
  cierre: "Es lo mismo que hacemos al ordenar la casa.",
});

export const ger049 = ejercicio({
  codigo: "GER-049",
  frase: "Dar un paso en diagonal y volver al centro, a cada lado.",
  icono: "escalerilla",
  etiquetas: ["2 series", "5 pasos por lado", "Con apoyo cerca"],
  cuidado: "Cinta pegada al suelo, sin bordes sueltos. Un apoyo firme al alcance.",
  ayuda: ["Marquen solo tres puntos: el centro, uno a cada lado.", "Que dé el paso más corto, agarrado de un mostrador."],
  preparar: [{ icono: "escalerilla", texto: "Escalerilla plana o marcas de cinta pegadas al suelo" }, apoyoFirme, suelo, calzado],
  consignas: [
    { titulo: "Al centro", texto: "Los dos pies juntos en el centro.", icono: "figura-de-pie" },
    { titulo: "En diagonal", texto: "Paso adelante y hacia el lado, y juntá los pies.", icono: "figura-lado" },
    { titulo: "Volver", texto: "Volvé al centro antes del siguiente paso.", icono: "figura-de-pie" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "5 pasos hacia cada lado",
      nota: "Tocá el círculo cada vez que vuelve al centro.",
      min: 5,
      max: 8,
      lados: true,
      series: 2,
      descansoEntre: 60,
      recordatorios: ["Volvé al centro cada vez.", "Pasos cortos.", "Mirá adónde vas a pisar.", respirar],
    },
  ],
  descanso: 60,
  cierre: "Cambiar de dirección con calma, como en la cocina.",
});

export const ger050 = ejercicio({
  codigo: "GER-050",
  frase: "Sentir distintas texturas con los pies y reconocer cada una.",
  icono: "suelo",
  etiquetas: ["3 a 4 rondas", "Tres texturas", "Descalzo"],
  cuidado: "Con diabetes, heridas o poca sensibilidad en los pies, consultá antes al equipo.",
  ayuda: ["Sentado, apoyando los pies en cada textura.", "Usen solo dos texturas, muy distintas."],
  preparar: [
    { icono: "suelo", texto: "Tres alfombras o paños de distinta textura, pegados al suelo" },
    { icono: "marcas", texto: "Un número o un color para cada una" },
    sillaFirme,
    apoyoFirme,
  ],
  consignas: [
    { titulo: "Sentir", texto: "Apoyá los pies descalzos y sentí la textura.", icono: "suelo" },
    { titulo: "Ponerle nombre", texto: "¿Es suave, áspera, blandita? Decí su número o color.", icono: "conversar" },
    { titulo: "Recordar", texto: "Pasá a la siguiente y acordate de cada una.", icono: "figura-camina" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 3 a 4 rondas",
      nota: "Una ronda es pasar por todas. Después preguntá: «¿cuál era la suave?».",
      min: 3,
      max: 4,
      recordatorios: ["Con los ojos abiertos.", "Agarrado del apoyo o de tu brazo.", "Sin apuro: que la sienta bien."],
    },
  ],
  descanso: 45,
  cierre: "Los pies también cuentan por dónde vamos.",
});

export const ger051 = ejercicio({
  codigo: "GER-051",
  sentado: true,
  frase: "Ordenar botellas u objetos, del más pesado al más liviano.",
  icono: "botella",
  etiquetas: ["2 a 4 rondas", "Cuatro pesos", "Sentado"],
  cuidado: "Nada que pese más de un kilo. Si le duelen las manos, menos peso.",
  ayuda: ["Empiecen con dos botellas: una llena y una vacía.", "Que tome una en cada mano para comparar."],
  preparar: [
    sillaRespaldo,
    { icono: "mesa", texto: "Una mesa firme" },
    { icono: "botella", texto: "Cuatro botellas pequeñas, cada una con distinta cantidad de agua, bien cerradas" },
  ],
  consignas: [
    { titulo: "Pesar", texto: "Levantá cada una, apenas, y sentí cuánto pesa.", icono: "pesa" },
    { titulo: "Comparar", texto: "Tomá una en cada mano: ¿cuál pesa más?", icono: "mano" },
    { titulo: "Ordenar", texto: "Ponelas en fila, de la más pesada a la más liviana.", icono: "botella" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 2 a 4 rondas",
      nota: "Mezclalas entre ronda y ronda. Tocá el círculo al terminar cada una.",
      min: 2,
      max: 4,
      recordatorios: ["Sin apuro.", "Tapalas con un paño, para que no adivine mirando.", "Otra ronda: de la más liviana a la más pesada."],
    },
  ],
  descanso: 30,
  cierre: "Así calculamos cuánta fuerza hace falta para cada cosa.",
});

export const ger052 = ejercicio({
  codigo: "GER-052",
  frase: "Un reto de cumpleaños: sostenerse contando hasta diez, bien agarrado.",
  icono: "torta",
  etiquetas: ["Para un cumpleaños", "Hasta 10 segundos", "De pie o sentado"],
  cuidado: "Las dos manos siempre en apoyos firmes, que no se muevan. Nunca en puntillas.",
  ayuda: ["Que levante apenas el talón, sin despegar la punta del pie.", "Cuenten juntos, sin llegar a diez si se cansa."],
  antes: [forma("Si se ha caído o le cuesta el equilibrio, sentado.")],
  preparar: [
    { icono: "apoyo", texto: "Dos apoyos firmes, uno a cada lado, como dos mostradores" },
    { icono: "silla", texto: "Silla firme con brazos, sin ruedas" },
    calzado,
    acompanante,
  ],
  consignas: [
    { titulo: "Agarrarse", texto: "Las dos manos en los apoyos, la mirada al frente.", icono: "figura-de-pie" },
    { titulo: "Un pie", texto: "Levantá un pie y dejá el otro entero en el suelo.", icono: "figura-un-pie", si: pie },
    { titulo: "Las rodillas", texto: "Levantá las dos rodillas un poco y sostené.", icono: "figura-rodilla-arriba", si: sentado },
    { titulo: "Contar", texto: "Contá hasta diez en voz alta y bajá despacio.", icono: "conversar" },
  ],
  trabajo: [
    {
      tipo: "tiempo",
      modo: "sostener",
      titulo: "Hasta 10 segundos por pie",
      nota: "Pueden bajar antes. Dos veces con cada pie.",
      segundos: 10,
      intentos: 2,
      lados: true,
      descansoEntre: 30,
      recordatorios: ["Bien agarrado.", "Mirá al frente.", respirar],
      si: pie,
    },
    {
      tipo: "tiempo",
      modo: "sostener",
      titulo: "Hasta 10 segundos",
      nota: "Pueden bajar antes. Tres veces, con descansos.",
      segundos: 10,
      intentos: 3,
      descansoEntre: 30,
      recordatorios: ["Sin aguantar la respiración.", "La espalda en el respaldo.", respirar],
      si: sentado,
    },
  ],
  descanso: 45,
  cierre: "¡Feliz cumpleaños! Que sea un año lleno de momentos lindos.",
});

export const ger053 = ejercicio({
  codigo: "GER-053",
  frase: "Atrapar la pelota con una canasta y nombrar los renos de Santa.",
  icono: "regalo",
  etiquetas: ["Para Navidad", "2 series de 4 a 6", "En familia"],
  cuidado: "Lejos del árbol, las luces y los cables. La pelota caída la recogés vos.",
  ayuda: ["Sentado, con la canasta en las piernas.", "Lean la lista otra vez, o que diga cualquier palabra de Navidad."],
  preparar: [
    { icono: "regalo", texto: "Una canasta o una bolsa de regalo" },
    { icono: "pelota", texto: "Una pelota pequeña, que rebote" },
    suelo,
    calzado,
  ],
  consignas: [
    { titulo: "Prepararse", texto: "Los pies firmes y la canasta con las dos manos.", icono: "figura-de-pie" },
    { titulo: "Atrapar", texto: "La pelota rebota una vez: atrapala con la canasta.", icono: "regalo" },
    { titulo: "Nombrar", texto: "Decí el nombre de un reno de la lista.", icono: "conversar" },
  ],
  trabajo: [
    {
      tipo: "leer",
      titulo: "Los renos de Santa",
      texto: "Rodolfo, Trueno, Relámpago, Cupido, Cometa, Juguetón, Bailarín, Alegre y Pompón.",
      nota: "Leelos dos veces. No hace falta que los recuerde todos.",
      icono: "lista",
    },
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 lanzamientos",
      nota: "Lanzala suave, con un solo rebote. Después, cambien de lugar.",
      min: 4,
      max: 6,
      series: 2,
      descansoEntre: 45,
      recordatorios: ["¿Qué otro reno se acuerda?", "Si repite un nombre, no pasa nada.", "Los pies quietos.", respirar],
    },
  ],
  descanso: 45,
  cierre: "Esta Navidad, regalen momentos para compartir y recordar.",
});

export const ger054 = ejercicio({
  codigo: "GER-054",
  frase: "Patear una pelota despacio, para que pase entre dos marcas.",
  icono: "figura-pelota",
  etiquetas: ["2 series", "4 a 6 tiros por pie", "Con apoyo cerca"],
  cuidado: "Una mano en un apoyo firme. La pelota la devuelve quien acompaña.",
  ayuda: ["Sentado en una silla firme, empujando la pelota con el pie.", "Pongan las marcas más cerca y más separadas."],
  preparar: [
    { icono: "pelota", texto: "Una pelota liviana, que no sea dura" },
    { icono: "cono", texto: "Tres conos o marcas en fila, para hacer dos porterías" },
    apoyoFirme,
    calzado,
    acompanante,
  ],
  consignas: [
    { titulo: "Agarrarse", texto: "Una mano en el apoyo y la pelota quieta al frente.", icono: "figura-de-pie" },
    { titulo: "Pie derecho", texto: "Pateá suave hacia las marcas de la derecha.", icono: "figura-pelota" },
    { titulo: "Pie izquierdo", texto: "Los dos pies firmes, y ahora hacia la izquierda.", icono: "figura-pelota" },
  ],
  trabajo: [
    {
      tipo: "repeticiones",
      titulo: "De 4 a 6 tiros por pie",
      nota: "Que la pelota esté quieta antes de patear. Tocá el círculo en cada tiro.",
      min: 4,
      max: 6,
      lados: true,
      series: 2,
      descansoEntre: 45,
      recordatorios: ["Suave: que ruede, no que vuele.", "Los dos pies firmes entre tiro y tiro.", respirar],
    },
  ],
  descanso: 60,
  cierre: "¡Gol! Medir la fuerza del pie también es control.",
});

export const ger055 = ejercicio({
  codigo: "GER-055",
  frase: "Lanzar cada aro al cono de su mismo color.",
  icono: "aro",
  etiquetas: ["4 rondas", "Tres colores", "De pie o sentado"],
  cuidado: "Los aros los recoge quien acompaña. Que no pise los que quedan en el suelo.",
  ayuda: ["Pongan los conos más cerca y den un aro a la vez.", "Sentado, con los conos sobre una mesa baja."],
  preparar: [
    { icono: "aro", texto: "Tres aros livianos: azul, amarillo y rojo" },
    { icono: "cono", texto: "Tres conos o botellas de los mismos colores" },
    { icono: "silla", texto: "Una silla firme, por si quiere hacerlo sentado" },
    calzado,
  ],
  consignas: [
    { titulo: "Ponerse firme", texto: "De pie o sentado, con los dos pies bien apoyados.", icono: "figura-de-pie" },
    { titulo: "Apuntar", texto: "Mirá el cono del mismo color que tu aro.", icono: "cono" },
    { titulo: "Lanzar", texto: "Lanzá el aro suave, sin inclinarte de más.", icono: "aro" },
  ],
  trabajo: [
    {
      tipo: "colores",
      titulo: "Un aro para cada color",
      nota: "Dale los aros en este orden. Recogelos vos entre ronda y ronda.",
      colores: ["azul", "amarillo", "rojo"],
      largo: 3,
      accion: "Lanzá cada aro al cono de su color.",
      meta: 4,
    },
  ],
  reto: reto("con cada aro", { categorias: [CAT.frutas, CAT.animales] }),
  descanso: 45,
  cierre: "¡Buena puntería! Lo que cuenta es intentarlo.",
});

export const GERONTOGIMNASIA_3: Guion[] = [
  ger036,
  ger037,
  ger038,
  ger039,
  ger040,
  ger041,
  ger042,
  ger043,
  ger044,
  ger045,
  ger046,
  ger047,
  ger048,
  ger049,
  ger050,
  ger051,
  ger052,
  ger053,
  ger054,
  ger055,
];
