-- Resumen para el médico: suma «Comida y peso» (nutrición).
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
