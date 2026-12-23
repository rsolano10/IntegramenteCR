-- Terapia ocupacional (evaluación del 2026-12-23):
--   1. ejes_preguntas: cambios en la forma de hacer las actividades y la casa.
--   2. plan_tasks.ayuda_recibida: cuánta ayuda necesitó (Vida diaria).
--   3. Funciones: expediente_eje, perfil_persona_respuestas, resumen_datos,
--      actividades_sugeridas (Vida diaria se sugiere solo si está aprobada).
--   4. VID-001 a VID-010, en revisión hasta que las apruebe Terapia
--      Ocupacional. El guion de cada una está en
--      src/lib/sesiones/guiones/vidaDiaria.ts.
-- Ningún semáforo cambia. Aplicada con `supabase db query --linked -f`.

begin;

insert into public.ejes_preguntas (eje, pregunta) values
('fisico', 'seguridad_casa'),
('funcional', 'cambio_desempeno'),
('funcional', 'actividades_con_cambio'),
('funcional', 'tipos_cambio_desempeno'),
('funcional', 'seguridad_casa')
on conflict do nothing;

alter table public.plan_tasks
  add column if not exists ayuda_recibida text
  check (ayuda_recibida in ('sin_ayuda', 'recordatorios', 'ayuda_parcial', 'otra_persona'));
comment on column public.plan_tasks.ayuda_recibida is 'Vida diaria: cuánta ayuda necesitó, según quien registra (src/lib/desempeno.ts).';
grant update (ayuda_recibida) on public.plan_tasks to authenticated;

CREATE OR REPLACE FUNCTION public.expediente_eje(p_tarea uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t public.tareas_equipo;
  v_eje text;
  v_mods text[];
  v_cruce text[];
begin
  select * into t from public.tareas_equipo where id = p_tarea;
  if t.id is null or not (public.is_profesional() or t.asignada_a = auth.uid()) then raise exception 'Sin acceso.' using errcode = '42501'; end if;
  if t.patient_id is null or t.eje is null then raise exception 'Esta tarea no es sobre un eje.'; end if;
  v_eje := t.eje;
  v_mods := case v_eje
    when 'fisico' then array['gerontogimnasia', 'movimiento']
    when 'nutricional' then array['nutricion']
    when 'funcional' then array['vida_diaria', 'sentidos', 'musica']
    when 'cognitivo' then array['cognicion', 'reminiscencia', 'musica', 'sentidos']
    else array['cognicion', 'reminiscencia'] end;
  v_cruce := case v_eje
    when 'etapa' then array['cognitivo']
    when 'cognitivo' then array['fisico']
    when 'fisico' then array['cognitivo']
    when 'funcional' then array['cognitivo', 'fisico']
    else array['funcional'] end;
  return jsonb_build_object(
    'eje', v_eje,
    'persona', (select jsonb_build_object('nombre', p.nombre, 'edad', p.edad) from public.patients p where p.id = t.patient_id),
    'valor', case when v_eje = 'etapa' then
        (select jsonb_build_object('derivadas', to_jsonb(public.etapas_cognitivas(p.id)), 'ajuste', p.etapa_cognitiva_override) from public.patients p where p.id = t.patient_id)
      else jsonb_build_object(
        'motor', (select to_jsonb(cp) ->> v_eje from public.clinical_profiles cp where cp.patient_id = t.patient_id),
        'ajuste', (select to_jsonb(p) ->> ('tier_override_' || v_eje) from public.patients p where p.id = t.patient_id)) end,
    'respuestas', coalesce((
      select jsonb_object_agg(e.key, e.value)
      from public.onboarding_answers oa cross join lateral jsonb_each(oa.answers) e
      where oa.patient_id = t.patient_id and e.key in (select q.pregunta from public.ejes_preguntas q where q.eje = v_eje)), '{}'::jsonb),
    'respondido_en', (select oa.updated_at from public.onboarding_answers oa where oa.patient_id = t.patient_id),
    'cruce', (select jsonb_object_agg(c, public.valor_eje(t.patient_id, c)) from unnest(v_cruce) c),
    'actividades', (
      select jsonb_build_object(
        'total', count(*),
        'hechas', count(*) filter (where pt.estado::text = 'realizado'),
        'parcial', count(*) filter (where pt.estado::text = 'parcial'),
        'no', count(*) filter (where pt.estado::text = 'no'),
        'dificiles', count(*) filter (where pt.dificultad_percibida = 'dificil'),
        'ayuda', jsonb_build_object(
          'sin_ayuda', count(*) filter (where pt.ayuda_recibida = 'sin_ayuda'),
          'recordatorios', count(*) filter (where pt.ayuda_recibida = 'recordatorios'),
          'ayuda_parcial', count(*) filter (where pt.ayuda_recibida = 'ayuda_parcial'),
          'otra_persona', count(*) filter (where pt.ayuda_recibida = 'otra_persona')),
        'comentarios', coalesce((
          select jsonb_agg(c) from (
            select jsonb_build_object('titulo', x.titulo, 'comentario', x.comentario, 'fecha', x.registrado_en) c
            from public.plan_tasks x join public.plans y on y.id = x.plan_id join public.media_resources z on z.id = x.media_resource_id
            where y.patient_id = t.patient_id and y.publish_at > now() - interval '28 days' and z.modulo::text = any(v_mods)
              and nullif(btrim(coalesce(x.comentario, '')), '') is not null
            order by x.registrado_en desc nulls last limit 5) s), '[]'::jsonb))
      from public.plan_tasks pt join public.plans pl on pl.id = pt.plan_id join public.media_resources mr on mr.id = pt.media_resource_id
      where pl.patient_id = t.patient_id and pl.status::text = 'published' and pl.publish_at > now() - interval '28 days'
        and pl.publish_at <= now() and mr.modulo::text = any(v_mods)),
    'movimiento', case when v_eje = 'fisico' then (
      select jsonb_build_object('sesiones', count(*), 'casa', count(*) filter (where s.lugar = 'casa'), 'consultorio', count(*) filter (where s.lugar = 'consultorio'),
        'ultima', max(coalesce(s.fin, s.inicio)))
      from public.sesiones_movimiento s where s.patient_id = t.patient_id and s.created_at > now() - interval '90 days') end,
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', a.tipo, 'fecha', a.created_at) order by a.created_at desc)
      from public.alertas_riesgo a where a.patient_id = t.patient_id and a.created_at > now() - interval '180 days'), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(h) from (
        select jsonb_build_object('clase', i.clase, 'valor', i.cambio ->> 'valor', 'texto', i.texto, 'estado', i.estado,
          'autor', pr.nombre, 'area', i.autor_area, 'fecha', i.created_at) h
        from public.revision_items i left join public.profiles pr on pr.id = i.autor_id
        where i.objeto = 'valoracion' and i.objeto_id = t.patient_id and i.eje = v_eje and i.tarea_id is distinct from t.id
        order by i.created_at desc limit 5) s), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.perfil_persona_respuestas(p_patient uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'metas', coalesce(oa.answers -> 'metas_funcionales', '[]'::jsonb),
    'metasOtra', oa.answers ->> 'metas_funcionales_otra',
    'vistaOido', coalesce(oa.answers -> 'vista_oido', '[]'::jsonb),
    'antecedentes', coalesce((
      select jsonb_agg(e) from jsonb_array_elements_text(
        case when jsonb_typeof(oa.answers -> 'antecedentes_medicos') = 'array' then oa.answers -> 'antecedentes_medicos' else '[]'::jsonb end
      ) e where e in ('vision', 'audicion', 'osteoporosis', 'fractura_previa', 'lesion_musculo_tendon', 'cirugia_ortopedica')), '[]'::jsonb)
  )
  from public.onboarding_answers oa where oa.patient_id = p_patient;
$function$;

CREATE OR REPLACE FUNCTION public.resumen_datos(p_patient uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with pt as (select * from public.patients where id = p_patient),
  planes as (
    select p.* from public.plans p
    where p.patient_id = p_patient and p.status = 'published' and p.publish_at <= now()
    order by p.publish_at desc limit 8
  ),
  tareas as (
    select t.*, pl.publish_at, mr.modulo::text as modulo
    from public.plan_tasks t join planes pl on pl.id = t.plan_id
    left join public.media_resources mr on mr.id = t.media_resource_id
    where not coalesce(t.es_onboarding, false)
  )
  select jsonb_build_object(
    'generado_en', now(),
    'persona', (select jsonb_build_object(
      'nombre', pt.nombre, 'edad', pt.edad, 'programa', pt.modalidad::text,
      'desde', coalesce(pt.aprobada_en, pt.created_at)) from pt),
    'totales', (select jsonb_build_object(
      'semanas', (select count(*) from planes),
      'actividades', count(*),
      'hechas', count(*) filter (where estado = 'realizado'),
      'en_parte', count(*) filter (where estado = 'parcial'),
      'no', count(*) filter (where estado = 'no'),
      'sin_registrar', count(*) filter (where estado in ('pendiente', 'futuro'))) from tareas),
    'semanas', coalesce((select jsonb_agg(jsonb_build_object(
      'inicio', pl.publish_at,
      'total', (select count(*) from tareas t where t.plan_id = pl.id),
      'hechas', (select count(*) from tareas t where t.plan_id = pl.id and t.estado = 'realizado'),
      'en_parte', (select count(*) from tareas t where t.plan_id = pl.id and t.estado = 'parcial'),
      'animo', pl.week_mood,
      'lo_que_mas_gusto', pl.review_favorita,
      'preocupacion', pl.review_preocupacion,
      'mensaje_equipo', pl.feedback_mensaje) order by pl.publish_at desc) from planes pl), '[]'::jsonb),
    'por_area', coalesce((select jsonb_agg(x order by x.total desc) from (
      select coalesce(modulo, 'otra') as modulo, count(*)::int as total,
        count(*) filter (where estado in ('realizado', 'parcial'))::int as hechas
      from tareas group by 1) x), '[]'::jsonb),
    'ultimas', coalesce((select jsonb_agg(x order by x.fecha desc) from (
      select t.registrado_en as fecha, t.titulo, t.modulo, t.estado::text as estado, t.comentario, t.dificultad_percibida
      from tareas t where t.registrado_en is not null order by t.registrado_en desc limit 12) x), '[]'::jsonb),
    'avisos', (select jsonb_build_object(
      'alertas_90_dias', (select count(*) from public.alertas_riesgo a where a.patient_id = p_patient and a.created_at > now() - interval '90 days'),
      'ultima_alerta', (select max(a.created_at) from public.alertas_riesgo a where a.patient_id = p_patient),
      'pedidos_ayuda_90_dias', (select count(*) from public.pedidos_ayuda h where h.patient_id = p_patient and h.created_at > now() - interval '90 days'))),
    'perfil', coalesce(public.perfil_persona_respuestas(p_patient), '{}'::jsonb) || (
      select jsonb_build_object(
        'caidas', oa.answers ->> 'caidas_ultimos_6_meses',
        'equilibrio', oa.answers ->> 'equilibrio_de_pie',
        'levantarse', oa.answers ->> 'levantarse_silla',
        'disposicion', oa.answers ->> 'disposicion_movimiento',
        'cantidadMedicamentos', oa.answers ->> 'cantidad_medicamentos',
        'medicamentosRiesgo', coalesce(oa.answers -> 'medicamentos_riesgo_caida', '[]'::jsonb),
        'cambioDesempeno', oa.answers ->> 'cambio_desempeno',
        'actividadesConCambio', coalesce(oa.answers -> 'actividades_con_cambio', '[]'::jsonb),
        'tiposCambio', coalesce(oa.answers -> 'tipos_cambio_desempeno', '[]'::jsonb),
        'rutaFijadaPorProfesional', (select pt.tier_override_fisico is not null from pt))
      from public.onboarding_answers oa where oa.patient_id = p_patient),
    -- Comida y peso (nutrición): medidas, MNA-SF y lo anotado en casa.
    'nutricion', jsonb_build_object(
      'medidas', coalesce((select jsonb_agg(x order by x.fecha desc) from (
        select m.fecha, m.peso_kg, m.pantorrilla_cm from public.medidas_nutricion m
        where m.patient_id = p_patient order by m.fecha desc limit 6) x), '[]'::jsonb),
      'mna', (select jsonb_build_object('puntaje', v.puntaje, 'resultado', v.resultado, 'fecha', v.aplicada_en)
        from public.valoraciones_clinicas v where v.patient_id = p_patient and v.instrumento = 'mna_sf'
        order by v.aplicada_en desc limit 1),
      'ingesta', (select jsonb_build_object(
          'dias', count(distinct i.fecha),
          'promedio', round(avg(i.porcion)),
          'dias_poco', (select count(*) from (select i2.fecha from public.ingesta_comidas i2
            where i2.patient_id = p_patient and i2.fecha > current_date - 30
            group by i2.fecha having count(*) >= 2 and avg(i2.porcion) <= 50) d))
        from public.ingesta_comidas i where i.patient_id = p_patient and i.fecha > current_date - 30),
      'agua', (select jsonb_build_object('dias', count(*), 'promedio', round(avg(h.vasos), 1))
        from public.hidratacion_dia h where h.patient_id = p_patient and h.fecha > current_date - 30 and h.vasos > 0)),
    'ia', (select r.contenido || jsonb_build_object('fuente', r.fuente, 'generado_en', r.generado_en) from public.resumen_medico_ia r where r.patient_id = p_patient)
  );
$function$;

CREATE OR REPLACE FUNCTION public.actividades_sugeridas(p_patient uuid DEFAULT NULL::uuid)
 RETURNS SETOF media_resources
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_patient_id uuid;
  v_niveles text[];
  v_fisico text;
  v_supervision text;
  v_nut jsonb;
  v_grupos_semana text[];
begin
  v_patient_id := public.paciente_activo(p_patient);
  if v_patient_id is null then
    return;
  end if;

  v_niveles := public.etapas_cognitivas(v_patient_id);

  select coalesce(pt.tier_override_fisico::text, cp.fisico::text, 'amarillo'), pt.supervision, coalesce(pt.nutricion, '{}'::jsonb)
  into v_fisico, v_supervision, v_nut
  from public.patients pt
  left join public.clinical_profiles cp on cp.patient_id = pt.id
  where pt.id = v_patient_id;

  -- Grupos de rotación que ya tiene el plan publicado más reciente.
  select coalesce(array_agg(distinct r.grupo_rotacion) filter (where r.grupo_rotacion is not null), '{}')
  into v_grupos_semana
  from public.plan_tasks t
  join public.media_resources r on r.id = t.media_resource_id
  where t.plan_id = (
    select id from public.plans where patient_id = v_patient_id and status = 'published' order by publish_at desc limit 1
  );

  return query
  select r.*
  from public.media_resources r
  where r.activo
    and r.estado_clinico <> 'bloqueado'
    -- Vida diaria (baño, vestido, casa): solo cuando Terapia Ocupacional la aprueba.
    and (r.modulo <> 'vida_diaria' or r.estado_clinico = 'aprobado')
    and (r.niveles_cognitivos is null or r.niveles_cognitivos && v_niveles)
    and (
      case
        when r.niveles_motores is not null then v_fisico = any (r.niveles_motores)
        when r.modulo in ('movimiento', 'gerontogimnasia') then v_fisico = 'verde'
        else true
      end
    )
    -- Gerontogimnasia en demencia avanzada: requiere pauta individual del
    -- equipo, nunca se sugiere sola (salvo la introducción, que no es ejercicio).
    and not (r.modulo = 'gerontogimnasia' and v_niveles = array['avanzada'] and r.codigo is distinct from 'GER-010')
    and (r.requiere_supervision is null or r.requiere_supervision = v_supervision)
    -- Nutrición: exclusiones solo si el dato está cargado.
    and not exists (select 1 from unnest(coalesce(r.alergenos, '{}')) al where (v_nut -> 'alergias' ->> al)::boolean is true)
    and not ('disfagia_sin_textura' = any (coalesce(r.exclusiones, '{}'))
             and (v_nut ->> 'disfagia')::boolean is true and coalesce(v_nut ->> 'textura_prescrita', '') = '')
    and not ('desnutricion' = any (coalesce(r.exclusiones, '{}')) and (v_nut ->> 'desnutricion')::boolean is true)
    -- Dieta renal, de potasio o con restricción de líquidos: solo recetas revisadas y aptas.
    and not public.receta_bloqueada_por_dieta(r, v_nut)
    and (r.grupo_rotacion is null or not (r.grupo_rotacion = any (v_grupos_semana)))
  order by r.modulo, coalesce(r.orden, 1000), r.titulo;
end;
$function$;

insert into public.media_resources (
  codigo, titulo, detalle, modulo, tipo, duracion, duracion_min, duracion_max, frecuencia,
  materiales, pasos, por_que, precaucion, ayuda, para_cerrar, niveles_cognitivos, niveles_motores, exclusiones, estado_clinico, activo, orden
) values
('VID-001', 'Elegir la ropa del día', 'Elegir qué ponerse según el clima y los planes, y dejar la ropa en orden.', 'vida_diaria', 'paso_a_paso', 'De 5 a 10 minutos', 5, 10, 'Todos los días, si les sirve.', 'Dos o tres mudadas limpias; Buena luz en el cuarto.', '["Mirar el día: asomarse a la ventana y pensar qué hay que hacer hoy.","Ver las opciones: poner dos o tres mudadas sobre la cama, separadas.","Elegir: escoger la parte de arriba, la de abajo y los zapatos.","Dejarla en orden: acomodar la ropa en el orden en que se pone, con la interior arriba."]'::jsonb, 'Practica decidir, planear y reconocer las prendas, y sostiene la autonomía para vestirse.', null, 'Si cuesta decidir, ofrecé solo dos opciones. Respetá lo que elija, aunque no combine.', 'Elegir la propia ropa también es decidir sobre el día.', array['preventivo', 'dcl', 'leve', 'moderada'], null, null, 'en_revision', true, 1),
('VID-002', 'Vestirse paso a paso', 'Vestirse en orden, en una silla firme y con la menor ayuda posible.', 'vida_diaria', 'paso_a_paso', 'De 10 a 20 minutos', 10, 20, 'De 3 a 7 veces por semana.', 'La ropa, en el orden en que se pone; Una silla firme; Zapatos cerrados, con suela que no resbale.', '["Sentarse: usar la silla firme, con los dos pies en el piso.","La parte de arriba: meter primero el brazo que más cuesta y después el otro.","La parte de abajo: pasar los pies, empezando por el lado que más cuesta, y subir la ropa hasta las rodillas.","Pararse con apoyo: agarrarse de algo firme para ponerse de pie y terminar de subir la ropa.","Medias y zapatos: volver a la silla para ponerse las medias y los zapatos cerrados."]'::jsonb, 'Mantiene la secuencia del vestido, el alcance, el equilibrio y la fuerza de las manos.', 'En una silla firme para meter las piernas en la ropa. Parar con mareo o dolor.', 'La ropa floja, con elástico o velcro, es más fácil de poner. Si se cansa, hagan una pausa después de la parte de arriba.', 'Vestirse sin apuro también mantiene la autonomía.', array['preventivo', 'dcl', 'leve', 'moderada'], array['verde', 'amarillo'], null, 'en_revision', true, 2),
('VID-003', 'Alistar el baño antes de bañarse', 'Dejar el baño seguro y todo a mano antes de entrar a la ducha.', 'vida_diaria', 'paso_a_paso', 'De 5 a 10 minutos', 5, 10, 'Antes de cada baño.', 'Jabón y champú; Un paño grande; La ropa limpia; Alfombra antideslizante.', '["Despejar y dar luz: prender la luz y quitar del piso lo que estorbe.","Asegurar el piso: poner la alfombra antideslizante y revisar que no se mueva.","Dejar todo a mano: acomodar jabón, paño y ropa a la altura del pecho, para no agacharse.","Probar el agua: abrir primero la fría y después la caliente. Probarla con la mano: tibia.","Empezar sin prisa: desvestirse en una silla firme y entrar a la ducha con apoyo."]'::jsonb, 'Previene caídas y practica anticipar y organizar una tarea de cuidado personal.', 'Piso seco, agua tibia y apoyo en agarraderas fijas. Con mareo o debilidad, dejarlo para otro momento.', 'Una silla de baño y una ducha de teléfono hacen el baño más seguro. Cubrile los hombros con el paño: da calor y cuida su intimidad.', 'Un baño bien alistado es un baño más seguro.', array['preventivo', 'dcl', 'leve', 'moderada'], array['verde', 'amarillo'], null, 'en_revision', true, 3),
('VID-004', 'El aseo frente al espejo', 'Dientes, cara y peinado, de a uno y frente al espejo.', 'vida_diaria', 'paso_a_paso', '10 minutos', 10, 10, 'Todos los días.', 'Cepillo de dientes y pasta; Un paño pequeño; Un peine o cepillo; Una silla firme, por si se cansa.', '["Los dientes: poner la pasta, cepillar arriba y abajo, y enjuagarse.","La cara: mojar el paño con agua tibia y pasarlo por la cara y el cuello.","El pelo: peinarse mirando el espejo, primero un lado y después el otro.","El toque final: ponerse crema, perfume o lo que use siempre."]'::jsonb, 'Sostiene la rutina de aseo, el uso de objetos conocidos y la imagen personal.', null, 'Dejá a la vista solo lo que se usa en cada paso. Si usa dentadura, limpiala aparte y revisá que quede cómoda.', 'Verse bien en el espejo también anima el día.', array['preventivo', 'dcl', 'leve', 'moderada'], null, null, 'en_revision', true, 4),
('VID-005', 'Lavar y secar los platos', 'Lavar, enjuagar, secar y guardar pocos platos después de comer.', 'vida_diaria', 'paso_a_paso', 'De 10 a 15 minutos', 10, 15, 'De 2 a 5 veces por semana.', 'Pocos platos y vasos que no se quiebren; Jabón y esponja; Un limpión seco.', '["Separar: apartar los cuchillos y lo que se quiebra. Botar los restos.","Enjabonar: pasar la esponja con jabón, un plato a la vez.","Enjuagar: usar agua tibia y dejar cada plato en el escurridor.","Secar y guardar: secar con el limpión y guardar en un lugar que se alcance sin estirarse."]'::jsonb, 'Trabaja la secuencia, el uso de las dos manos y la participación en la casa.', 'Cuchillos y vidrios aparte. Piso seco.', 'Si se cansa de pie, puede secar los platos en la mesa. Una alfombra antideslizante frente al fregadero ayuda a no resbalar.', 'Colaborar en la casa hace sentir útil y parte de la familia.', array['preventivo', 'dcl', 'leve', 'moderada'], array['verde', 'amarillo'], null, 'en_revision', true, 5),
('VID-006', 'Doblar y guardar la ropa limpia', 'Separar, buscar pares, doblar y guardar, en la mesa.', 'vida_diaria', 'paso_a_paso', 'De 10 a 15 minutos', 10, 15, 'De 1 a 3 veces por semana.', 'Ocho a diez prendas limpias; Una mesa despejada y una silla.', '["Separar: hacer montones: camisas, medias, paños.","Buscar pares: juntar cada media con la que le corresponde.","Doblar: estirar la prenda en la mesa y doblarla con las dos manos.","Guardar: llevar pocos montones a la vez y ponerlos en su lugar."]'::jsonb, 'Practica clasificar, emparejar y coordinar las dos manos en una tarea útil.', null, 'Empezá por lo más fácil: paños y limpiones. Si no queda perfecto, no lo vuelvas a doblar enfrente.', 'La ropa quedó lista, y las manos hicieron ejercicio.', array['preventivo', 'dcl', 'leve', 'moderada'], null, null, 'en_revision', true, 6),
('VID-007', 'Cuidar las plantas', 'Mirar, tocar la tierra, regar y quitar las hojas secas.', 'vida_diaria', 'paso_a_paso', 'De 10 a 15 minutos', 10, 15, 'De 2 a 3 veces por semana.', 'Dos o tres matas; Una regadera o jarra pequeña, a medio llenar; Sombrero, si van a salir al sol.', '["Mirar: ver cómo están las hojas y si salió algo nuevo.","Tocar la tierra: meter un dedo: si está seca, le falta agua.","Regar: echar poca agua, despacio, en cada mata.","Limpiar: quitar las hojas secas con los dedos.","Cerrar: secar el agua que haya caído al piso y lavarse las manos."]'::jsonb, 'Da un propósito, orienta en el tiempo y trabaja la observación y la motricidad fina.', 'Matas a la altura de la mesa. Sin levantar macetas pesadas.', 'Marcá en el calendario los días de riego. Hablen de las plantas que había en su casa de antes.', 'Cuidar algo vivo da un motivo para volver mañana.', array['preventivo', 'dcl', 'leve', 'moderada'], array['verde', 'amarillo'], null, 'en_revision', true, 7),
('VID-008', 'Preparar una merienda sin cocina', 'Armar una merienda sencilla, sin fuego ni cuchillos de filo.', 'vida_diaria', 'paso_a_paso', 'De 10 a 15 minutos', 10, 15, 'De 1 a 3 veces por semana.', 'Pan o galletas; Algo para untar o acompañar; Una fruta suave; Un plato, una servilleta y un cuchillo sin filo.', '["Lavarse las manos: con agua y jabón, y secarlas bien.","Sacar todo: poner en la mesa solo lo que se va a usar.","Preparar: untar el pan o partir la fruta suave, con calma.","Servir: acomodar el plato con su servilleta y algo de tomar.","Guardar: devolver cada cosa a su lugar y limpiar la mesa."]'::jsonb, 'Mantiene la participación en la comida y la secuencia de preparar, servir y guardar.', 'Solo alimentos que ya coma sin problema y que no le den alergia.', 'Dejá las cosas en la mesa en el orden en que se usan. Coman juntos lo que preparó: es la mejor parte.', 'Preparar algo con las propias manos sabe mejor.', array['preventivo', 'dcl', 'leve', 'moderada'], null, array['disfagia_sin_textura'], 'en_revision', true, 8),
('VID-009', 'La lista y las compras', 'Ver qué falta, anotarlo, comprarlo y guardarlo.', 'vida_diaria', 'paso_a_paso', 'De 15 a 30 minutos', 15, 30, '1 vez por semana.', 'Papel y lápiz; Una bolsa liviana; La plata que van a usar; Los lentes, si usa.', '["Revisar: abrir la alacena y la refrigeradora, y ver qué falta.","Anotar: escribir de tres a seis cosas, con letra grande.","Buscar: en la pulpería o el súper, encontrar cada cosa y tacharla.","Pagar: contar la plata con calma y revisar el vuelto.","Guardar: en la casa, poner cada cosa en su lugar: primero lo frío."]'::jsonb, 'Trabaja la planificación, la memoria y el manejo de la plata en una salida de verdad.', 'Siempre en compañía si se desorienta fuera de la casa.', 'Vayan a una hora con poca gente. Si hoy no salen, hagan la lista y guarden juntos las compras.', 'Hacer los mandados mantiene la memoria y las piernas en uso.', array['preventivo', 'dcl', 'leve'], array['verde', 'amarillo'], null, 'en_revision', true, 9),
('VID-010', 'Un rincón en orden, el paso libre', 'Ordenar un lugar pequeño y quitar del camino lo que hace tropezar.', 'vida_diaria', 'paso_a_paso', 'De 10 a 15 minutos', 10, 15, '1 vez por semana.', 'Dos cajas o bolsas; Buena luz.', '["Elegir un lugar: un rincón pequeño: una mesa, una gaveta o un pasillo.","Despejar el paso: quitar del camino alfombras sueltas, cables y objetos.","Decidir: separar en tres: lo que queda, lo que se guarda y lo que se va.","Poner en su lugar: dejar lo de todos los días entre la cintura y los hombros.","Probar el camino: caminar por ahí y ver que haya luz y espacio."]'::jsonb, 'Practica decidir y clasificar, y hace la casa más segura.', 'Sin subirse a sillas ni bancos y sin levantar cosas pesadas.', 'Preguntale antes de botar algo suyo. Un solo rincón por día alcanza.', 'Una casa con el paso libre es una casa más segura.', array['preventivo', 'dcl', 'leve'], array['verde', 'amarillo'], null, 'en_revision', true, 10)
-- Sin tocar estado_clinico: volver a correrla no quita una aprobación.
on conflict (codigo) do update set
  titulo = excluded.titulo, detalle = excluded.detalle, modulo = excluded.modulo, tipo = excluded.tipo, duracion = excluded.duracion, duracion_min = excluded.duracion_min, duracion_max = excluded.duracion_max, frecuencia = excluded.frecuencia, materiales = excluded.materiales, pasos = excluded.pasos, por_que = excluded.por_que, precaucion = excluded.precaucion, ayuda = excluded.ayuda, para_cerrar = excluded.para_cerrar, niveles_cognitivos = excluded.niveles_cognitivos, niveles_motores = excluded.niveles_motores, exclusiones = excluded.exclusiones, orden = excluded.orden;

commit;
