// Voz propia del cuestionario: cuando la persona responde por sí misma
// (rol_respondente = "propia_persona"), cada pregunta le habla de vos y las
// opciones están en primera persona («Camino sin ayuda»), nunca «¿Cómo se
// moviliza Ana?». Solo cambian textos: los `value` son los mismos, así que
// el motor clínico, las alertas y el resumen no cambian.
//
// Sin género asumido: nada de «solo/sola», «seguro/segura», «cansado»; se
// usan formas neutras («sin compañía», «con seguridad», «me canso»).
//
// onboardingSchema.ts aplica este mapa al final (aplicarVozPropia). Lo que
// no está acá ya era neutro o ya dependía de la voz.

export interface VozPropia {
  title?: string;
  subtitle?: string;
  example?: string;
  body?: string;
  options?: Record<string, string>;
}

// Escalas compartidas (AVDI y AVDB) en primera persona.
const avdi: Record<string, string> = {
  independiente: "Lo hago sin ayuda",
  recordatorios_supervision: "Lo hago con recordatorios o con alguien pendiente",
  ayuda_directa: "Necesito ayuda directa",
  otra_persona: "Otra persona lo hace por completo",
  nunca_realizada: "Nunca he hecho esta actividad",
};
const avdb: Record<string, string> = {
  independiente: "Lo hago sin ayuda",
  recordatorios_supervision: "Necesito recordatorios o que alguien esté pendiente",
  ayuda_parcial: "Necesito un poco de ayuda",
  otra_persona: "Otra persona lo hace",
};
const frecuencia: Record<string, string> = {
  casi_todos_dias: "Todos o casi todos los días",
  varias_semana: "Varias veces por semana",
  algunas_mes: "Algunas veces al mes",
  casi_nunca: "Casi nunca",
};

export const vozPropia: Record<string, VozPropia> = {
  escolaridad: {
    title: "¿Cuál es el nivel educativo más alto que completaste?",
    options: { no_asistio: "No asistí a educación formal" },
  },
  situacion_ocupacional_actual: {
    title: "¿Actualmente trabajás, recibís una pensión o te dedicás principalmente a la casa?",
    options: {
      trabaja: "Trabajo actualmente",
      pensionado: "Recibo una pensión o me jubilé",
      hogar: "Me dedico principalmente al hogar",
      voluntariado: "Hago trabajo voluntario",
      no_trabaja: "No trabajo actualmente",
    },
  },
  ocupacion_principal: {
    title: "¿A qué te dedicaste la mayor parte de tu vida?",
    example: "Por ejemplo: docencia, agricultura, comercio, el hogar, secretariado, salud… (podés dejarlo en blanco si preferís responder después)",
  },
  convivencia_actual: {
    title: "¿Con quién vivís actualmente?",
    options: {
      solo: "Vivo sin compañía",
      pareja: "Con mi pareja",
      familiares: "Con hijos u otros familiares",
      cuidador: "Con una persona cuidadora",
      residencia: "En una residencia o centro",
    },
  },
  frecuencia_apoyo: {
    title: "¿Contás con alguien que te visite o te ayude con regularidad?",
    options: { sin_apoyo: "No cuento con apoyo habitual" },
  },
  mejor_momento_dia: {
    title: "¿En qué momento del día te sentís mejor o te rinde más?",
  },
  salud_general_percibida: {
    title: "En general, ¿cómo describirías tu salud actual?",
  },
  antecedentes_medicos: {
    title: "¿Tenés alguna de las siguientes condiciones de salud?",
  },
  eventos_salud_ultimo_anio: {
    title: "Durante el último año, ¿viviste alguna de estas situaciones?",
  },
  cambios_posteriores_evento: {
    title: "Después de esa situación, ¿notaste algún cambio en vos?",
    options: {
      memoria_pensamiento: "Sí, en la memoria o el pensamiento",
      animo_conducta: "Sí, en el ánimo o la conducta",
      movimiento_equilibrio: "Sí, en el movimiento o el equilibrio",
      independencia: "Sí, en mi independencia",
      sin_cambios: "No noté cambios",
    },
  },
  manejo_medicamentos: {
    title: "¿Tomás medicamentos de manera regular?",
    options: {
      solo_organiza: "Sí, los organizo y los tomo sin ayuda",
      recordatorios: "Sí, pero necesito recordatorios",
      prepara_supervisa: "Sí, otra persona los prepara o está pendiente",
      administra: "Sí, otra persona me los da",
      no_toma: "No tomo medicamentos regularmente",
    },
  },
  errores_medicacion: {
    title: "En los últimos meses, ¿has olvidado dosis, repetido medicamentos o tenido algún error al tomarlos?",
    options: { varias_veces: "Me ha pasado varias veces" },
  },
  cantidad_medicamentos: {
    title: "¿Cuántos medicamentos distintos tomás al día?",
  },
  medicamentos_riesgo_caida: {
    title: "¿Tomás alguno de estos medicamentos?",
  },
  control_orina: {
    title: "¿Se te escapa la orina o a veces no llegás a tiempo al baño?",
    options: { usa_proteccion: "Uso pañal o protección" },
  },
  consumo_alcohol: {
    title: "¿Tomás bebidas alcohólicas?",
    options: { no: "No tomo" },
  },
  conduce_vehiculo: {
    title: "¿Manejás carro o moto?",
    options: {
      no_conduce: "No manejo",
      dejo: "Dejé de manejar",
      si_con_cambios: "Sí, pero he notado cambios (me pierdo, golpes o sustos)",
    },
  },
  vista_oido: {
    title: "¿Hay algo de tu vista o de tu oído que debamos tener en cuenta?",
    options: {
      lentes: "Uso lentes para leer o para ver de cerca",
      ve_poco: "Me cuesta ver, aunque use lentes",
      colores: "Me cuesta distinguir algunos colores",
      audifonos: "Uso audífonos",
      oye_poco: "Me cuesta oír, aunque use audífonos",
    },
  },
  metas_funcionales: {
    title: "¿Qué te gustaría seguir pudiendo hacer?",
    options: { aseo: "Bañarme y vestirme sin ayuda" },
  },
  situaciones_actuales: {
    title: "¿Te pasa algo de esto en este momento?",
    options: {
      come_menos: "Como menos, o bajé de peso sin proponérmelo",
      toma_poco_liquido: "Tomo pocos líquidos",
      medicamentos: "Olvido o repito medicamentos",
      duerme_mal: "Duermo mal",
      conducta: "Cambios en mi manera de reaccionar o de comportarme",
      orina: "Se me escapa la orina o no llego a tiempo al baño",
      conduce: "Manejo carro o moto",
    },
  },
  cambio_agudo_reportado: {
    title: "En los últimos meses, ¿has tenido un cambio repentino en tu memoria, orientación, ánimo o manera de desenvolverte?",
  },
  indicadores_cambio_agudo: {
    title: "Para orientarte mejor: ¿desde hace pocos días te sentís con mucha más confusión, somnolencia o inquietud, o diferente de lo habitual?",
  },
  estado_diagnostico_cognitivo: {
    title: "¿Algún profesional te ha indicado un diagnóstico relacionado con tu memoria, tu pensamiento o tu funcionamiento cognitivo?",
    options: { en_proceso: "Estoy en proceso de valoración" },
  },
  diagnostico_cognitivo_informado: {
    title: "¿Cuál diagnóstico te indicó el profesional? Elegí la opción más cercana a lo que te explicaron.",
  },
  diagnostico_texto_usuario: {
    title: "Si querés, podés escribir cómo aparece el diagnóstico en el informe o cómo te lo explicó el profesional.",
  },
  etapa_demencia_informada: {
    title: "¿Te han explicado en qué etapa se encuentra actualmente?",
    options: { otra: "Me explicaron otra clasificación", no_conocen: "No conozco la etapa" },
  },
  otra_clasificacion_demencia: {
    title: "¿Cómo te explicaron la etapa o el nivel de avance? (ej.: GDS 4, CDR 1, etapa intermedia...)",
  },
  tiempo_desde_diagnostico: {
    title: "¿Hace cuánto recibiste el diagnóstico?",
  },
  autonomia_reportada_dcl: {
    title: "Actualmente, ¿seguís haciendo la mayoría de tus actividades cotidianas sin ayuda?",
    options: {
      independiente: "Sí, sin ayuda",
      con_estrategias: "Sí, pero uso recordatorios o estrategias",
      ayuda_algunas: "Necesito ayuda en algunas actividades",
      ayuda_frecuente: "Necesito ayuda frecuente",
    },
  },
  conciencia_diagnostico: {
    title: "¿Cómo te sentís con el diagnóstico que recibiste?",
    options: {
      conoce_habla: "Lo conozco y puedo hablar del tema",
      conoce_malestar: "Lo conozco, pero me genera malestar",
      parcial: "Lo entiendo solo en parte",
      no_reconoce: "No lo recuerdo bien",
      familia_prefiere_no_hablar: "Prefiero no hablar del diagnóstico",
    },
  },
  areas_apoyo_demencia: {
    title: "Actualmente, ¿en cuáles áreas necesitás más apoyo?",
    options: { cuidar_alimentacion: "Cuidar mi alimentación", aun_no: "Aún no necesito apoyo importante" },
  },
  otro_diagnostico_cognitivo: {
    title: "¿Cuál diagnóstico te indicaron? (ej.: secuelas de derrame, Parkinson, depresión, lesión cerebral...)",
  },
  relacion_diagnostico_cognicion: {
    title: "¿Te explicaron si este diagnóstico puede estar relacionado con los cambios en la memoria o el pensamiento?",
    options: { no_seguros: "No tengo certeza" },
  },
  valoracion_cognitiva_conocida: {
    title: "Está bien si no conocés el diagnóstico. ¿Alguna vez has tenido una valoración por cambios en tu memoria o pensamiento?",
    options: { pendiente: "Tengo una valoración pendiente" },
  },
  motivo_valoracion_actual: {
    title: "¿Qué motivó tu valoración?",
    options: {
      quejas_propias: "Cambios que noté yo",
      familia_observo: "Cambios que notó mi familia",
      cambios_actividades: "Cambios en mis actividades cotidianas",
      cambios_emocionales: "Cambios emocionales o de conducta",
    },
  },
  etapa_proceso_valoracion: {
    options: { pruebas_realizadas: "Ya hice pruebas o exámenes" },
  },
  motivo_sin_diagnostico: {
    title: "Aunque no tenés un diagnóstico, ¿qué te motivó a buscar actividades para tu salud cerebral?",
    options: {
      olvidos: "He notado algunos olvidos",
      familia_cambios: "Mi familia ha notado cambios",
      dificultad_atencion: "Me cuesta poner atención o concentrarme",
      cambios_emocionales: "He tenido cambios emocionales o mucho estrés",
      profesional_recomendo: "Un profesional me recomendó hacer actividades",
    },
  },
  objetivo_preventivo: {
    title: "¿Qué te gustaría cuidar o fortalecer principalmente?",
  },
  cambio_cognitivo_sin_diagnostico: {
    title: "En comparación con años anteriores, ¿has notado cambios en tu memoria, tu pensamiento o tu manera de desenvolverte?",
    options: { sin_cambios: "No he notado cambios", interfieren: "Los cambios afectan algunas de mis actividades cotidianas" },
  },
  profesional_referente: {
    title: "¿Qué profesional te recomendó hacer actividades?",
    options: {
      medico_general: "Medicina general",
      geriatra: "Geriatría",
      neurologo: "Neurología",
      psiquiatra: "Psiquiatría",
      psicologo: "Psicología o neuropsicología",
      terapeuta: "Terapia (física, ocupacional o del lenguaje)",
    },
  },
  estado_valoracion_cognitiva: {
    title: "¿Has tenido alguna valoración por tus cambios de memoria o pensamiento?",
    options: {
      seguimiento: "Sí, sigo en seguimiento",
      cita_pendiente: "Tengo una cita pendiente",
      no_valorado: "No he tenido una valoración",
    },
  },
  tiempo_evolucion_cognitiva: {
    title: "¿Hace cuánto empezaste a notar cambios en tu memoria, tu pensamiento o tu forma de desenvolverte?",
    options: { sin_cambios: "No he notado cambios" },
  },
  memoria_reciente_funcional: {
    title: "En comparación con años anteriores, ¿cómo está tu memoria para conversaciones, citas o situaciones recientes?",
    options: {
      olvidos_con_recordatorios: "Tengo algunos olvidos, pero los resuelvo con recordatorios",
      olvida_frecuente: "Olvido cosas con frecuencia",
      recordatorio_constante: "Necesito que me recuerden las cosas constantemente",
    },
  },
  repeticion_perdida_hilo: {
    title: "¿Te pasa que repetís preguntas o perdés el hilo de lo que estabas haciendo?",
  },
  atencion_funcional: {
    title: "¿Cuánto tiempo podés mantener la atención en una conversación o actividad?",
    options: {
      sin_dificultad: "Mantengo la atención sin dificultad",
      distrae_continua: "Me distraigo a veces, pero puedo seguir",
      necesita_retomar: "Necesito recordatorios para retomar",
      periodos_muy_cortos: "Mantengo la atención solo por ratos muy cortos",
    },
  },
  comprension_consignas: {
    title: "Cuando hacés una actividad, ¿qué tipo de explicación te resulta más fácil?",
    options: {
      varios_pasos: "Puedo seguir varios pasos",
      uno_dos_pasos: "Me va mejor con uno o dos pasos a la vez",
      una_instruccion_demostracion: "Necesito una instrucción por vez y que me la muestren",
      otra_guia_completa: "Necesito que otra persona me guíe toda la actividad",
    },
  },
  organizacion_decisiones: {
    title: "Cuando tenés que organizar una actividad o resolver algo del día a día, ¿qué apoyo necesitás?",
    options: {
      por_si_mismo: "Puedo hacerlo sin ayuda",
      con_tiempo_lista: "Lo logro si tengo tiempo, recordatorios o una lista",
      necesita_opciones: "Necesito que me expliquen las opciones",
      otra_decide: "Otra persona organiza o decide por mí",
    },
  },
  comunicacion_expresiva: {
    title: "¿Cómo te comunicás actualmente?",
    options: {
      facilidad: "Converso y expreso mis ideas con facilidad",
      tarda_palabras: "A veces me cuesta encontrar las palabras",
      frases_cortas: "Me va mejor con frases cortas o preguntas sencillas",
      palabras_gestos: "Uso sobre todo palabras sueltas o gestos",
      muchas_dificultades: "Me cuesta mucho expresar lo que necesito",
    },
  },
  respuesta_demanda_cognitiva: {
    title: "Cuando hacés actividades que requieren pensar o concentrarte, ¿qué te suele pasar?",
    options: {
      sin_cansarse: "Las hago sin cansarme",
      cansa_despues: "Me canso después de un rato",
      frustra_sobrecarga: "Me frustro o me abrumo con facilidad",
      evita: "Por lo general evito ese tipo de actividades",
    },
  },
  estado_emocional_actual: {
    title: "Durante las últimas semanas, ¿cómo te has sentido la mayor parte del tiempo?",
  },
  interes_iniciativa: {
    title: "¿Mantenés el interés por conversar, participar o hacer actividades?",
    options: {
      conserva_inicia: "Sí, conservo mis intereses y suelo empezar actividades",
      participa_si_invitan: "Participo cuando alguien me invita",
      perdido_interes_varias: "He perdido el interés en varias actividades",
      casi_sin_iniciativa: "Casi no tengo ganas de hacer cosas",
    },
  },
  patron_sueno: {
    title: "En general, ¿cómo estás durmiendo?",
    options: {
      duerme_bien: "Duermo bien y suelo descansar",
      le_cuesta_dormirse: "Me cuesta dormirme",
      despierta_varias_veces: "Me despierto varias veces",
      duerme_mucho_dia: "Duermo mucho durante el día",
      camina_de_noche: "Me levanto o camino durante la noche",
      duerme_pocas_horas: "Duermo pocas horas",
      muy_variable: "Mi sueño cambia mucho",
    },
  },
  impacto_diurno_sueno: {
    title: "¿Estas dificultades de sueño afectan tu energía, tu ánimo o tu día?",
    options: { no_afecta: "No me afectan", algunas_veces: "Me afectan algunas veces", con_frecuencia: "Me afectan con frecuencia" },
  },
  cambios_conductuales: {
    title: "¿Has notado alguno de estos cambios en vos?",
    options: {
      agitacion: "Siento más agitación o inquietud",
      irritabilidad: "Me irrito o me enojo con facilidad",
      resistencia_cuidados: "Me resisto a algunas actividades o cuidados",
      deambulacion: "Camino sin rumbo o salgo sin saber bien a dónde",
      desconfianza: "Desconfío de otras personas",
      creencias_no_compartidas: "Creo que pasan cosas que los demás no notan",
      percepciones_no_compartidas: "Veo o escucho cosas que otras personas no perciben",
      repeticiones: "Repito preguntas, movimientos o acciones",
      cambios_comportamiento_habitual: "Actúo distinto a mi costumbre",
    },
  },
  riesgo_conductual: {
    title: "¿Alguno de estos cambios podría ponerte en riesgo a vos o a otra persona?",
    options: { supervision: "Tal vez, conviene que alguien esté pendiente" },
  },
  avdi_finanzas: { title: "¿Cómo manejás el dinero, los pagos o los asuntos del banco?", options: avdi },
  avdi_compras_organizacion: { title: "¿Cómo hacés las compras o preparás lo que necesitás para tus actividades?", options: avdi },
  avdi_preparacion_alimentos: { title: "¿Cómo preparás alimentos o usás la cocina?", options: avdi },
  riesgo_cocina: {
    title: "¿Te ha pasado algo que preocupe al usar la cocina?",
    options: {
      olvido_apagar: "He olvidado apagar la cocina o algún electrodoméstico",
      quemado_alimentos: "Se me han quemado alimentos",
      utensilios_inseguros: "He usado utensilios de forma poco segura",
      ya_no_usa_cocina: "Ya no uso la cocina por seguridad",
    },
  },
  avdi_telefono: { title: "¿Cómo usás el teléfono para llamar, responder mensajes o comunicarte con otras personas?", options: avdi },
  avdi_agenda_responsabilidades: { title: "¿Cómo organizás citas, horarios o pendientes?", options: avdi },
  origen_cambio_funcional: {
    title: "¿Esta necesidad de ayuda es un cambio respecto a cómo te desenvolvías antes?",
    options: {
      antes_mas_independiente: "Sí, antes lo hacía con más independencia",
      siempre_necesito_apoyo: "No, siempre he necesitado este apoyo",
    },
  },
  cambio_desempeno: {
    title: "En los últimos meses, ¿cambió la forma en que hacés tus actividades de todos los días?",
    subtitle: "Aunque todavía las hagás sin ayuda. Por ejemplo, si tardás más o te cansás más.",
    options: { no: "No, las hago igual que antes", si: "Sí, noté cambios" },
  },
  actividades_con_cambio: {
    title: "¿En cuáles actividades lo notaste?",
    options: { banarse: "Bañarme", vestirse: "Vestirme", rutina: "Organizar mi rutina" },
  },
  tipos_cambio_desempeno: {
    title: "¿Qué cambió en la forma de hacerlas?",
    options: {
      tarda_mas: "Tardo más",
      se_cansa: "Me canso más",
      mas_simple: "Lo hago de forma más simple que antes",
      queda_peor: "No me queda igual que antes",
      cuesta_empezar: "Me cuesta empezar u organizarme",
      recordatorios: "Necesito que me recuerden algunos pasos",
    },
  },
  seguridad_casa: {
    title: "¿Hay algo de esto en tu casa?",
  },
  avdb_bano_aseo: { title: "¿Qué apoyo necesitás para bañarte y hacer tu aseo personal?", options: avdb },
  avdb_vestido: { title: "¿Qué apoyo necesitás para elegir tu ropa y vestirte?", options: avdb },
  avdb_alimentacion: { title: "¿Qué apoyo necesitás para comer?", options: avdb },
  avdb_uso_bano: { title: "¿Qué apoyo necesitás para ir al baño y hacer tu higiene?", options: avdb },
  evolucion_dependencia_basica: {
    title: "¿Esta necesidad de apoyo ha aumentado durante el último año?",
  },
  movilidad_dentro_casa: {
    title: "¿Cómo te movés habitualmente dentro de la casa?",
    options: {
      sin_ayuda: "Camino sin ayuda",
      baston: "Camino con bastón",
      andadera: "Camino con andadera",
      acompanado: "Camino si otra persona me acompaña o me sostiene",
      silla_ruedas: "Me muevo principalmente en silla de ruedas",
      cama: "Paso la mayor parte del tiempo en cama",
    },
  },
  movilidad_fuera_casa: {
    title: "¿Cómo te movés fuera de la casa?",
    options: {
      sale_camina_sin_ayuda: "Salgo y camino sin ayuda",
      sale_baston_andadera: "Salgo con bastón o andadera",
      necesita_acompanado: "Necesito compañía para salir",
      distancias_cortas: "Solo camino distancias cortas",
      no_sale: "Por lo general no salgo",
    },
  },
  levantarse_silla: {
    title: "¿Podés levantarte de una silla?",
    options: {
      sin_manos: "Sí, sin usar las manos",
      apoyandose: "Sí, apoyándome en los brazos de la silla o en un mueble",
      supervision: "Necesito que alguien esté cerca o un poco de ayuda",
      ayuda_fisica: "Necesito que otra persona me ayude a levantarme",
      no_logra: "No logro hacerlo",
    },
  },
  equilibrio_de_pie: {
    title: "Cuando estás de pie, ¿cómo es tu equilibrio?",
    subtitle: "Elegí lo más difícil que lográs hacer con seguridad.",
    options: {
      pies_juntos_ojos_cerrados: "Mantengo el equilibrio con los pies juntos y los ojos cerrados unos 10 segundos",
      pie_delante_otro: "Mantengo el equilibrio con un pie delante del otro",
      estable_sin_apoyo: "Mantengo el equilibrio de pie, sin apoyarme",
      estable_apoyo_cerca: "Mantengo el equilibrio si tengo un apoyo cerca",
      pierde_a_veces: "Pierdo el equilibrio algunas veces",
      necesita_sostenido: "Necesito que otra persona me sostenga",
      no_puede_pie: "No puedo mantenerme de pie",
    },
  },
  control_postural_sentado: {
    title: "Al estar en una silla, ¿podés mantener el cuerpo estable?",
    options: {
      respaldo_apoyabrazos: "Necesito respaldo o apoyabrazos",
      tiende_inclinarse: "Tiendo a inclinarme o perder la postura",
      necesita_acomodo: "Necesito que otra persona me acomode",
    },
  },
  movilidad_extremidades: {
    title: "En una silla o en la cama, ¿podés mover los brazos y las piernas?",
  },
  caidas_ultimos_6_meses: {
    title: "Durante los últimos seis meses, ¿te has caído o estuviste a punto de caerte?",
    options: { casi_cae: "Casi me caigo, pero no me caí", una_vez: "Me he caído una vez", varias_veces: "Me he caído varias veces" },
  },
  consecuencias_caida: {
    title: "¿Alguna caída te provocó una lesión o un cambio importante?",
  },
  valoracion_posterior_caida: {
    options: { si_puede_actividad: "Sí, ya puedo hacer actividad física", si_restricciones: "Sí, pero mantengo restricciones" },
  },
  sintomas_durante_movimiento: {
    title: "Cuando caminás o hacés algún esfuerzo, ¿tenés alguna de estas molestias?",
  },
  zonas_limitacion_fisica: {
    title: "¿En qué parte del cuerpo tenés dolor, una lesión o dificultad para moverte?",
  },
  restriccion_profesional_ejercicio: {
    title: "¿Algún profesional te ha indicado que debés evitar o cambiar ciertos movimientos o ejercicios?",
  },
  movimientos_restringidos: {
    title: "¿Qué movimiento, zona del cuerpo o tipo de ejercicio debés evitar?",
  },
  frecuencia_actividad_fisica: {
    title: "En una semana habitual, ¿cuántos días hacés alguna actividad física o movimiento a propósito?",
  },
  duracion_actividad_fisica: {
    title: "Cuando hacés actividad física, ¿cuánto tiempo solés mantenerla?",
  },
  preferencias_actividad_fisica: {
    title: "¿Qué tipos de movimiento hacés o disfrutás?",
    options: { no_actualmente: "Actualmente no hago actividad física" },
  },
  disposicion_movimiento: {
    title: "¿Cómo te sentís ante la idea de hacer actividades de movimiento?",
    options: {
      le_gusta_participa: "Me gusta y suelo participar",
      participa_si_invitan: "Participo si alguien me invita",
      poca_motivacion: "Tengo poca motivación",
      temor_caerse: "Me da temor caerme o lastimarme",
      rechaza: "Por lo general no me animo a este tipo de actividades",
    },
  },
  regularidad_alimentacion: {
    title: "En general, ¿cómo estás comiendo?",
    options: {
      regular_horarios: "Como con regularidad y mantengo horarios",
      salta_comidas: "Algunas veces como poco o me salto comidas",
      come_poco_rechaza: "Con frecuencia como poco o no me dan ganas de comer",
      necesita_recordatorio: "Necesito que otra persona me recuerde o me ofrezca la comida",
      muy_variable: "Mi alimentación cambia mucho de un día a otro",
    },
  },
  cambio_apetito: {
    title: "Durante las últimas semanas, ¿cómo ha estado tu apetito?",
  },
  perdida_peso_no_intencional: {
    title: "¿Has perdido peso recientemente sin proponértelo?",
    options: { ropa_holgada: "La ropa me queda más holgada, pero no sé mi peso" },
  },
  valoracion_perdida_peso: {
    options: { si_recomendaciones: "Sí, ya recibí recomendaciones", si_seguimiento: "Sí, sigo en seguimiento" },
  },
  patron_hidratacion: {
    title: "Durante el día, ¿tomás líquidos con regularidad?",
    options: {
      iniciativa_propia: "Sí, por mi cuenta",
      si_le_ofrecen: "Tomo líquidos si me los ofrecen o me recuerdan",
      toma_poco: "Por lo general tomo muy poco",
      rechaza_frecuente: "Con frecuencia no me dan ganas de tomar líquidos",
      restriccion_indicada: "Tengo una restricción de líquidos indicada por un profesional",
    },
  },
  posibles_signos_baja_hidratacion: {
    title: "¿Has notado alguna de estas situaciones?",
    options: { confusion: "Más confusión de lo habitual" },
  },
  indicaciones_alimentarias: {
    title: "¿Seguís alguna alimentación especial o tenés indicaciones sobre lo que podés comer o beber?",
    options: { no_sigue: "No sigo una alimentación especial" },
  },
  alergias_alimentarias: {
    title: "¿A qué alimentos tenés alergia o intolerancia?",
  },
  alergias_alimentarias_otra: {
    title: "¿Cuál otro alimento te cae mal o te da alergia?",
  },
  dificultades_alimentacion: {
    title: "¿Tenés alguna dificultad al comer o beber?",
    options: {
      masticar: "Me cuesta masticar algunos alimentos",
      tose: "Toso mientras como o bebo",
      atraganta: "Me atraganto",
      alimento_no_pasa: "Siento que los alimentos no pasan bien",
      voz_cambia: "Mi voz cambia o suena húmeda después de comer",
      guarda_comida: "Me queda comida en la boca",
      come_lento: "Como muy despacio",
      sin_dificultades: "No tengo dificultades",
    },
  },
  origen_dificultad_masticacion: {
    options: { no_seguros: "No tengo certeza" },
  },
  apoyo_durante_alimentacion: {
    title: "¿Qué apoyo necesitás para alimentarte?",
    options: {
      independiente: "Elijo, sirvo y como sin ayuda",
      otra_prepara: "Como sin ayuda, pero otra persona prepara o sirve",
      recordatorios: "Necesito recordatorios o que alguien esté pendiente",
      ayuda_fisica_parcial: "Necesito ayuda durante parte de la comida",
      otra_alimenta: "Otra persona me da de comer",
    },
  },
  responsable_preparacion_alimentos: {
    title: "¿Quién decide o prepara habitualmente tus comidas?",
    options: { propia_persona: "Yo", pareja: "Mi pareja" },
  },
  variedad_alimentaria: {
    title: "Pensando en una semana habitual, ¿cómo describirías tu alimentación?",
    options: {
      variedad_limitada: "Poca variedad, pero acepto varios alimentos",
      siempre_lo_mismo: "Suelo comer siempre lo mismo",
      rechaza_muchos: "Hay muchos alimentos que no me gustan",
      depende_otro: "Depende de lo que otra persona me ofrezca",
    },
  },
  preferencias_alimentarias: {
    title: "¿Hay alimentos o preparaciones que disfrutés especialmente?",
  },
  preferencias_alimentarias_otra: {
    title: "Contanos cuál otra preparación disfrutás.",
  },
  frecuencia_contacto_social: {
    title: "¿Con qué frecuencia conversás o compartís con familiares, amistades u otras personas?",
    options: { ...frecuencia, acompanado_poco_contacto: "Vivo con otras personas, pero converso o comparto poco" },
  },
  percepcion_compania: {
    options: {
      satisfecho: "Sí, me siento bien así",
      quisiera_mas: "Algunas veces quisiera compartir más",
      solo_aislado: "Con frecuencia siento soledad o aislamiento",
      prefiere_solo: "Prefiero estar a solas y me siento bien así",
      no_logra_expresar: "Me cuesta decir cómo me siento",
    },
  },
  frecuencia_estimulacion_cognitiva: {
    title: "¿Con qué frecuencia hacés actividades que te hacen pensar, recordar, aprender o resolver algo?",
  },
  forma_participacion_cognitiva: {
    title: "Cuando hacés este tipo de actividades, ¿cómo solés participar?",
    options: {
      inicia_por_si_mismo: "Las empiezo y las hago sin ayuda",
      si_se_propone: "Participo si alguien me las propone",
      necesita_acompanamiento: "Necesito compañía para mantener la actividad",
      se_cansa_pierde_interes: "Me canso o pierdo el interés rápido",
      no_desea_participar: "Por lo general no tengo ganas de participar",
      no_realiza: "Actualmente no hago estas actividades",
    },
  },
  estructura_rutina_diaria: {
    title: "¿Cómo es tu rutina diaria?",
    options: {
      estable: "Mantengo horarios y actividades bastante estables",
      poco_estructurada: "Tengo algunas rutinas, pero los días son poco ordenados",
      cambia_mucho: "Mi rutina cambia mucho de un día a otro",
      sin_actividades_definidas: "Paso gran parte del día sin actividades definidas",
      depende_otro: "Otra persona organiza mi día",
    },
  },
  actividades_predominantes: {
    title: "En un día habitual, ¿en qué pasás la mayor parte de tu tiempo?",
  },
  participacion_actividades_cotidianas: {
    title: "¿Participás en actividades sencillas de la casa o del día a día?",
    options: {
      iniciativa_propia: "Sí, por mi cuenta",
      si_se_propone: "Participo si alguien me lo propone",
      con_supervision: "Participo con ayuda o con alguien pendiente",
      muy_poco: "Participo muy poco",
      no_participa: "Actualmente no participo",
    },
  },
  frecuencia_salidas: {
    title: "¿Con qué frecuencia salís de casa?",
    options: { ...frecuencia, no_puede_salir: "Actualmente no puedo salir", prefiere_no_salir: "Prefiero no salir" },
  },
  barreras_para_salir: {
    title: "¿Cuál es la razón principal por la que salís poco?",
    options: {
      desorientacion_acompanamiento: "Me desoriento o necesito compañía",
      sin_quien_acompane: "No tengo quién me acompañe",
      perdio_interes: "He perdido el interés",
      prefiere_casa: "Prefiero quedarme en casa",
    },
  },
  cambio_nivel_participacion: {
    title: "En comparación con años anteriores, ¿hacés menos actividades o compartís menos con otras personas?",
    options: { participa_mas: "Actualmente participo más que antes" },
  },
  motivos_disminucion_participacion: {
    title: "¿Qué creés que influyó en esta disminución?",
    options: { dejo_trabajar: "Dejé de trabajar o me pensioné", se_cansa_facilidad: "Me canso con más facilidad" },
  },
  intereses_actuales: {
    title: "¿Qué actividades disfrutás actualmente?",
    options: { poco_interes: "Actualmente tengo poco interés" },
  },
  existen_intereses_previos: {
    title: "¿Hay alguna actividad que disfrutabas mucho antes, aunque ahora la hagas menos o la hayas dejado?",
  },
  temas_historia_significativa: {
    title: "¿Qué ha sido especialmente importante para vos a lo largo de tu vida?",
    options: { familia: "Mi familia", trabajo: "Mi trabajo u ocupación", amistades: "Mis amistades", comunidad: "Mi comunidad" },
  },
  disponibilidad_acompanante: {
    title: "Para algunas actividades, ¿hay alguien que pueda acompañarte?",
    options: { sin_acompanante: "No tengo a alguien disponible" },
  },
};
