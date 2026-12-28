import { applicableQuestions, groupAnswerableByModule, type Answers, type Question } from "./onboardingSchema";

// Cuándo se hace cada pregunta del cuestionario. Decisión del 2026-12-28,
// pendiente de la revisión del equipo (docs/content-review/2026-12-28-
// cuestionario-dos-tiempos.md, con el porqué de cada una):
//   inicio  → antes del plan: cambia la primera semana o evita un riesgo.
//   semana  → de a tres por día, después de inscribirse (PreguntasCortas).
//   uso     → cuando hace falta: las comidas, al activar Nutrición.
//   retirada→ ya no se pregunta. Las respuestas que existen se siguen viendo.
//
// Regla: nada de seguridad puede quedar para la semana. Lo que dispara una
// alerta (alertsEngine.ts) va al inicio, o al inicio en cuanto la persona
// marca esa situación en «situaciones_actuales». Lo prueba
// momentosCuestionario.test.ts.
export type Momento = "inicio" | "semana" | "uso" | "retirada";

const INICIO = [
  // Quién es
  "rol_respondente", "relacion_otro", "nombre_participante", "tratamiento_preferido", "tratamiento_genero", "whatsapp_telefono", "edad",
  // Qué le gusta y quién acompaña
  "intereses_actuales", "otro_interes_actual", "metas_funcionales", "metas_funcionales_otra", "disponibilidad_acompanante", "convivencia_actual", "frecuencia_apoyo", "mejor_momento_dia",
  // Salud
  "antecedentes_medicos", "otro_antecedente_medico", "vista_oido", "eventos_salud_ultimo_anio", "manejo_medicamentos", "cantidad_medicamentos", "medicamentos_riesgo_caida",
  "cambio_agudo_reportado", "inicio_cambio_agudo", "indicadores_cambio_agudo", "situaciones_actuales",
  // Diagnóstico
  "estado_diagnostico_cognitivo", "diagnostico_cognitivo_informado", "diagnostico_texto_usuario", "etapa_demencia_informada", "otra_clasificacion_demencia", "otro_diagnostico_cognitivo",
  "motivo_sin_diagnostico", "motivo_sin_diagnostico_otro", "cambio_cognitivo_sin_diagnostico", "preocupacion_principal", "preocupacion_otra",
  // Memoria, atención y comunicación
  "memoria_reciente_funcional", "atencion_funcional", "comprension_consignas", "organizacion_decisiones", "comunicacion_expresiva",
  // Conducta (solo si aplica)
  "cambios_conductuales", "riesgo_conductual",
  // Actividades cotidianas y cuidado personal
  "avdi_finanzas", "avdi_compras_organizacion", "avdi_preparacion_alimentos", "avdi_telefono", "avdi_agenda_responsabilidades", "riesgo_cocina",
  "avdb_bano_aseo", "avdb_vestido", "avdb_alimentacion", "avdb_uso_bano",
  // Movimiento
  "movilidad_dentro_casa", "levantarse_silla", "equilibrio_de_pie", "control_postural_sentado", "movilidad_extremidades", "caidas_ultimos_6_meses", "consecuencias_caida", "valoracion_posterior_caida",
  "sintomas_durante_movimiento", "intensidad_sintomas_movimiento", "zonas_limitacion_fisica", "restriccion_profesional_ejercicio", "movimientos_restringidos", "restriccion_texto_usuario", "disposicion_movimiento",
  // Comer sin riesgo
  "indicaciones_alimentarias", "otra_indicacion_alimentaria", "alergias_alimentarias", "alergias_alimentarias_otra", "dificultades_alimentacion", "valoracion_deglucion",
];

// En el orden en que se preguntan: primero lo que más pesa para el equipo.
export const SEMANA = [
  "regularidad_alimentacion", "cambio_apetito", "perdida_peso_no_intencional", "valoracion_perdida_peso", "patron_hidratacion", "posibles_signos_baja_hidratacion", "apoyo_durante_alimentacion",
  "estado_emocional_actual", "interes_iniciativa", "patron_sueno", "impacto_diurno_sueno", "impacto_cambios_conductuales",
  "errores_medicacion", "control_orina", "consumo_alcohol", "conduce_vehiculo",
  "seguridad_casa", "movilidad_fuera_casa", "frecuencia_actividad_fisica", "preferencias_actividad_fisica",
  "cambio_desempeno", "actividades_con_cambio", "tipos_cambio_desempeno", "origen_cambio_funcional", "evolucion_dependencia_basica",
  "respuesta_demanda_cognitiva", "conciencia_diagnostico", "tiempo_desde_diagnostico", "tiempo_evolucion_cognitiva", "patron_evolucion_cognitiva", "valoracion_cognitiva_conocida", "estado_valoracion_cognitiva", "etapa_proceso_valoracion",
  "estructura_rutina_diaria", "frecuencia_contacto_social", "percepcion_compania",
  "ocupacion_principal", "temas_historia_significativa", "otro_tema_biografico", "existen_intereses_previos", "intereses_previos_texto", "escolaridad",
];

export const USO = ["preferencias_alimentarias", "preferencias_alimentarias_otra", "responsable_preparacion_alimentos", "variedad_alimentaria"];

const RETIRADAS = [
  "situacion_ocupacional_actual", "salud_general_percibida", "cambios_posteriores_evento",
  "autonomia_reportada_dcl", "areas_apoyo_demencia", "relacion_diagnostico_cognicion", "motivo_valoracion_actual", "objetivo_preventivo", "profesional_referente",
  "repeticion_perdida_hilo", "duracion_actividad_fisica", "origen_dificultad_masticacion",
  "frecuencia_estimulacion_cognitiva", "forma_participacion_cognitiva", "actividades_predominantes", "participacion_actividades_cotidianas", "frecuencia_salidas", "barreras_para_salir", "cambio_nivel_participacion", "motivos_disminucion_participacion",
];

export const BASE: Record<string, Momento> = Object.fromEntries([
  ...INICIO.map((id) => [id, "inicio"]),
  ...SEMANA.map((id) => [id, "semana"]),
  ...USO.map((id) => [id, "uso"]),
  ...RETIRADAS.map((id) => [id, "retirada"]),
]);

// Lo que se marca en «situaciones_actuales» adelanta su detalle al inicio.
export const DETALLE_SITUACION: Record<string, string[]> = {
  come_menos: ["regularidad_alimentacion", "cambio_apetito", "perdida_peso_no_intencional", "valoracion_perdida_peso"],
  toma_poco_liquido: ["patron_hidratacion", "posibles_signos_baja_hidratacion"],
  duerme_mal: ["patron_sueno", "impacto_diurno_sueno"],
  animo_bajo: ["estado_emocional_actual", "interes_iniciativa"],
  medicamentos: ["errores_medicacion"],
  orina: ["control_orina"],
  conduce: ["conduce_vehiculo"],
};

export function momentoDe(id: string, a: Answers): Momento {
  const marcadas = Array.isArray(a.situaciones_actuales) ? a.situaciones_actuales : [];
  if (marcadas.some((s) => DETALLE_SITUACION[s]?.includes(id))) return "inicio";
  // Manejar es un hecho, no algo que se pase por alto: sin marcarlo, no se
  // vuelve a preguntar. «No lo sé» sí.
  if (id === "conduce_vehiculo" && marcadas.length > 0 && !marcadas.includes("no_se")) return "retirada";
  // Sin cambios que contar, preguntar desde cuándo y cómo avanzan no tiene sentido.
  if (id === "tiempo_evolucion_cognitiva" || id === "patron_evolucion_cognitiva") {
    if (a.estado_diagnostico_cognitivo === "no" && (a.motivo_sin_diagnostico === "prevenir" || a.cambio_cognitivo_sin_diagnostico === "sin_cambios")) return "retirada";
    if (id === "patron_evolucion_cognitiva" && a.tiempo_evolucion_cognitiva === "sin_cambios") return "retirada";
  }
  // Para quien quiere prevenir, la preocupación repite el motivo.
  if (id === "preocupacion_principal" && a.motivo_sin_diagnostico === "prevenir") return "retirada";
  return BASE[id] ?? "inicio";
}

export function respondida(q: Pick<Question, "id">, a: Answers): boolean {
  const v = a[q.id];
  return Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.trim() !== "";
}

// Las pantallas del cuestionario inicial: la bienvenida y lo esencial. Las
// presentaciones de cada parte ya no son pantallas aparte: su frase va
// arriba de la primera pregunta (categoriasCuestionario.ts).
export function preguntasDeInicio(a: Answers): Question[] {
  return applicableQuestions(a).filter((q) => (q.type === "info" ? q.id === "bienvenida" || q.id === "muestra_actividad" : momentoDe(q.id, a) === "inicio"));
}

// Los textos libres son opcionales: no cuentan como pendientes, salvo la
// ocupación (que se pregunta una vez).
const cuenta = (q: Question, a: Answers) => q.type !== "info" && !respondida(q, a);

/** Lo que falta contar, en orden. */
export function pendientesDeSemana(a: Answers): Question[] {
  const lista = new Map(applicableQuestions(a).map((q) => [q.id, q]));
  return SEMANA.map((id) => lista.get(id)).filter((q): q is Question => !!q && cuenta(q, a) && momentoDe(q.id, a) !== "retirada");
}

export function pendientesDeUso(a: Answers): Question[] {
  return applicableQuestions(a).filter((q) => USO.includes(q.id) && cuenta(q, a));
}

/** En la ficha y el perfil no se muestran las retiradas que nadie respondió. */
export function seMuestra(q: Question, a: Answers): boolean {
  return respondida(q, a) || momentoDe(q.id, a) !== "retirada";
}

/** «Lo que nos contaron», por tema, sin las retiradas que nadie respondió. */
export function respuestasPorTema(a: Answers): { module: string; questions: Question[] }[] {
  return groupAnswerableByModule(a)
    .map((g) => ({ ...g, questions: g.questions.filter((q) => seMuestra(q, a)) }))
    .filter((g) => g.questions.length > 0);
}

export const POR_DIA = 3;
