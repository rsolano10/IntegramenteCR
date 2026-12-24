// Las áreas de la app (menú de la cuenta → Herramientas): Estimulación
// cognitiva, que es la app de siempre, y Nutrición, que la clínica activa por
// persona. Cada área tiene su color y sus tres botones; la app siempre abre
// en Estimulación cognitiva.
export type Area = "cognitiva" | "nutricion";

export const areaDeRuta = (pathname: string): Area => (/^\/app\/(participante\/)?nutricion(\/|$)/.test(pathname) ? "nutricion" : "cognitiva");

export type PantallaNutricion = "menu" | "dia" | "mediciones" | "ayuda" | "cocina" | "plato" | "clara";
export const rutaNutricion = (pantalla: PantallaNutricion, participante: boolean) => `${participante ? "/app/participante" : "/app"}/nutricion/${pantalla}`;
export const rutaHerramientas = (participante: boolean) => (participante ? "/app/participante/herramientas" : "/app/herramientas");
export const rutaComida = (participante: boolean) => (participante ? "/app/participante/comida" : "/app/comida");
