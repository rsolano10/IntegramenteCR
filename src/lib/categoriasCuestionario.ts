// Presentación del cuestionario por partes: ícono, color y una frase que va
// arriba de la primera pregunta de cada parte (ya no hay pantallas de
// presentación). Las frases valen igual para quien responde por sí mismo.



export interface CategoriaCuestionario {
  icono: "persona" | "corazon" | "estetoscopio" | "cerebro" | "luna" | "brujula" | "casa" | "mano" | "equilibrio" | "manzana" | "reloj" | "estrella";
  color: string; // fondo del ícono (paleta oficial)
  tinta: string; // color del ícono sobre ese fondo
  linea: string;
  titulo?: string; // título más claro que el nombre corto del módulo
}

export const categorias: Record<string, CategoriaCuestionario> = {
  "Conozcamos a la persona": { icono: "persona", color: "#6a969c", tinta: "#ffffff", linea: "Primero, lo básico para armar el plan." },
  "Salud general": { icono: "corazon", color: "#e8b5a1", tinta: "#1f3338", linea: "Para que las actividades sean seguras." },
  Diagnóstico: { icono: "estetoscopio", color: "#3f6a70", tinta: "#ffffff", titulo: "Diagnóstico y seguimiento", linea: "Si no hay un diagnóstico, también está bien." },
  "Cognición y comunicación": { icono: "cerebro", color: "#6a969c", tinta: "#ffffff", linea: "No hay respuestas buenas ni malas: con esto elegimos el nivel." },
  "Ánimo y descanso": { icono: "luna", color: "#ebe6ce", tinta: "#3f6a70", linea: "El ánimo y el descanso también cuentan." },
  "Cambios en la conducta": { icono: "brujula", color: "#f4d096", tinta: "#1f3338", linea: "Algunas condiciones cambian la manera de reaccionar. Saberlo evita actividades que generen malestar." },
  "Actividades cotidianas": { icono: "casa", color: "#3f6a70", tinta: "#ffffff", linea: "Si alguna nunca estuvo a su cargo, también hay una opción para eso. No significa que haya una dificultad." },
  "Cuidado personal": { icono: "mano", color: "#e8b5a1", tinta: "#1f3338", linea: "Para elegir actividades cómodas y realistas." },
  "Movimiento y seguridad": { icono: "equilibrio", color: "#f4d096", tinta: "#1f3338", linea: "Para elegir ejercicios que se puedan hacer con seguridad." },
  "Alimentación e hidratación": { icono: "manzana", color: "#ebe6ce", tinta: "#3f6a70", linea: "Solo lo que hay que cuidar al comer. No cambiamos dietas indicadas por profesionales." },
  "Rutina y vida social": { icono: "reloj", color: "#6a969c", tinta: "#ffffff", linea: "Cómo es un día común." },
  "Gustos e intereses": { icono: "estrella", color: "#f4d096", tinta: "#1f3338", linea: "Empezamos por lo más importante: lo que da gusto hacer." },
};

const respaldo: CategoriaCuestionario = { icono: "persona", color: "#6a969c", tinta: "#ffffff", linea: "" };

export function categoriaDe(modulo: string | undefined): CategoriaCuestionario {
  return (modulo && categorias[modulo]) || respaldo;
}

// Mensajes breves de ánimo al empezar una categoría nueva (según cuántas
// ya se completaron).
export function mensajeDeAnimo(completadas: number, total: number): string | null {
  if (completadas === 0) return null;
  const faltan = total - completadas;
  if (faltan === 1) return "¡Última parte! Ya casi terminamos.";
  if (faltan === 2) return "Solo quedan dos partes.";
  // Solo la parte que cruza la mitad lo dice; las demás tienen su propia frase.
  if (completadas / total >= 0.5 && (completadas - 1) / total < 0.5) return "¡Ya pasaste la mitad! Se guarda solo: si necesitás una pausa, podés seguir después.";
  const frases = [
    "¡Gracias! Cada respuesta nos ayuda a elegir mejor.",
    "Vas a tu ritmo, y se guarda solo.",
    "¡Muy bien! Seguimos.",
    "Esto nos ayuda a que las actividades sean seguras.",
    "Gracias por tu paciencia.",
    "Cada parte nos acerca a un plan a la medida.",
    "Si necesitás una pausa, podés seguir después.",
    "Vamos muy bien.",
  ];
  return frases[(completadas - 1) % frases.length];
}
