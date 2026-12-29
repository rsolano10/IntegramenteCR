// Las áreas de la app (menú de la cuenta → Herramientas): Estimulación
// cognitiva, que es la app de siempre, y Nutrición, que la clínica activa por
// persona. Cada área tiene su color y sus tres botones; la app siempre abre
// en Estimulación cognitiva.
export type Area = "cognitiva" | "nutricion";

export const areaDeRuta = (pathname: string): Area => (/^\/app\/(participante\/)?nutricion(\/|$)/.test(pathname) ? "nutricion" : "cognitiva");

export type PantallaNutricion = "menu" | "semana" | "dia" | "receta" | "indicaciones" | "gustos" | "mediciones" | "informes" | "ayuda" | "equipo" | "cocina" | "plato" | "etiqueta" | "clara";
export const rutaNutricion = (pantalla: PantallaNutricion, participante: boolean) => `${participante ? "/app/participante" : "/app"}/nutricion/${pantalla}`;
// La página de un plato del menú.
export const rutaReceta = (participante: boolean, dia: string, momento: string, opcion: number) => `${rutaNutricion("receta", participante)}?dia=${dia}&momento=${momento}&op=${opcion}`;
export const rutaHerramientas = (participante: boolean) => (participante ? "/app/participante/herramientas" : "/app/herramientas");
export const rutaComida = (participante: boolean) => (participante ? "/app/participante/comida" : "/app/comida");
