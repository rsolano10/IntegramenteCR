-- Simón dice: mejoras de la evaluación de diciembre.
--   1. Lo que lee el modo casa: la meta de rodillas y los movimientos que
--      esta persona no hace (los decide la clínica en la sesión de
--      consultorio y se guardan con la calibración, en valores.evitar).
--   2. Grabaciones de puntos del cuerpo (nunca video) de sesiones de
--      consultorio, para ajustar la detección con el script de repetición.
--      Solo si el profesional lo activa en esa sesión. Archivo por sesión en
--      movimiento-grabaciones/<paciente>/<sesion>.json.gz.

-- ─── 1. Casa: rodillas y movimientos a evitar ───
create or replace function public.movimiento_para_casa(p_patient uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kneeLift', b.valores -> 'kneeLift', 'evitar', coalesce(b.valores -> 'evitar', '[]'::jsonb))
  from public.movimiento_baselines b
  where b.patient_id = p_patient
    and (
      exists (select 1 from public.patient_links pl where pl.patient_id = p_patient and pl.profile_id = auth.uid() and pl.relation in ('familiar_admin', 'participante'))
      or public.puede_dirigir_movimiento(p_patient)
    )
  order by b.version desc
  limit 1;
$$;
revoke execute on function public.movimiento_para_casa(uuid) from public, anon;
grant execute on function public.movimiento_para_casa(uuid) to authenticated;

-- ─── 2. Grabaciones de puntos del cuerpo ───
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('movimiento-grabaciones', 'movimiento-grabaciones', false, 20971520, array['application/gzip', 'application/json'])
on conflict (id) do nothing;

-- La ruta empieza con el id del paciente: puede quien dirige movimiento con él.
create or replace function public.dirige_movimiento_ruta(p_name text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  begin
    v := split_part(p_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return public.puede_dirigir_movimiento(v);
end;
$$;
revoke execute on function public.dirige_movimiento_ruta(text) from public, anon;
grant execute on function public.dirige_movimiento_ruta(text) to authenticated;

drop policy if exists "movimiento-grabaciones: leer" on storage.objects;
create policy "movimiento-grabaciones: leer" on storage.objects for select to authenticated
  using (bucket_id = 'movimiento-grabaciones' and public.dirige_movimiento_ruta(name));
drop policy if exists "movimiento-grabaciones: subir" on storage.objects;
create policy "movimiento-grabaciones: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'movimiento-grabaciones' and public.dirige_movimiento_ruta(name));
drop policy if exists "movimiento-grabaciones: borrar" on storage.objects;
create policy "movimiento-grabaciones: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'movimiento-grabaciones' and (public.is_profesional() or public.es_admin()));

-- Grabaciones cuya sesión ya no existe (se borró la persona o sus datos).
-- Desde SQL no se pueden borrar archivos: las barre derechos-datos (tick).
create or replace function public.grabaciones_movimiento_huerfanas()
returns setof text
language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o
  where o.bucket_id = 'movimiento-grabaciones'
    and o.created_at < now() - interval '1 hour'
    and not exists (
      select 1 from public.sesiones_movimiento s
      where s.id::text = split_part(split_part(o.name, '/', 2), '.', 1)
    )
  limit 500;
$$;
revoke execute on function public.grabaciones_movimiento_huerfanas() from public, anon, authenticated;
grant execute on function public.grabaciones_movimiento_huerfanas() to service_role;
