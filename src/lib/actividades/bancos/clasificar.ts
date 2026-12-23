// Banco de «Cada cosa en su lugar». Contenido de Costa Rica.
// `revisado: true`: aprobado por el equipo clínico (16 de noviembre de 2026).
// Un elemento puede ir en más de un grupo (por ejemplo, el tomate).

export interface GrupoBanco {
  id: string;
  nombre: string;
}
// Dibujo simple de un producto (la escena lo pinta con formas planas).
export interface DibujoProducto {
  forma: "redonda" | "alargada" | "manojo" | "racimo" | "raiz";
  color: string;
}
export interface ElementoBanco {
  texto: string;
  grupos: string[];
  dibujo?: DibujoProducto;
}
export interface PaqueteBanco {
  id: string;
  nombre: string;
  revisado: boolean;
  grupos: GrupoBanco[];
  elementos: ElementoBanco[];
}

const el = (grupos: string, ...textos: string[]): ElementoBanco[] => textos.map((texto) => ({ texto, grupos: grupos.split("|") }));
const pr = (grupos: string, texto: string, forma: DibujoProducto["forma"], color: string): ElementoBanco => ({ texto, grupos: grupos.split("|"), dibujo: { forma, color } });

// Colores de los productos (de la paleta de ilustración).
const NAR = "#E2582A", GRA = "#A8232B", MOS = "#f4d096", AMA = "#E2B13A", VER = "#6a969c", VEO = "#3f6a70", TIE = "#8A5A36", GUA = "#8A4B9A", CRE = "#D9A66B";

export const PAQUETES: PaqueteBanco[] = [
  // Nutrición (evaluación de nutrición, 2026-12-23). `revisado: false`:
  // pendiente de la nutricionista.
  {
    id: "plato",
    nombre: "Armá el plato",
    revisado: false,
    grupos: [
      { id: "verduras", nombre: "Verduras" },
      { id: "proteinas", nombre: "Proteínas" },
      { id: "harinas", nombre: "Harinas y granos" },
      { id: "frutas", nombre: "Frutas" },
    ],
    elementos: [
      pr("verduras", "Brócoli", "manojo", VEO),
      pr("verduras", "Zanahoria", "alargada", NAR),
      pr("verduras", "Chayote", "redonda", VER),
      pr("verduras", "Vainica", "alargada", VEO),
      pr("verduras", "Ayote", "redonda", AMA),
      pr("verduras", "Lechuga", "manojo", VER),
      pr("proteinas", "Huevo", "redonda", MOS),
      pr("proteinas", "Pollo", "alargada", CRE),
      pr("proteinas", "Pescado", "alargada", VER),
      pr("proteinas", "Queso tierno", "redonda", MOS),
      pr("proteinas|harinas", "Frijoles", "racimo", TIE),
      pr("proteinas", "Carne molida", "redonda", GRA),
      pr("harinas", "Arroz", "racimo", MOS),
      pr("harinas", "Tortilla", "redonda", CRE),
      pr("harinas", "Papa", "redonda", CRE),
      pr("harinas", "Yuca", "raiz", CRE),
      pr("harinas", "Pan", "alargada", TIE),
      pr("harinas", "Plátano maduro", "alargada", AMA),
      pr("frutas", "Papaya", "alargada", NAR),
      pr("frutas", "Banano", "alargada", MOS),
      pr("frutas", "Piña", "redonda", MOS),
      pr("frutas", "Naranja", "redonda", NAR),
      pr("frutas", "Mango", "redonda", AMA),
      pr("frutas", "Sandía", "redonda", GRA),
    ],
  },
  {
    id: "sabores",
    nombre: "Dulce, salado o ácido",
    revisado: false,
    grupos: [
      { id: "dulce", nombre: "Dulce" },
      { id: "salado", nombre: "Salado" },
      { id: "acido", nombre: "Ácido" },
      { id: "amargo", nombre: "Amargo" },
    ],
    elementos: [
      pr("dulce", "Miel", "redonda", AMA),
      pr("dulce", "Mango maduro", "redonda", AMA),
      pr("dulce", "Tapa de dulce", "redonda", TIE),
      pr("dulce", "Banano maduro", "alargada", MOS),
      pr("dulce", "Arroz con leche", "racimo", CRE),
      pr("dulce", "Melcocha", "alargada", CRE),
      pr("salado", "Queso Turrialba", "redonda", MOS),
      pr("salado", "Galleta de soda", "redonda", CRE),
      pr("salado", "Palomitas", "racimo", CRE),
      pr("salado", "Aceitunas", "redonda", VEO),
      pr("salado", "Natilla con sal", "redonda", CRE),
      pr("acido", "Limón", "redonda", VER),
      pr("acido", "Mandarina ácida", "redonda", NAR),
      pr("acido", "Cas", "redonda", VER),
      pr("acido", "Tamarindo", "alargada", TIE),
      pr("acido", "Vinagre", "alargada", MOS),
      pr("acido", "Maracuyá", "redonda", GUA),
      pr("amargo", "Café negro", "redonda", TIE),
      pr("amargo", "Cacao", "alargada", TIE),
      pr("amargo", "Toronja", "redonda", NAR),
      pr("amargo", "Mostaza", "redonda", AMA),
      pr("amargo", "Té negro", "redonda", TIE),
    ],
  },
  {
    id: "feria",
    nombre: "La feria",
    revisado: true,
    grupos: [
      { id: "frutas", nombre: "Frutas" },
      { id: "verduras", nombre: "Verduras" },
      { id: "raices", nombre: "Raíces" },
      { id: "olores", nombre: "Olores" },
    ],
    elementos: [
      pr("frutas", "Mango", "redonda", AMA),
      pr("frutas", "Papaya", "alargada", NAR),
      pr("frutas", "Piña", "redonda", MOS),
      pr("frutas", "Banano", "alargada", MOS),
      pr("frutas", "Mamón chino", "racimo", GRA),
      pr("frutas", "Naranja", "redonda", NAR),
      pr("frutas", "Guayaba", "redonda", VER),
      pr("verduras", "Chayote", "redonda", VER),
      pr("verduras", "Zanahoria", "alargada", NAR),
      pr("verduras", "Vainica", "alargada", VEO),
      pr("verduras", "Chile dulce", "redonda", GRA),
      pr("verduras", "Ayote", "redonda", AMA),
      pr("verduras", "Repollo", "redonda", VER),
      pr("verduras|frutas", "Tomate", "redonda", GRA),
      pr("raices", "Yuca", "raiz", CRE),
      pr("raices", "Papa", "redonda", CRE),
      pr("raices", "Camote", "raiz", GUA),
      pr("raices", "Ñampí", "raiz", TIE),
      pr("raices", "Tiquizque", "raiz", TIE),
      pr("raices", "Malanga", "raiz", CRE),
      pr("olores", "Culantro", "manojo", VEO),
      pr("olores", "Cebollino", "manojo", VER),
      pr("olores", "Apio", "manojo", VER),
      pr("olores", "Hierbabuena", "manojo", VEO),
      pr("olores", "Orégano", "manojo", VEO),
      pr("olores", "Culantro de coyote", "manojo", VER),
    ],
  },
  {
    id: "cocina",
    nombre: "La cocina de la casa",
    revisado: true,
    grupos: [
      { id: "refri", nombre: "Refrigeradora" },
      { id: "alacena", nombre: "Alacena" },
      { id: "gaveta", nombre: "Gaveta" },
      { id: "fregadero", nombre: "Fregadero" },
    ],
    elementos: [
      ...el("refri", "Leche", "Natilla", "Queso tierno", "Huevos", "Mantequilla", "Pollo crudo", "Fresco de cas"),
      ...el("alacena", "Arroz", "Frijoles", "Azúcar", "Café molido", "Galletas", "Atún en lata", "Sal"),
      ...el("gaveta", "Cucharas", "Tenedores", "Cuchillos", "Abrelatas", "Cucharón", "Pelador"),
      ...el("fregadero", "Plato sucio", "Olla sucia", "Taza usada", "Esponja", "Jabón de platos", "Sartén sucio"),
      ...el("refri|alacena", "Tomate"),
    ],
  },
  {
    id: "casa",
    nombre: "La casa",
    revisado: true,
    grupos: [
      { id: "cocina", nombre: "Cocina" },
      { id: "bano", nombre: "Baño" },
      { id: "cuarto", nombre: "Cuarto" },
      { id: "sala", nombre: "Sala" },
    ],
    elementos: [
      ...el("cocina", "Olla", "Licuadora", "Cocina de gas", "Chorreador", "Tabla de picar", "Refrigeradora"),
      ...el("bano", "Cepillo de dientes", "Jabón", "Toalla", "Champú", "Papel higiénico", "Ducha"),
      ...el("cuarto", "Almohada", "Cobija", "Ropero", "Pijama", "Mesa de noche", "Despertador"),
      ...el("sala", "Sillón", "Televisor", "Control remoto", "Cojín", "Mesa de centro", "Florero"),
    ],
  },
  {
    id: "reciclaje",
    nombre: "El patio (reciclaje)",
    revisado: true,
    grupos: [
      { id: "organico", nombre: "Orgánico" },
      { id: "papel", nombre: "Papel y cartón" },
      { id: "plastico", nombre: "Plástico y envases" },
      { id: "vidrio", nombre: "Vidrio" },
    ],
    elementos: [
      ...el("organico", "Cáscara de banano", "Borra de café", "Cáscaras de huevo", "Restos de verdura", "Hojas secas", "Cáscara de papaya"),
      ...el("papel", "Periódico", "Caja de cartón", "Revista", "Bolsa de papel", "Cuaderno viejo", "Caja de cereal"),
      ...el("plastico", "Botella de refresco", "Envase de yogur", "Tapa plástica", "Bolsa plástica", "Lata de atún", "Envase de champú"),
      ...el("vidrio", "Frasco de mermelada", "Botella de vidrio", "Frasco de salsa", "Vaso quebrado", "Frasco de café", "Botella de vino"),
    ],
  },
  {
    id: "categorias",
    nombre: "Categorías",
    revisado: true,
    grupos: [
      { id: "frutas", nombre: "Frutas" },
      { id: "animales", nombre: "Animales" },
      { id: "ropa", nombre: "Ropa" },
      { id: "herramientas", nombre: "Herramientas" },
    ],
    elementos: [
      ...el("frutas", "Mango", "Piña", "Papaya", "Sandía", "Guayaba", "Mamón chino", "Banano"),
      ...el("animales", "Perro", "Gato", "Vaca", "Gallina", "Perezoso", "Tucán", "Caballo"),
      ...el("ropa", "Camisa", "Pantalón", "Enagua", "Medias", "Sombrero", "Suéter", "Zapatos"),
      ...el("herramientas", "Martillo", "Serrucho", "Alicate", "Desatornillador", "Machete", "Pala", "Cinta métrica"),
    ],
  },
];
