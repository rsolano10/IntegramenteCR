// Las áreas de la app (menú de la cuenta → Herramientas): Estimulación
// cognitiva, que es la app de siempre, y Nutrición, que la clínica activa por
// persona. Cada área tiene su color y sus tres botones; la app siempre abre
// en Estimulación cognitiva.
export type Area = "cognitiva" | "nutricion";

export const areaDeRuta = (pathname: string): Area => (/^\/app\/(participante\/)?nutricion(\/|$)/.test(pathname) ? "nutricion" : "cognitiva");

// Las pantallas de la cuenta (el menú del avatar) son de las dos áreas: se ven
// con el color y los botones del área desde donde se abrieron. Inscribir a otra
// persona (perfil/bienvenida) empieza siempre en la app de siempre.
const COMPARTIDAS = /^\/app\/(cuenta|contacto|mis-datos|perfil(?!\/bienvenida)|herramientas|resumen-medico|participante\/herramientas)(\/|$)/;
export const areaDePantalla = (pathname: string, anterior: Area): Area => (COMPARTIDAS.test(pathname) ? anterior : areaDeRuta(pathname));

export type PantallaNutricion = "menu" | "semana" | "dia" | "receta" | "indicaciones" | "gustos" | "mediciones" | "informes" | "ayuda" | "equipo" | "cocina" | "plato" | "etiqueta" | "clara";
export const rutaNutricion = (pantalla: PantallaNutricion, participante: boolean) => `${participante ? "/app/participante" : "/app"}/nutricion/${pantalla}`;
// La página de una comida del menú: qué lleva, cómo se hace y registrarla. Sin
// `opcion`, la que se comió o la primera.
export const rutaReceta = (participante: boolean, dia: string, momento: string, opcion?: number) => `${rutaNutricion("receta", participante)}?dia=${dia}&momento=${momento}${opcion == null ? "" : `&op=${opcion}`}`;
export const rutaHerramientas = (participante: boolean) => (participante ? "/app/participante/herramientas" : "/app/herramientas");
export const rutaComida = (participante: boolean) => (participante ? "/app/participante/comida" : "/app/comida");
