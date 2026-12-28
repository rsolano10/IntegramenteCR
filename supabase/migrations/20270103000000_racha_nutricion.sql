-- La racha de Nutrición (la mascota de Mi menú): los días con algo anotado
-- del último año. Lo de los últimos 30 días ya llega con nutricion_persona;
-- esto alcanza las rachas más largas. Solo fechas.
create or replace function public.dias_nutricion(p_patient uuid)
returns date[] language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.vinculado_a(p_patient) or public.equipo_con_tarea(p_patient)) then
    raise exception 'Sin acceso a esta persona.' using errcode = '42501';
  end if;
  return coalesce((select array_agg(d.fecha order by d.fecha) from (
    select fecha from public.menu_elecciones where patient_id = p_patient and fecha > current_date - 400
    union select fecha from public.ingesta_comidas where patient_id = p_patient and fecha > current_date - 400
    union select fecha from public.hidratacion_dia where patient_id = p_patient and vasos > 0 and fecha > current_date - 400
  ) d), '{}'::date[]);
end;
$$;
revoke all on function public.dias_nutricion(uuid) from public, anon;
grant execute on function public.dias_nutricion(uuid) to authenticated;
