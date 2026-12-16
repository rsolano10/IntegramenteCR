import type { Guion } from "./tipos";
import { INVITACIONES } from "./invitaciones";

// Los juegos en pantalla («Un día en el pueblo») corren dentro de la misma
// sesión guiada que el resto: la portada de siempre, el juego como una
// escena con su cuadro, y el cierre de siempre (¿Pudieron hacerla?).
export function guionDeJuego(t: { codigo?: string | null; intro?: string | null; detalle?: string | null; ayuda?: string | null }): Guion {
  return {
    codigo: t.codigo ?? "juego",
    revisado: true,
    frase: t.intro ?? t.detalle ?? "Un juego en pantalla, ejercicio por ejercicio.",
    icono: "estrella",
    etiquetas: [],
    ayuda: ["Lean juntos la consigna. Después de dos intentos aparece «Pista».", "No hay apuro: se puede parar en cualquier momento."],
    invitacion: t.codigo ? INVITACIONES[t.codigo] : undefined,
    // Formato de actividades en casa: antes (dónde sentarse), el juego y
    // el cierre de siempre.
    mapa: {
      antes: { momento: "vos", texto: "Buscás un lugar cómodo para los dos. Un minuto." },
      durante: { momento: "pantalla", texto: "Juegan juntos en la pantalla, a su ritmo." },
      despues: { momento: "pantalla", texto: "Marcan cómo salió, con un toque." },
    },
    escenas: [
      {
        tipo: "antes",
        momento: "vos",
        parte: "antes",
        titulo: "Antes de llamar a tu familiar",
        items: [
          { icono: "silla", texto: "Un lugar cómodo, con buena luz." },
          { icono: "lentes", texto: "Los lentes, si los usa." },
        ],
        telefono: "Sentate al lado: que tu familiar sostenga el teléfono o apoyalo en la mesa, frente a los dos.",
      },
      { tipo: "juego", momento: "pantalla", parte: "durante" },
      { tipo: "cierre", texto: "Jugar también es pensar.", parte: "despues" },
    ],
  };
}
