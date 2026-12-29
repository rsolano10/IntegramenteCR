import type { TourStep } from "../components/ui/ProductTour";
import { rutaNutricion } from "./areas";

// Recorridos interactivos: la persona toca los botones de verdad y ve cada
// pantalla. Nada queda registrado. Los destinos son `data-tour` en la app.
//
// Con `paraMi` (la propia persona usa la cuenta de familia, ver paraMi.ts)
// el recorrido le habla a ella y nunca de «tu familiar».
export const familiarTourSteps = (paraMi = false): TourStep[] => [
  {
    title: "Conozcamos la app",
    body: "Es un minuto. Vas a tocar los botones de verdad, con calma: es solo para conocerla y nada queda registrado.",
  },
  {
    title: "Las actividades de hoy",
    destino: "actividades", icono: "actividades",
    tocar: true,
    opcional: true,
    body: "Acá están las de cada día. Tocá la primera para verla.",
  },
  {
    title: "Así se ve una actividad",
    destino: "empezar", icono: "empezar",
    opcional: true,
    body: paraMi
      ? "Te cuenta de qué se trata y qué necesitás. Con este botón se hace paso a paso y, al terminar, te pregunta cómo te fue."
      : "Te cuenta de qué se trata y qué necesitan. Con este botón se hace paso a paso y, al terminar, les pregunta cómo les fue.",
  },
  { title: "Mi semana", destino: "/app/plan", icono: "semana", tocar: true, body: "Ahora tocá «Mi semana»." },
  { title: "La semana completa", icono: "semana", mirar: true, body: "Acá están todos los días de la semana. Tocá uno para ver sus actividades. Cuando la semana termina, contás en tres preguntas cómo estuvo y el equipo prepara la siguiente." },
  { title: "Ayuda", destino: "/app/ayuda", icono: "clara", tocar: true, body: "Tocá «Ayuda» para conocer a Clara." },
  { title: "Preguntale a Clara", icono: "clara", mirar: true, body: "Es la asistente de la app: le escribís o le hablás para resolver dudas. Si hace falta una persona, te pasa con el equipo." },
  {
    title: "Tu cuenta",
    destino: "cuenta", icono: "cuenta",
    ir: "/app/hoy",
    body: paraMi ? "En este círculo están tu cuenta, tu perfil y los avisos en tu teléfono." : "En este círculo están tu cuenta, el perfil de la persona que acompañás y los avisos en tu teléfono.",
  },
  { title: "Avisos", destino: "avisos", icono: "avisos", opcional: true, body: "En la campana te avisamos lo de tu cuenta. El número te dice si hay algo nuevo." },
  { title: "¡Ya la conocés!", body: "Podés repetir este recorrido cuando quieras: está en tu cuenta, en «Contactanos»." },
];

export const participanteTourSteps: TourStep[] = [
  { title: "Conozcamos la app", body: "Es un minuto. Vas a tocar los botones de verdad, con calma: es solo para conocerla y nada queda registrado." },
  { title: "Tus actividades de hoy", destino: "actividades", icono: "actividades", tocar: true, opcional: true, body: "Tocá la primera para verla." },
  { title: "Así se ve una actividad", destino: "empezar", icono: "empezar", opcional: true, body: "Con este botón empezás. Vas paso a paso y, al terminar, te pregunta cómo te fue." },
  { title: "Si necesitás ayuda", destino: "pedir-ayuda", icono: "ayuda", ir: "/app/participante/hoy", body: "Este botón está siempre acá. Le avisa a quien te acompaña y te muestra a quién llamar." },
  { title: "Tu cuenta", destino: "cuenta", icono: "cuenta", body: "En este círculo podés cambiar tu foto, cerrar sesión o repetir este recorrido." },
  { title: "¡Ya la conocés!", body: "Cuando quieras, tocá la primera actividad de hoy." },
];

export const profesionalTourSteps: TourStep[] = [
  {
    title: "Bienvenida al panel clínico",
    body: "Este es el panel de IntegraMente en Casa. Te mostramos rápido cómo está organizado. Son solo unos segundos.",
  },
  {
    title: "Lo que necesita atención hoy",
    body: "Esta tarjeta agrupa lo pendiente en cuatro listas: pacientes por evaluar, conversaciones del asistente para revisar, semanas esperando tu revisión, y pacientes esperando que les asignes la próxima semana. Tocá cualquier fila para abrir el detalle. Con las familias se habla por WhatsApp, desde la ficha de cada paciente.",
  },
  {
    title: "El programa en conjunto",
    body: "Acá ves un resumen general: cuántos pacientes están activos, la distribución de los 4 ejes clínicos (cognitivo, físico, funcional y nutricional, siempre por separado y nunca combinados) y la adherencia al plan.",
  },
  {
    title: "Usuarios y Biblioteca",
    body: "En el menú, Usuarios tiene la lista completa de pacientes y cuentas vinculadas, y Biblioteca es el catálogo de recursos y actividades disponibles para armar los planes.",
  },
  {
    title: "Ya podés empezar",
    body: "Eso es todo por ahora. Cualquier paciente pendiente lo vas a ver reflejado acá mismo.",
  },
];

// El recorrido de Nutrición: la primera vez que se entra al área. `vos`: la
// propia persona usa la app.
export const nutricionTourSteps = (participante: boolean, vos: boolean): TourStep[] => {
  const menu = rutaNutricion("menu", participante);
  const mediciones = rutaNutricion("mediciones", participante);
  const ayuda = rutaNutricion("ayuda", participante);
  return [
    { title: "Conozcamos Nutrición", body: "Es un minuto. Vas a tocar los botones de verdad: nada queda registrado." },
    { title: "La comida que sigue", destino: "comida-sigue", icono: "comida", ir: menu, tocar: true, opcional: true, body: "Tocá para abrirla." },
    { title: "Acá se registra", destino: "registrar", icono: "comida", opcional: true, body: `Ves qué lleva y cómo se hace. Con este botón contás qué ${vos ? "comiste" : "comió"} y cuánto.` },
    { title: "La semana", destino: "ver-semana", icono: "semana", ir: menu, tocar: true, body: "Tocá «Ver la semana»." },
    { title: "Los siete días", icono: "semana", mirar: true, body: "El aro de cada día se llena con las comidas registradas. Tocá un día para ver su menú." },
    { title: "Este es Brote", destino: "brote", icono: "brote", ir: menu, opcional: true, body: "Crece cuando registran todos los días. Tocalo cuando quieras: hace trucos." },
    { title: "Mediciones", destino: mediciones, icono: "medir", tocar: true, body: "Ahora tocá «Mediciones»." },
    { title: vos ? "Cómo vas" : "Cómo va", icono: "medir", mirar: true, body: "La racha, el agua del día, lo que dice la nutricionista y cómo va el cuerpo." },
    { title: "Ayuda", destino: ayuda, icono: "ayuda", tocar: true, body: "Tocá «Ayuda»." },
    { title: "Una mano en la cocina", icono: "ayuda", mirar: true, body: participante ? "Ideas para cocinar, mirar tu plato y pedir ayuda." : "Ideas para cocinar, mirar el plato, preguntarle a Clara y hablar con el equipo." },
    { title: "Cambiar de área", destino: "cuenta", icono: "cuenta", ir: menu, body: "Para volver a las actividades, tocá este círculo y después «Herramientas»." },
    { title: "¡Ya la conocés!", body: participante ? "Podés repetir este recorrido desde tu cuenta." : "Podés repetir este recorrido desde tu cuenta, en «Contactanos»." },
  ].map((p) => (vos ? { ...p, body: p.body.replace("cuando registran", "cuando registrás") } : p)) as TourStep[];
};
