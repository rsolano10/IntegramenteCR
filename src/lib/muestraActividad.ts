import type { Answers } from "./onboardingSchema";

// Una actividad real del programa según lo que disfruta la persona, para la
// pantalla de muestra del cuestionario. Es un ejemplo: la semana la arma el
// equipo.
const MUESTRAS: Record<string, { titulo: string; que: string }> = {
  musica: { titulo: "Completa la canción", que: "cantar una canción conocida y completar la parte que falta" },
  fotos_recuerdos: { titulo: "Una fotografía, una conversación", que: "partir de una foto querida para conversar" },
  conversar: { titulo: "Una fotografía, una conversación", que: "partir de una foto querida para conversar" },
  cocinar: { titulo: "La receta de mi familia", que: "recordar en compañía una receta de la familia" },
  jardineria: { titulo: "Cuidar las plantas", que: "regar y cuidar unas plantas, en la mesa o en el jardín" },
  caminar: { titulo: "Caminar y nombrar", que: "caminar a un ritmo cómodo mientras se nombran palabras de un tema" },
  bailar: { titulo: "Ritmo y movimiento", que: "moverse con la música y parar cuando se detiene" },
  leer: { titulo: "Palabras y expresiones de mi época", que: "recordar palabras y dichos de antes, y lo que significaban" },
  escribir: { titulo: "Palabras y expresiones de mi época", que: "recordar palabras y dichos de antes, y lo que significaban" },
};
const GENERAL = { titulo: "Completemos el refrán", que: "escuchar el inicio de un refrán y recordar cómo sigue" };

export function textoMuestra(a: Answers, vos: boolean): string {
  const gustos = Array.isArray(a.intereses_actuales) ? a.intereses_actuales : [];
  const elegido = gustos.find((g) => MUESTRAS[g]);
  const m = elegido ? MUESTRAS[elegido] : GENERAL;
  const por = elegido ? (vos ? "Por lo que te gusta, un ejemplo es" : "Por lo que le gusta, un ejemplo es") : "Un ejemplo es";
  return `${por} «${m.titulo}»: ${m.que}.\n\nPara elegir bien el nivel y cuidar que no haya riesgos, ahora contanos sobre la salud, la memoria y el movimiento.`;
}
