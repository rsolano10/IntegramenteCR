import type { Item } from "./tipos";

// «A tener a mano» de las actividades que no tienen una escena de preparar:
// lo que pide la ficha (campo materiales), en corto. Se muestra en la vista
// previa y al alistarse, para no tener que ir a buscar algo con la persona
// ya sentada. Las que no necesitan nada (o lo trae la app) no están.
export const A_MANO: Record<string, Item[]> = {
  "COG-001": [
    { icono: "foto", texto: "Una foto del lugar, si tienen", opcional: true },
    { icono: "lapiz", texto: "Papel y lápiz, si quieren dibujar el camino", opcional: true },
  ],
  "COG-002": [{ icono: "foto", texto: "Fotos del barrio, de antes o de ahora, si tienen", opcional: true }],
  "COG-003": [
    { icono: "libreta", texto: "Unas hojas o tarjetas en blanco" },
    { icono: "lapiz", texto: "Un lápiz" },
  ],
  "COG-006": [
    { icono: "lista", texto: "Una lista corta de compras de antes" },
    { icono: "foto", texto: "Fotos de una pulpería o un mercado, si tienen", opcional: true },
  ],
  "COG-012": [{ icono: "bolso", texto: "Dos objetos de la casa para que elija, si le ayuda", opcional: true }],
  "COG-015": [{ icono: "nota", texto: "Una nota para dejar a la vista, si le ayuda", opcional: true }],
  "COG-016": [
    { icono: "nota", texto: "Un dato corto que quiera aprender" },
    { icono: "reloj", texto: "Un reloj o temporizador", opcional: true },
  ],
  "COG-018": [{ icono: "periodico", texto: "Una noticia corta y buena, de algo que le guste" }],
  "COG-019": [{ icono: "taza", texto: "De 2 a 4 objetos de la casa: una taza, una cuchara, un sombrero" }],
  "COG-020": [
    { icono: "nota", texto: "Un texto corto escrito por vos, con la palabra elegida" },
    { icono: "taza", texto: "Un objeto de esa palabra, si le ayuda", opcional: true },
  ],
  "COG-022": [{ icono: "peine", texto: "De 3 a 5 objetos de la casa: peine, taza, zapato, cuchara" }],
  "COG-023": [{ icono: "ropa", texto: "Dos opciones reales para elegir: dos prendas o dos canciones" }],
  "COG-025": [{ icono: "foto", texto: "Una foto de alguien cuyo nombre quiera aprender" }],
  "COG-026": [
    { icono: "nota", texto: "Una escena corta escrita por vos" },
    { icono: "lapiz", texto: "Papel y lápices, si quieren dibujar", opcional: true },
  ],
  "COG-027": [{ icono: "servilleta", texto: "Un objeto de la casa, como una servilleta" }],
  "COG-028": [{ icono: "cuchara", texto: "De 4 a 8 objetos: servilleta, cuchara, vaso plástico, peine" }],
  "COG-029": [
    { icono: "nota", texto: "Un mensaje corto escrito por vos" },
    { icono: "lapiz", texto: "Papel y lápiz", opcional: true },
  ],
  "COG-030": [
    { icono: "lapiz", texto: "Papel y lápiz" },
    { icono: "foto", texto: "Fotos u objetos de la casa", opcional: true },
  ],
  "COG-032": [{ icono: "manta", texto: "Unos objetos de la casa, como una manta o un vaso plástico" }],
  "COG-035": [
    { icono: "nota", texto: "Un texto corto, de 3 o 4 frases" },
    { icono: "lapiz", texto: "Papel y lápiz" },
  ],
  "MOV-006": [{ icono: "casa", texto: "3 lugares seguros de la casa para la ruta" }],
  "MOV-008": [{ icono: "ropa", texto: "Una tarea segura: paños para doblar o cubiertos sin filo" }],
  "MUS-001": [{ icono: "musica", texto: "1 a 3 canciones importantes para tu familiar" }],
  "MUS-002": [{ icono: "musica", texto: "Una canción que tu familiar conozca bien" }],
  "MUS-003": [{ icono: "tambor", texto: "Un tambor o algo para golpear suave, si tienen", opcional: true }],
  "MUS-005": [{ icono: "musica", texto: "Una canción sin letra, de ritmo parejo" }],
  "MUS-007": [{ icono: "musica", texto: "Unas canciones que le gusten, tranquilas y alegres" }],
  "MUS-008": [{ icono: "musica", texto: "Dos canciones conocidas: una tranquila y una alegre" }],
  "REM-001": [
    { icono: "foto", texto: "Fotos de distintas etapas de su vida" },
    { icono: "calendario", texto: "Fechas aproximadas, si las saben", opcional: true },
  ],
  "REM-002": [{ icono: "foto", texto: "Una foto de la familia o de un lugar especial" }],
  "REM-003": [{ icono: "bolso", texto: "Un objeto de su historia: una cartera, un libro, una herramienta segura" }],
  "REM-004": [
    { icono: "foto", texto: "Una foto de la comida, si tienen", opcional: true },
    { icono: "nariz", texto: "Un aroma de la receta, como canela o culantro", opcional: true },
    { icono: "cuchara", texto: "Un utensilio de cocina", opcional: true },
  ],
  "REM-005": [{ icono: "musica", texto: "1 o 2 canciones importantes para tu familiar" }],
  "REM-006": [{ icono: "foto", texto: "Una foto, un objeto o una canción que le dé calma" }],
  "REM-007": [{ icono: "foto", texto: "Fotos en el teléfono, y saber quiénes salen" }],
  "REM-008": [{ icono: "torta", texto: "Fotos, música u objetos de una celebración" }],
  "REM-009": [{ icono: "foto", texto: "Fotos de momentos que le enorgullecen, si tienen", opcional: true }],
  "REM-010": [{ icono: "foto", texto: "Una foto, una canción o un objeto de la familia" }],
  "SEN-003": [{ icono: "nariz", texto: "3 o 4 aromas de la casa: café, canela, limón, vainilla" }],
  "SEN-004": [{ icono: "nariz", texto: "Un aroma especial para tu familiar: café, jabón, perfume o una flor" }],
  "SEN-006": [{ icono: "peine", texto: "Un objeto de uso diario: una cuchara de madera, un peine, una cartera" }],
  "SEN-007": [
    { icono: "foto", texto: "Una imagen de una cocina de antes, en papel o en otra pantalla" },
    { icono: "lluvia", texto: "Un sonido de lluvia, en otro teléfono o la computadora" },
    { icono: "taza", texto: "Una taza de cerámica" },
    { icono: "nariz", texto: "Café recién hecho" },
  ],
  "SEN-008": [{ icono: "nariz", texto: "2 o 3 cosas de una escena de su vida: un aroma, un objeto, una canción" }],
};
