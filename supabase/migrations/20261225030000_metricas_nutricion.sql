-- Uso (Administración): cómo se usa la parte de comida y peso.
create or replace function public.metricas_nutricion(p_dias integer default 90)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(7, least(p_dias, 365)));
  d date := (desde at time zone 'America/Costa_Rica')::date;
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'personas_activas', (select count(distinct pl.patient_id) from public.plans pl
      where pl.status = 'published' and pl.publish_at >= desde and pl.publish_at <= now()),
    'medidas', (select jsonb_build_object('registros', count(*), 'personas', count(distinct patient_id),
      'con_pantorrilla', count(*) filter (where pantorrilla_cm is not null))
      from public.medidas_nutricion where fecha >= d),
    'ingesta', (select jsonb_build_object('registros', count(*), 'personas', count(distinct patient_id),
      'dias', count(distinct (patient_id, fecha)), 'con_foto', count(*) filter (where origen = 'foto'))
      from public.ingesta_comidas where fecha >= d),
    'agua', (select jsonb_build_object('dias', count(*), 'personas', count(distinct patient_id))
      from public.hidratacion_dia where fecha >= d and vasos > 0),
    'mna', (select jsonb_build_object('aplicados', count(*),
      'riesgo', count(*) filter (where puntaje between 8 and 11), 'desnutricion', count(*) filter (where puntaje <= 7))
      from public.valoraciones_clinicas where instrumento = 'mna_sf' and aplicada_en >= desde),
    'recetas', (select jsonb_build_object('pedidos', count(*), 'personas', count(distinct patient_id),
      'bloqueadas', count(*) filter (where estado = 'bloqueada'), 'errores', count(*) filter (where estado = 'error'),
      'revisadas', count(*) filter (where revision is not null), 'corregir', count(*) filter (where revision = 'corregir'))
      from public.recetas_ia where created_at >= desde),
    'menus', (select jsonb_build_object('propuestos', count(*),
      'aprobados', count(*) filter (where estado = 'aprobado'), 'descartados', count(*) filter (where estado = 'descartado'))
      from public.menus_semana where created_at >= desde),
    'recetas_dietas', (select jsonb_build_object('total', count(*), 'revisadas', count(*) filter (where apto_dietas_revisado))
      from public.media_resources where modulo::text = 'nutricion' and tipo::text <> 'juego_mente' and codigo like 'PRE-%')
  );
end;
$$;
revoke all on function public.metricas_nutricion(integer) from public, anon;
grant execute on function public.metricas_nutricion(integer) to authenticated;
