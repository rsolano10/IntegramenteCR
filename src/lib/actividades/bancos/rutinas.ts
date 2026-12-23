// Banco de «Ordenar los pasos»: rutinas cotidianas de Costa Rica, en orden.
// `intercambiables`: pares de pasos (índices) que se aceptan en cualquier
// orden, para no rechazar órdenes razonables.
// `revisado: true`: aprobado por el equipo clínico (16 de noviembre de 2026).

export interface Rutina {
  id: string;
  nombre: string;
  pasos: string[];
  intercambiables?: [number, number][];
  revisado: boolean;
}

export const RUTINAS: Rutina[] = [
  // Recetas para «Ordená la receta» (evaluación de nutrición, 2026-12-23).
  // `revisado: false`: pendiente de la nutricionista.
  {
    id: "receta-agua-pepino",
    nombre: "Agua de pepino con limón",
    pasos: ["Lavar el pepino y el limón", "Cortar el pepino en rodajas", "Echar las rodajas en la jarra", "Exprimir medio limón", "Llenar la jarra con agua", "Guardarla en la refri", "Servir un vaso"],
    intercambiables: [[2, 3]],
    revisado: false,
  },
  {
    id: "receta-ensalada-frutas",
    nombre: "Ensalada de frutas",
    pasos: ["Lavarse las manos", "Lavar las frutas", "Pelar la papaya y el banano", "Picar las frutas en trocitos", "Echarlas en un tazón", "Revolver con cuidado", "Servir en una taza"],
    intercambiables: [[0, 1]],
    revisado: false,
  },
  {
    id: "receta-sopa-verduras",
    nombre: "Sopa de verduras",
    pasos: ["Lavar las verduras", "Pelar la papa y la zanahoria", "Picar las verduras", "Poner a hervir el agua con los olores", "Echar las verduras a la olla", "Cocinar hasta que estén suaves", "Servir caliente"],
    intercambiables: [[0, 3]],
    revisado: false,
  },
  {
    id: "receta-picadillo-chayote",
    nombre: "Picadillo de chayote",
    pasos: ["Lavar el chayote", "Pelarlo y picarlo en cuadritos", "Picar la cebolla y el chile dulce", "Sofreír los olores en poquito aceite", "Echar el chayote", "Tapar y cocinar a fuego bajo", "Servir con arroz"],
    intercambiables: [[1, 2]],
    revisado: false,
  },
  {
    id: "receta-huevos-tomate",
    nombre: "Huevos con tomate",
    pasos: ["Picar el tomate y la cebolla", "Calentar la sartén con poquito aceite", "Sofreír el tomate y la cebolla", "Batir los huevos en un plato", "Echar los huevos a la sartén", "Revolver hasta que cuajen", "Servir con tortilla"],
    intercambiables: [[0, 3]],
    revisado: false,
  },
  {
    id: "receta-batido-papaya",
    nombre: "Batido de papaya",
    pasos: ["Lavarse las manos", "Pelar la papaya", "Picarla en trozos", "Echarla en la licuadora", "Agregar leche o agua", "Licuar hasta que quede suave", "Servir en un vaso"],
    intercambiables: [[0, 1]],
    revisado: false,
  },
  {
    id: "cafe",
    nombre: "Chorrear café",
    pasos: ["Poner a hervir el agua", "Poner la bolsita en el chorreador", "Echar el café molido en la bolsita", "Echar el agua caliente poco a poco", "Servir el café en la taza", "Agregar azúcar al gusto", "Lavar el chorreador"],
    intercambiables: [[0, 1]],
    revisado: true,
  },
  {
    id: "mesa",
    nombre: "Poner la mesa",
    pasos: ["Limpiar la mesa", "Poner el mantel", "Poner los platos", "Poner los cubiertos al lado de cada plato", "Poner los vasos", "Servir la comida", "Sentarse a comer"],
    intercambiables: [[3, 4]],
    revisado: true,
  },
  {
    id: "manos",
    nombre: "Lavarse las manos",
    pasos: ["Abrir el tubo", "Mojarse las manos", "Echarse jabón", "Frotarse las manos y entre los dedos", "Enjuagarse las manos", "Cerrar el tubo", "Secarse con la toalla"],
    intercambiables: [[5, 6]],
    revisado: true,
  },
  {
    id: "cama",
    nombre: "Tender la cama",
    pasos: ["Quitar las almohadas", "Estirar la sábana de abajo", "Estirar la sábana de arriba", "Acomodar la cobija", "Poner las almohadas", "Poner el cojín encima"],
    revisado: true,
  },
  {
    id: "gallo-pinto",
    nombre: "Preparar gallo pinto",
    pasos: ["Picar la cebolla y el chile", "Calentar el aceite en el sartén", "Sofreír la cebolla y el chile", "Agregar los frijoles con un poco de caldo", "Agregar el arroz", "Mezclar con salsa Lizano", "Servir con culantro picado"],
    revisado: true,
  },
  {
    id: "salir",
    nombre: "Salir de la casa",
    pasos: ["Vestirse", "Ponerse los zapatos", "Revisar que lleva las llaves y la cédula", "Apagar las luces", "Salir y cerrar la puerta con llave"],
    intercambiables: [[2, 3]],
    revisado: true,
  },
  {
    id: "dientes",
    nombre: "Cepillarse los dientes",
    pasos: ["Mojar el cepillo", "Ponerle pasta", "Cepillarse los dientes", "Escupir", "Enjuagarse la boca", "Lavar el cepillo y guardarlo"],
    revisado: true,
  },
  {
    id: "carta",
    nombre: "Mandar un mensaje por WhatsApp",
    pasos: ["Desbloquear el teléfono", "Abrir WhatsApp", "Buscar el nombre de la persona", "Escribir el mensaje", "Tocar el botón de enviar"],
    revisado: true,
  },
];
