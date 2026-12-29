-- La hora de la próxima cita de Nutrición (rediseño, 2026-12-29): la clínica
-- la anota y la familia la recibe como aviso, tres días antes y el mismo día.
alter table public.nutricion_area add column if not exists proxima_hora time;

begin;
drop function if exists public.guardar_nutricion_area(uuid, text, text, text[], date);
-- Con valor por defecto: una pantalla abierta de antes sigue guardando.
create or replace function public.guardar_nutricion_area(p_patient uuid, p_indicaciones text, p_meta_peso text, p_metas text[], p_proxima date, p_hora time default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  update public.nutricion_area set indicaciones = nullif(btrim(coalesce(p_indicaciones, '')), ''), meta_peso = p_meta_peso,
    metas = coalesce((select array_agg(left(btrim(m), 200)) from unnest(p_metas) m where btrim(m) <> ''), '{}'),
    proxima_consulta = p_proxima, proxima_hora = case when p_proxima is null then null else p_hora end, updated_at = now()
  where patient_id = p_patient;
  if not found then raise exception 'Primero activá Nutrición para esta persona.'; end if;
end;
$$;
revoke execute on function public.guardar_nutricion_area(uuid, text, text, text[], date, time) from public, anon;
grant execute on function public.guardar_nutricion_area(uuid, text, text, text[], date, time) to authenticated;

-- El aviso de la cita, en la medición de los avisos del teléfono.
alter table public.avisos_eventos drop constraint if exists avisos_eventos_tipo_check;
alter table public.avisos_eventos add constraint avisos_eventos_tipo_check check (tipo in ('actividad', 'grupo', 'franja', 'resumen', 'cierre', 'semana', 'cambio', 'comida', 'cita', 'evaluar', 'volver', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio', 'otro'));
create or replace function public.registrar_evento_aviso(p_origen text, p_tipo text, p_accion text)
returns void
language sql security definer set search_path = public as $$
  insert into public.avisos_eventos (profile_id, origen, tipo, accion)
  select auth.uid(), p_origen,
    case when p_tipo in ('actividad', 'grupo', 'franja', 'resumen', 'cierre', 'semana', 'cambio', 'comida', 'cita', 'evaluar', 'volver', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio') then p_tipo else 'otro' end,
    p_accion
  where auth.uid() is not null and p_origen in ('local', 'push') and p_accion in ('abrir', 'empezar', 'posponer');
$$;
commit;
notify pgrst, 'reload schema';
