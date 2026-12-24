// Las herramientas de la app (menú de la cuenta → Herramientas). Para sumar
// una: agregarla acá, dibujar su escena (EscenaHerramienta) y su ruta en
// AppLayout, en la app de la familia y en la del participante.
export type IdHerramienta = "cocina";

export interface Herramienta {
  id: IdHerramienta;
  nombre: string;
  // Una línea: qué resuelve.
  frase: string;
  puntos: string[];
}

export const HERRAMIENTAS: Herramienta[] = [
  {
    id: "cocina",
    nombre: "La cocina de Clara",
    frase: "Contale a Clara qué hay en la refri y te da ideas para comer rico, según las indicaciones de alimentación.",
    puntos: ["Con una foto o una lista", "Recetas paso a paso", "Lista de compras"],
  },
];

export const rutaHerramientas = (participante: boolean) => (participante ? "/app/participante/herramientas" : "/app/herramientas");
export const rutaHerramienta = (id: IdHerramienta, participante: boolean) => `${rutaHerramientas(participante)}/${id}`;
export const rutaComida = (participante: boolean) => (participante ? "/app/participante/comida" : "/app/comida");
