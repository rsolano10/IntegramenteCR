import type { Answers } from "./onboardingSchema";
import { CLAVES_CONFUSORES, revisionCognitiva, textoRevision } from "./confusores";
import type { Eje } from "./revisiones";
import { clavesSinRespuesta } from "./sinEvaluar";
import { MEDICAMENTOS_SEDANTES, POLIFARMACIA } from "./riesgoCaida";

// El expediente de un eje: lo que necesita quien valora un eje (por ejemplo,
// Gerontogimnasia el físico) y nada más.
//   - PREGUNTAS_EJE: las respuestas del cuestionario que ve. El servidor
//     filtra con la misma lista (tabla ejes_preguntas, migración
//     20261223200000): quien revisa nunca recibe el cuestionario completo.
//   - explicarEje: por qué el motor dio ese color (las mismas reglas que
//     clinicalEngine.ts y compute_clinical_tiers, con la respuesta que las
//     disparó).
//   - CRITERIOS: qué es verde, amarillo y rojo en ese eje y qué implica,
//     tomado de business/general_rules.md.

// Para escribir las preguntas con el nombre de la persona.
const BASE = ["nombre_participante", "tratamiento_preferido", "tratamiento_genero", "rol_respondente"];

export const PREGUNTAS_EJE: Record<Eje, string[]> = {
  etapa: [
    ...BASE,
    "edad",
    "escolaridad",
    // Diagnóstico
    "estado_diagnostico_cognitivo",
    "diagnostico_cognitivo_informado",
    "diagnostico_texto_usuario",
    "etapa_demencia_informada",
    "otra_clasificacion_demencia",
    "tiempo_desde_diagnostico",
    "autonomia_reportada_dcl",
    "conciencia_diagnostico",
    "areas_apoyo_demencia",
    "otro_diagnostico_cognitivo",
    "relacion_diagnostico_cognicion",
    "valoracion_cognitiva_conocida",
    "motivo_valoracion_actual",
    "etapa_proceso_valoracion",
    "motivo_sin_diagnostico",
    "objetivo_preventivo",
    "cambio_cognitivo_sin_diagnostico",
    "profesional_referente",
    "estado_valoracion_cognitiva",
    "tiempo_evolucion_cognitiva",
    "patron_evolucion_cognitiva",
    "preocupacion_principal",
    // Cognición y comunicación
    "memoria_reciente_funcional",
    "repeticion_perdida_hilo",
    "atencion_funcional",
    "comprension_consignas",
    "organizacion_decisiones",
    "comunicacion_expresiva",
  ],
  cognitivo: [
    ...BASE,
    "escolaridad",
    "estado_diagnostico_cognitivo",
    "diagnostico_cognitivo_informado",
    "etapa_demencia_informada",
    // Cognición y comunicación
    "memoria_reciente_funcional",
    "repeticion_perdida_hilo",
    "atencion_funcional",
    "comprension_consignas",
    "organizacion_decisiones",
    "comunicacion_expresiva",
    "respuesta_demanda_cognitiva",
    // Lo que puede parecer deterioro sin serlo (confusores.ts)
    "antecedentes_medicos",
    "eventos_salud_ultimo_anio",
    "vista_oido",
    "consumo_alcohol",
    "conduce_vehiculo",
    // Cambios en la conducta
    "cambios_conductuales",
    "impacto_cambios_conductuales",
    "riesgo_conductual",
    // Rutina: cuánto se estimula hoy
    "frecuencia_estimulacion_cognitiva",
    "forma_participacion_cognitiva",
  ],
  fisico: [
    ...BASE,
    "edad",
    // Salud general: lo que puede obligar a pausar el ejercicio
    "antecedentes_medicos",
    "eventos_salud_ultimo_anio",
    "cambio_agudo_reportado",
    "indicadores_cambio_agudo",
    // Medicamentos: los que dan sueño o mareo y cuántos toma (riesgo de caída)
    "manejo_medicamentos",
    "cantidad_medicamentos",
    "medicamentos_riesgo_caida",
    "vista_oido",
    "consumo_alcohol",
    "control_orina",
    "posibles_signos_baja_hidratacion",
    // Movimiento y seguridad
    "movilidad_dentro_casa",
    "movilidad_fuera_casa",
    "levantarse_silla",
    "equilibrio_de_pie",
    "control_postural_sentado",
    "movilidad_extremidades",
    "caidas_ultimos_6_meses",
    "consecuencias_caida",
    "valoracion_posterior_caida",
    "sintomas_durante_movimiento",
    "intensidad_sintomas_movimiento",
    "zonas_limitacion_fisica",
    "restriccion_profesional_ejercicio",
    "movimientos_restringidos",
    "restriccion_texto_usuario",
    "frecuencia_actividad_fisica",
    "duracion_actividad_fisica",
    "preferencias_actividad_fisica",
    "disposicion_movimiento",
    // La casa
    "seguridad_casa",
  ],
  funcional: [
    ...BASE,
    "convivencia_actual",
    "frecuencia_apoyo",
    "organizacion_decisiones",
    // Actividades cotidianas
    "avdi_finanzas",
    "avdi_compras_organizacion",
    "avdi_preparacion_alimentos",
    "riesgo_cocina",
    "avdi_telefono",
    "avdi_agenda_responsabilidades",
    "origen_cambio_funcional",
    // Cambios en la forma de hacerlas, aunque no necesite ayuda (desempeno.ts)
    "cambio_desempeno",
    "actividades_con_cambio",
    "tipos_cambio_desempeno",
    "seguridad_casa",
    "conduce_vehiculo",
    "control_orina",
    // Cuidado personal
    "avdb_bano_aseo",
    "avdb_vestido",
    "avdb_alimentacion",
    "avdb_uso_bano",
    "evolucion_dependencia_basica",
    // Rutina
    "estructura_rutina_diaria",
    "participacion_actividades_cotidianas",
  ],
  nutricional: [
    ...BASE,
    "antecedentes_medicos",
    "avdb_alimentacion",
    // Alimentación e hidratación
    "regularidad_alimentacion",
    "cambio_apetito",
    "perdida_peso_no_intencional",
    "valoracion_perdida_peso",
    "patron_hidratacion",
    "posibles_signos_baja_hidratacion",
    "consumo_alcohol",
    "indicaciones_alimentarias",
    "alergias_alimentarias",
    "alergias_alimentarias_otra",
    "otra_indicacion_alimentaria",
    "dificultades_alimentacion",
    "origen_dificultad_masticacion",
    "valoracion_deglucion",
    "apoyo_durante_alimentacion",
    "responsable_preparacion_alimentos",
    "variedad_alimentaria",
    "preferencias_alimentarias",
    "preferencias_alimentarias_otra",
  ],
};

// Otros ejes que importan para decidir (solo su color, nunca sus respuestas).
export const CRUCE_EJE: Record<Eje, Eje[]> = {
  etapa: ["cognitivo"],
  cognitivo: ["fisico"],
  fisico: ["cognitivo"],
  funcional: ["cognitivo", "fisico"],
  nutricional: ["funcional"],
};

// Módulos de actividades que trabajan cada eje (para la evidencia en casa).
export const MODULOS_EJE: Record<Eje, string[]> = {
  etapa: ["cognicion", "reminiscencia"],
  cognitivo: ["cognicion", "reminiscencia", "musica", "sentidos"],
  fisico: ["gerontogimnasia", "movimiento"],
  funcional: ["vida_diaria", "sentidos", "musica"],
  nutricional: ["nutricion"],
};

// ─── Por qué el motor dio ese color ───
export type Color = "verde" | "amarillo" | "rojo";
export interface Motivo {
  nivel: "amarillo" | "rojo";
  // Las preguntas cuya respuesta disparó la regla.
  claves: string[];
  // Cuando la regla junta varias respuestas (por ejemplo, contar AVDI).
  nota?: string;
}

const es = (a: Answers, k: string, vals: string[]) => typeof a[k] === "string" && vals.includes(a[k] as string);
const incluye = (a: Answers, k: string, vals: string[]) => Array.isArray(a[k]) && (a[k] as string[]).some((v) => vals.includes(v));
const largo = (a: Answers, k: string) => (Array.isArray(a[k]) ? (a[k] as unknown[]).length : 0);

function regla(out: Motivo[], nivel: Motivo["nivel"], cumple: boolean, claves: string[], nota?: string) {
  if (cumple) out.push({ nivel, claves, ...(nota ? { nota } : {}) });
}

const AVDI = ["avdi_finanzas", "avdi_compras_organizacion", "avdi_preparacion_alimentos", "avdi_telefono", "avdi_agenda_responsabilidades"];
const AVDB = ["avdb_bano_aseo", "avdb_vestido", "avdb_alimentacion", "avdb_uso_bano"];

// Las reglas que se cumplen, de las más fuertes a las más leves. La etapa no
// la calcula el motor con reglas de color: sale del diagnóstico informado.
export function explicarEje(a: Answers, eje: Eje): Motivo[] {
  const m: Motivo[] = [];
  if (eje === "cognitivo") {
    regla(m, "rojo", es(a, "memoria_reciente_funcional", ["recordatorio_constante"]), ["memoria_reciente_funcional"]);
    regla(m, "rojo", es(a, "atencion_funcional", ["periodos_muy_cortos"]), ["atencion_funcional"]);
    regla(m, "rojo", es(a, "organizacion_decisiones", ["otra_decide"]), ["organizacion_decisiones"]);
    // Comprensión y comunicación: si todo el rojo puede deberse a otra causa
    // (derrame, Parkinson, vista u oído), amarillo hasta revisarlo.
    const rev = revisionCognitiva(a);
    const nivelConf: Motivo["nivel"] = rev ? "amarillo" : "rojo";
    const notaConf = rev ? textoRevision(rev) : undefined;
    const confClaves = rev ? CLAVES_CONFUSORES.filter((k) => a[k] !== undefined) : [];
    regla(m, nivelConf, es(a, "comprension_consignas", ["otra_guia_completa"]), ["comprension_consignas", ...confClaves], notaConf);
    regla(m, nivelConf, es(a, "comunicacion_expresiva", ["palabras_gestos", "muchas_dificultades"]), ["comunicacion_expresiva", ...confClaves], notaConf);
    regla(m, "amarillo", es(a, "memoria_reciente_funcional", ["olvida_frecuente"]), ["memoria_reciente_funcional"]);
    regla(m, "amarillo", es(a, "atencion_funcional", ["necesita_retomar"]), ["atencion_funcional"]);
    regla(m, "amarillo", es(a, "comprension_consignas", ["uno_dos_pasos", "una_instruccion_demostracion"]), ["comprension_consignas"]);
    regla(m, "amarillo", es(a, "organizacion_decisiones", ["necesita_opciones"]), ["organizacion_decisiones"]);
    regla(m, "amarillo", es(a, "comunicacion_expresiva", ["frases_cortas"]), ["comunicacion_expresiva"]);
  } else if (eje === "fisico") {
    regla(m, "rojo", es(a, "levantarse_silla", ["ayuda_fisica", "no_logra"]), ["levantarse_silla"]);
    regla(m, "rojo", es(a, "equilibrio_de_pie", ["necesita_sostenido", "no_puede_pie"]), ["equilibrio_de_pie"]);
    regla(m, "rojo", es(a, "movilidad_dentro_casa", ["silla_ruedas", "cama"]), ["movilidad_dentro_casa"]);
    regla(m, "rojo", es(a, "caidas_ultimos_6_meses", ["varias_veces"]), ["caidas_ultimos_6_meses"]);
    regla(m, "rojo", es(a, "movilidad_extremidades", ["muy_limitados"]), ["movilidad_extremidades"]);
    // Riesgo de caída (riesgoCaida.ts): antecedente + medicamentos que dan
    // sueño o mareo, o 5 o más medicamentos.
    const meds = Array.isArray(a.medicamentos_riesgo_caida) ? a.medicamentos_riesgo_caida : [];
    const sedantes = meds.some((x) => MEDICAMENTOS_SEDANTES.includes(x));
    const polifarmacia = es(a, "cantidad_medicamentos", POLIFARMACIA);
    const antecedente = ["caidas_ultimos_6_meses", "equilibrio_de_pie", "levantarse_silla", "disposicion_movimiento"].filter((k) =>
      es(a, k, k === "caidas_ultimos_6_meses" ? ["casi_cae", "una_vez"] : k === "equilibrio_de_pie" ? ["pierde_a_veces", "necesita_sostenido", "no_puede_pie"] : k === "levantarse_silla" ? ["supervision", "ayuda_fisica", "no_logra"] : ["temor_caerse"]),
    );
    const medsClaves = [...(sedantes ? ["medicamentos_riesgo_caida"] : []), ...(polifarmacia ? ["cantidad_medicamentos"] : [])];
    regla(m, "rojo", antecedente.length > 0 && medsClaves.length > 0, [...antecedente, ...medsClaves], "Riesgo de caída alto: antecedente y medicamentos que dan sueño o mareo, o 5 o más medicamentos. Sentado hasta que un profesional fije la ruta.");
    regla(m, "amarillo", es(a, "movilidad_dentro_casa", ["baston", "andadera"]), ["movilidad_dentro_casa"]);
    regla(m, "amarillo", es(a, "levantarse_silla", ["supervision", "apoyandose"]), ["levantarse_silla"]);
    regla(m, "amarillo", es(a, "equilibrio_de_pie", ["estable_apoyo_cerca", "pierde_a_veces"]), ["equilibrio_de_pie"]);
    regla(m, "amarillo", es(a, "caidas_ultimos_6_meses", ["casi_cae", "una_vez"]), ["caidas_ultimos_6_meses"]);
    regla(m, "amarillo", es(a, "intensidad_sintomas_movimiento", ["leves_ocasionales"]), ["intensidad_sintomas_movimiento"]);
    regla(m, "amarillo", es(a, "disposicion_movimiento", ["temor_caerse"]), ["disposicion_movimiento"]);
    regla(m, "amarillo", largo(a, "movimientos_restringidos") > 0, ["movimientos_restringidos"]);
    const riesgoMeds = meds.some((x) => [...MEDICAMENTOS_SEDANTES, "presion", "azucar"].includes(x));
    regla(m, "amarillo", riesgoMeds || polifarmacia, [...(riesgoMeds ? ["medicamentos_riesgo_caida"] : []), ...(polifarmacia ? ["cantidad_medicamentos"] : [])], "Medicamentos que pueden dar mareo o bajar la presión o el azúcar.");
  } else if (eje === "funcional") {
    const directa = AVDI.filter((k) => es(a, k, ["ayuda_directa", "otra_persona"]));
    const recordatorios = AVDI.filter((k) => es(a, k, ["recordatorios_supervision"]));
    const basicas = AVDB.filter((k) => es(a, k, ["ayuda_parcial", "otra_persona"]));
    regla(m, "rojo", directa.length >= 2, directa, `Ayuda directa en ${directa.length} actividades instrumentales (rojo desde 2)`);
    regla(m, "rojo", basicas.length > 0, basicas, "Necesita ayuda en una actividad básica");
    regla(m, "rojo", es(a, "organizacion_decisiones", ["otra_decide"]), ["organizacion_decisiones"]);
    regla(m, "amarillo", recordatorios.length >= 1, recordatorios, "Recordatorios o supervisión en actividades instrumentales");
    regla(m, "amarillo", directa.length === 1, directa, "Ayuda directa en 1 actividad instrumental");
  } else if (eje === "nutricional") {
    const deglucion = incluye(a, "dificultades_alimentacion", ["tose", "atraganta", "alimento_no_pasa", "voz_cambia", "guarda_comida"]);
    regla(m, "rojo", deglucion && a.valoracion_deglucion !== "si_indicaciones", ["dificultades_alimentacion", "valoracion_deglucion"], "Señales al tragar sin indicaciones de un profesional");
    regla(m, "rojo", es(a, "perdida_peso_no_intencional", ["si_evidente"]), ["perdida_peso_no_intencional"]);
    regla(m, "rojo", es(a, "cambio_apetito", ["disminuido_importante"]), ["cambio_apetito"]);
    regla(m, "rojo", es(a, "regularidad_alimentacion", ["come_poco_rechaza"]), ["regularidad_alimentacion"]);
    regla(m, "rojo", es(a, "apoyo_durante_alimentacion", ["ayuda_fisica_parcial", "otra_alimenta"]), ["apoyo_durante_alimentacion"]);
    regla(m, "rojo", incluye(a, "indicaciones_alimentarias", ["renal", "restriccion_liquidos"]), ["indicaciones_alimentarias"]);
    regla(m, "amarillo", es(a, "regularidad_alimentacion", ["salta_comidas"]), ["regularidad_alimentacion"]);
    regla(m, "amarillo", es(a, "apoyo_durante_alimentacion", ["recordatorios", "otra_prepara"]), ["apoyo_durante_alimentacion"]);
    regla(m, "amarillo", es(a, "patron_hidratacion", ["toma_poco"]), ["patron_hidratacion"]);
    regla(m, "amarillo", incluye(a, "indicaciones_alimentarias", ["diabetes", "baja_sal", "colesterol", "sin_gluten", "textura_modificada", "otra"]), ["indicaciones_alimentarias"]);
    regla(m, "amarillo", incluye(a, "dificultades_alimentacion", ["masticar"]), ["dificultades_alimentacion"]);
    regla(m, "amarillo", es(a, "variedad_alimentaria", ["variedad_limitada", "siempre_lo_mismo"]), ["variedad_alimentaria"]);
  }
  if (eje !== "etapa") {
    const faltan = clavesSinRespuesta(a, eje);
    regla(m, "amarillo", faltan.length > 0, faltan, "Sin respuesta o «No lo sé»: por prudencia no puede ser verde hasta saberlo.");
  }
  return m;
}

// El color que surge de los motivos (rojo manda sobre amarillo).
export function colorDeMotivos(m: Motivo[]): Color {
  if (m.some((x) => x.nivel === "rojo")) return "rojo";
  if (m.some((x) => x.nivel === "amarillo")) return "amarillo";
  return "verde";
}

// ─── Criterios (business/general_rules.md §8.1, §8.4, §9.11–9.13, §10.6, §7) ───
export interface Criterio {
  valor: string;
  criterios: string;
  implica?: string;
}
export const CRITERIOS: Record<Eje, { niveles: Criterio[]; notas: string[] }> = {
  etapa: {
    niveles: [
      { valor: "preventivo", criterios: "Sin diagnóstico cognitivo y sin cambios que interfieran con la vida diaria." },
      { valor: "dcl", criterios: "Deterioro cognitivo leve informado por un profesional." },
      { valor: "leve", criterios: "Síndrome demencial informado en etapa leve o inicial." },
      { valor: "moderada", criterios: "Síndrome demencial informado en etapa moderada." },
      { valor: "avanzada", criterios: "Síndrome demencial informado en etapa avanzada." },
    ],
    notas: [
      "Nunca deducir «DCL» o «demencia» a partir del cuestionario: la etapa sale del diagnóstico informado.",
      "DCL con dependencia alta: no cambiar el diagnóstico; pedir una revisión funcional más profunda.",
    ],
  },
  cognitivo: {
    niveles: [
      {
        valor: "verde",
        criterios:
          "Memoria estable u olvidos resueltos con recordatorios ocasionales; atención preservada o distracción leve; comprende instrucciones de varios pasos; organiza por sí mismo o con lista; conversa con facilidad.",
        implica: "Duración habitual y consignas de varios pasos.",
      },
      {
        valor: "amarillo",
        criterios:
          "Al menos uno: olvida con frecuencia; necesita recordatorios para retomar; comprende mejor uno o dos pasos o necesita demostración; necesita opciones para decidir; se comunica mejor con frases cortas. Sin criterios rojos.",
        implica: "Instrucciones breves, claves para retomar, menos distractores y pausas.",
      },
      {
        valor: "rojo",
        criterios:
          "Al menos uno: recordatorios constantes; atención muy breve; otra persona guía toda la actividad; otra persona organiza o decide; se comunica con palabras sueltas o gestos.",
        implica: "Máxima simplificación y acompañamiento (no es urgencia); actividades de 5 a 10 minutos.",
      },
    ],
    notas: ["La fatiga ante tareas que exigen pensar ajusta duración y pausas, pero no cambia el color."],
  },
  fisico: {
    niveles: [
      {
        valor: "verde",
        criterios: "Camina independiente; se levanta y permanece de pie con seguridad; sin caídas repetidas; sin síntomas de alerta; sin restricciones relevantes.",
        implica: "Rutinas de pie, fuerza funcional, coordinación, equilibrio adaptado; doble tarea según el nivel cognitivo.",
      },
      {
        valor: "amarillo",
        criterios: "Cualquiera: bastón o andadera; necesita supervisión; se apoya para levantarse; inseguridad ocasional; una caída o casi caída; dolor o síntomas leves; miedo a caerse; restricción parcial.",
        implica: "Acompañamiento cercano, apoyo estable, menor desafío postural, rutinas sentadas y de pie, ritmo lento y pausas, doble tarea simplificada.",
      },
      {
        valor: "rojo",
        criterios: "Cualquiera: ayuda física para caminar; no se mantiene de pie con seguridad; silla de ruedas; principalmente en cama; caídas repetidas; movilidad muy reducida.",
        implica: "Actividad completamente sentada; movilidad de brazos, manos y piernas según capacidad; coordinación simple. Rojo no es urgencia ni exclusión: es la versión de máxima adaptación.",
      },
    ],
    notas: [
      "Las alertas son aparte del color: dolor en el pecho, falta de aire, mareo, debilidad nueva, golpe en la cabeza o dificultad nueva para caminar pausan el ejercicio aunque el color sea verde.",
      "Doble tarea: se usa siempre el nivel más restrictivo entre el cognitivo y el físico.",
    ],
  },
  funcional: {
    niveles: [
      { valor: "verde", criterios: "Actividades instrumentales independientes (o nunca realizadas por razones históricas, que no cuentan como dependencia); actividades básicas independientes." },
      { valor: "amarillo", criterios: "Recordatorios o supervisión en una o más actividades instrumentales, o ayuda directa en solo una; actividades básicas independientes o con recordatorios." },
      { valor: "rojo", criterios: "Ayuda directa o dependencia completa en dos o más actividades instrumentales; ayuda parcial o total en alguna actividad básica; otra persona organiza la mayor parte de la rutina." },
    ],
    notas: [
      "La causa de la dependencia (cognitiva, física, mixta) no cambia el nivel, pero sí el tipo de contenido y recomendaciones.",
      "Un cambio en la forma de hacer las actividades (tarda más, se cansa, lo simplifica) no cambia el color: es una señal temprana. Buscar la causa: dolor, ánimo, vista, memoria o la casa.",
    ],
  },
  nutricional: {
    niveles: [
      {
        valor: "verde",
        criterios: "Come regularmente; mantiene apetito y peso; toma líquidos por iniciativa propia; sin dificultad para masticar o tragar; sin restricciones complejas.",
        implica: "Educación general (MIND/mediterránea), variedad, rutinas de hidratación, participación segura en la cocina.",
      },
      {
        valor: "amarillo",
        criterios: "Cualquiera: se salta comidas; necesita recordatorios; toma poco líquido; condición estable (diabetes, hipertensión); dificultad para masticar; poca variedad; indicación nutricional a respetar.",
        implica: "Recomendaciones adaptadas, mensajes al responsable de la alimentación, recordatorios y horarios; sugerir consulta cuando haga falta.",
      },
      {
        valor: "rojo",
        criterios: "Cualquiera: pérdida de peso evidente; apetito muy disminuido; ingesta muy reducida; necesita ayuda para alimentarse; enfermedad renal o restricción de líquidos sin indicaciones claras; signos al tragar; rechazo frecuente.",
        implica: "No generar menú terapéutico; priorizar recomendaciones al cuidador; solo contenidos compatibles con las restricciones; recomendar valoración nutricional, médica o de deglución.",
      },
    ],
    notas: [],
  },
};

// Qué ejes valora un área (según EJES en revisiones.ts).
export function ejesDeArea(area: string | null | undefined, ejes: { id: Eje; area: string[] }[]): Eje[] {
  if (!area) return [];
  const a = area.trim().toLowerCase();
  return ejes.filter((e) => e.area.some((x) => x.toLowerCase() === a)).map((e) => e.id);
}
