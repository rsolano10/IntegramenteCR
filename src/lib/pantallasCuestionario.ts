import type { Answers, Question } from "./onboardingSchema";
import { nombreConTratamiento, participanteEsRespondente } from "./respondentVoice";

// Preguntas que se responden juntas, en una sola pantalla del cuestionario.
// Cada una sigue siendo una pregunta aparte (mismo id, mismos valores): en
// la ficha, en el Perfil y al tocar «Editar» se ven de a una, como siempre.
export interface GrupoPantalla {
  id: "diagnostico" | "cotidianas" | "cuidado_personal";
  preguntas: string[];
  /** Encabezado propio; sin él, manda el título de la primera pregunta. */
  titulo?: (a: Answers) => string;
}

export const GRUPOS_PANTALLA: GrupoPantalla[] = [
  // El diagnóstico y, debajo, cómo se lo explicaron (opcional).
  { id: "diagnostico", preguntas: ["diagnostico_cognitivo_informado", "diagnostico_texto_usuario"] },
  {
    id: "cotidianas",
    preguntas: ["avdi_finanzas", "avdi_compras_organizacion", "avdi_preparacion_alimentos", "avdi_telefono", "avdi_agenda_responsabilidades"],
    titulo: (a) => (participanteEsRespondente(a) ? "¿Cómo hacés estas actividades?" : `¿Cómo hace ${nombreConTratamiento(a)} estas actividades?`),
  },
  {
    id: "cuidado_personal",
    preguntas: ["avdb_bano_aseo", "avdb_vestido", "avdb_alimentacion", "avdb_uso_bano"],
    titulo: (a) => (participanteEsRespondente(a) ? "¿Qué apoyo necesitás en tu cuidado personal?" : `¿Qué apoyo necesita ${nombreConTratamiento(a)} en su cuidado personal?`),
  },
];

export interface Pantalla {
  grupo: GrupoPantalla | null;
  preguntas: Question[];
  /** Posición de la primera y la última en la lista. */
  desde: number;
  hasta: number;
}

// La pantalla a la que pertenece la pregunta en la posición `i`: ella sola,
// o las de su grupo que están seguidas en la lista.
export function pantallaEn(lista: Question[], i: number): Pantalla | null {
  const q = lista[i];
  if (!q) return null;
  const grupo = GRUPOS_PANTALLA.find((g) => g.preguntas.includes(q.id)) ?? null;
  if (!grupo) return { grupo, preguntas: [q], desde: i, hasta: i };
  let desde = i;
  let hasta = i;
  while (desde > 0 && grupo.preguntas.includes(lista[desde - 1].id)) desde--;
  while (hasta < lista.length - 1 && grupo.preguntas.includes(lista[hasta + 1].id)) hasta++;
  return { grupo, preguntas: lista.slice(desde, hasta + 1), desde, hasta };
}
