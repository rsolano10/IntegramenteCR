// §13 RES-01 — resumen personalizado de cierre del cuestionario.
//
// Implementación determinística por plantillas (no LLM sin restricciones):
// cada elemento permitido (§13) se arma a partir de un valor concreto de las
// respuestas, nunca de texto libre generado sin control. `validateFinalSummary`
// existe como red de seguridad reutilizable — hoy es redundante porque esta
// función solo puede producir salidas conformes por construcción, pero es la
// misma validación que debe aplicarse al generador LLM que ya reemplaza este
// fallback en producción (supabase/functions/generate-summary, con Gemini)
// cuando ese modelo falla o su salida no pasa `validateFinalSummary`.
import type { Answers } from "./onboardingSchema";
import { nombreConTratamiento, participanteEsRespondente } from "./respondentVoice";

const interesLabels: Record<string, string> = {
  musica: "la música",
  fotos_recuerdos: "ver fotografías y recordar momentos",
  conversar: "conversar y compartir",
  leer: "la lectura",
  escribir: "escribir",
  cocinar: "la cocina",
  jardineria: "la jardinería",
  caminar: "caminar",
  bailar: "bailar",
  pintar_manualidades: "las manualidades",
  juegos_mesa: "los juegos de mesa",
  deportes_ver: "ver deportes",
  religioso_espiritual: "las actividades espirituales",
  cuidar_animales: "cuidar animales",
  television_peliculas: "ver televisión",
};

function pickIntereses(a: Answers): string {
  const raw = Array.isArray(a.intereses_actuales) ? a.intereses_actuales : [];
  const picked = raw.map((v) => interesLabels[v]).filter((x): x is string => !!x).slice(0, 2);
  if (picked.length === 0) return "";
  return picked.length === 1 ? picked[0] : `${picked[0]} y ${picked[1]}`;
}

// Cada frase en dos voces: [de la persona, a vos]. Con voz propia (la
// persona responde por sí misma) el resumen le habla de vos de punta a punta.
type Par = readonly [string, string];
const voz = (par: Par, vos: boolean) => (vos ? par[1] : par[0]);

function pickFortaleza(a: Answers, vos: boolean): string {
  if (a.interes_iniciativa === "conserva_inicia") return voz(["conserva iniciativa propia para participar en actividades", "conservás iniciativa propia para participar en actividades"], vos);
  if (a.participacion_actividades_cotidianas === "iniciativa_propia") return voz(["participa por iniciativa propia en tareas cotidianas", "participás por iniciativa propia en tareas cotidianas"], vos);
  if (a.estructura_rutina_diaria === "estable") return voz(["mantiene una rutina diaria bastante estable", "mantenés una rutina diaria bastante estable"], vos);
  if (a.percepcion_compania === "satisfecho") return voz(["disfruta del contacto y la compañía de quienes le rodean", "disfrutás del contacto y la compañía de quienes te rodean"], vos);
  if (a.comprension_consignas === "varios_pasos") return voz(["comprende bien instrucciones con varios pasos", "comprendés bien instrucciones con varios pasos"], vos);
  if (a.disposicion_movimiento === "le_gusta_participa") return voz(["le gusta participar en actividades de movimiento", "te gusta participar en actividades de movimiento"], vos);
  return voz(["muestra disposición para participar en las actividades que se le proponen", "tenés disposición para participar en las actividades que te proponemos"], vos);
}

function pickNecesidadApoyo(a: Answers, vos: boolean): string {
  if (a.comprension_consignas === "otra_guia_completa") return voz(["necesita que otra persona le guíe durante toda la actividad", "te ayuda que otra persona te guíe durante toda la actividad"], vos);
  if (a.comprension_consignas === "una_instruccion_demostracion") return voz(["se beneficia de una instrucción a la vez y una demostración", "te sirve una instrucción a la vez y una demostración"], vos);
  if (a.comprension_consignas === "uno_dos_pasos") return voz(["se beneficia de instrucciones breves, de uno o dos pasos", "te sirven instrucciones breves, de uno o dos pasos"], vos);
  if (["ayuda_directa", "otra_persona"].includes(a.avdi_preparacion_alimentos as string)) return voz(["necesita apoyo para preparar alimentos", "necesitás apoyo para preparar alimentos"], vos);
  if (["necesita_sostenido", "no_puede_pie"].includes(a.equilibrio_de_pie as string)) return voz(["necesita acompañamiento para mantenerse de pie con seguridad", "necesitás acompañamiento para mantenerte de pie con seguridad"], vos);
  if (typeof a.origen_cambio_funcional === "string" && a.origen_cambio_funcional) return voz(["se beneficia de recordatorios para organizar algunas tareas cotidianas", "te sirven recordatorios para organizar algunas tareas cotidianas"], vos);
  return voz(["se beneficia de recordatorios y acompañamiento para organizar algunas actividades", "te sirven recordatorios y acompañamiento para organizar algunas actividades"], vos);
}

// Único elemento opcional del resumen (§13, punto 4: "si existe") — se omite
// por completo cuando no hay ninguna consideración relevante, en vez de
// forzar una frase de seguridad genérica.
function pickSeguridad(a: Answers, vos: boolean): string | null {
  if (a.movilidad_dentro_casa === "baston") return voz(["utiliza bastón para caminar", "usás bastón para caminar"], vos);
  if (a.movilidad_dentro_casa === "andadera") return voz(["utiliza andadera para caminar", "usás andadera para caminar"], vos);
  const caidaRelevante = Array.isArray(a.consecuencias_caida) && a.consecuencias_caida.some((v) => v !== "no" && v !== "no_se");
  if (caidaRelevante) return "conviene tomar precauciones adicionales al caminar, dado un episodio reciente";
  if (a.respuesta_demanda_cognitiva === "cansa_despues" || a.respuesta_demanda_cognitiva === "frustra_sobrecarga") {
    return voz(["suele cansarse después de varios minutos de actividad", "solés cansarte después de varios minutos de actividad"], vos);
  }
  return null;
}

function pickAcompanamiento(a: Answers, vos: boolean): string {
  switch (a.disponibilidad_acompanante) {
    case "diario":
      return voz(["cuenta con acompañamiento familiar todos o casi todos los días", "contás con acompañamiento familiar todos o casi todos los días"], vos);
    case "varias_semana":
      return voz(["cuenta con acompañamiento familiar varias veces por semana", "contás con acompañamiento familiar varias veces por semana"], vos);
    case "ocasional":
      return voz(["cuenta con acompañamiento familiar de forma ocasional", "contás con acompañamiento familiar de forma ocasional"], vos);
    case "sin_acompanante":
      return voz(["por ahora no cuenta con una persona disponible para acompañarle en algunas actividades", "por ahora no contás con una persona disponible para acompañarte en algunas actividades"], vos);
    default:
      return voz(["iremos conociendo con quién cuenta para acompañarle en algunas actividades", "iremos conociendo con quién contás para acompañarte en algunas actividades"], vos);
  }
}

export function buildFinalSummary(a: Answers): string {
  const nombre = nombreConTratamiento(a);
  const esPropia = participanteEsRespondente(a);
  const intereses = pickIntereses(a);
  const fortaleza = pickFortaleza(a, esPropia);
  const necesidad = pickNecesidadApoyo(a, esPropia);
  const seguridad = pickSeguridad(a, esPropia);
  const acompanamiento = pickAcompanamiento(a, esPropia);

  const s1 = esPropia ? "Nos encantó conocerte un poco más." : `Nos encantó conocer un poco más sobre ${nombre}.`;
  const s2 = intereses
    ? esPropia
      ? `Sos una persona que disfruta ${intereses}.`
      : `Es una persona que disfruta ${intereses}.`
    : esPropia
      ? "Iremos conociendo mejor tus gustos en las próximas semanas."
      : `Iremos conociendo mejor los gustos de ${nombre} en las próximas semanas.`;
  const s3 = `Actualmente ${fortaleza}, aunque ${necesidad}.`;
  const s4 = seguridad ? `También tomaremos en cuenta que ${seguridad}.` : null;
  const s5 = `Como ${acompanamiento}, combinaremos actividades que ${esPropia ? "podés" : "pueda"} realizar sin ayuda con otras para compartir.`;
  const s6 = esPropia
    ? "Prepararemos tu Plan de Salud Cerebral a partir de tus capacidades actuales, tus necesidades de apoyo y las experiencias que han sido significativas para vos."
    : `Prepararemos el Plan de Salud Cerebral de ${nombre} a partir de sus capacidades actuales, sus necesidades de apoyo y las experiencias que han sido significativas en su vida.`;

  return [s1, s2, s3, s4, s5, s6].filter((x): x is string => !!x).join(" ");
}

// La misma información, para el equipo: en tercera persona y por partes
// (la versión de arriba está escrita para la familia: «Nos encantó conocer…»).
export function buildResumenClinico(a: Answers): { etiqueta: string; texto: string }[] {
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const intereses = pickIntereses(a);
  const seguridad = pickSeguridad(a, false);
  return [
    { etiqueta: "Le gusta", texto: intereses ? cap(intereses) : "Sin datos todavía" },
    { etiqueta: "Fortalezas", texto: cap(pickFortaleza(a, false)) },
    { etiqueta: "Necesita apoyo", texto: cap(pickNecesidadApoyo(a, false)) },
    ...(seguridad ? [{ etiqueta: "Seguridad", texto: cap(seguridad) }] : []),
    { etiqueta: "Acompañamiento", texto: cap(pickAcompanamiento(a, false)) },
  ];
}

const FORBIDDEN_PATTERNS = [
  /\bverde\b/i,
  /\bamarillo\b/i,
  /\brojo\b/i,
  /alucinaci/i,
  /delirio/i,
  /desinhibici/i,
  /diagn[oó]stic/i,
  /garantiz/i,
  /promet/i,
  /sustituye la atenci[oó]n profesional|reemplaza (la|una) (atenci[oó]n|valoraci[oó]n)/i,
];

// Red de seguridad reutilizable para cualquier generador de RES-01 (§13):
// rechaza (no recorta) una salida que viole alguna de las reglas duras.
export function validateFinalSummary(text: string): boolean {
  if (!text.trim() || text.length > 1200) return false;
  return !FORBIDDEN_PATTERNS.some((re) => re.test(text));
}

// La voz del resumen (guía de voz, business/guia-de-voz.md): con voz propia, ni
// tercera persona ni el nombre; para la familia, nunca «ustedes». El
// resumen de la IA que no la respeta se descarta y queda el de plantillas.
export function respetaVoz(summary: string, esPropia: boolean, nombre?: string): boolean {
  // Límites de palabra con letras acentuadas (\b no las reconoce).
  const palabra = (alternativas: string, flags = "u") => new RegExp(`(?<!\\p{L})(?:${alternativas})(?!\\p{L})`, flags);
  if (palabra("tú|usted|él o ella", "iu").test(summary)) return false;
  if (esPropia) {
    const n = nombre?.trim().split(/\s+/)[0];
    if (n && palabra(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(summary)) return false;
    return !palabra("muestra|necesita|se beneficia|utiliza|cuenta con|suele|se le|acompañarle|su plan|sus capacidades|Es una persona").test(summary);
  }
  return !palabra("ustedes", "iu").test(summary);
}
