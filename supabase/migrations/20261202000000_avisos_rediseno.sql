-- Rediseño de avisos (2026-12-02). Cada canal hace lo que mejor hace:
--   - el teléfono programa todo lo que tiene hora (resumen 7:30, cada
--     actividad a su hora, cierre del día 7 p.m.);
--   - push solo para lo que cambia (semana nueva, cambios de la clínica,
--     y en silencio cuando otra persona registró una actividad);
--   - WhatsApp es el respaldo: se calla para quien tiene la app con avisos
--     activos (un solo canal por persona y por momento).
-- Reemplaza el modo «En el teléfono / Push / Ambos» (avisos_app_modo queda
-- sin uso).

-- 1. Preferencias de cada cuenta (Mi cuenta → Avisos).
create table if not exists public.preferencias_avisos (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  resumen boolean not null default true,
  actividad boolean not null default true,
  cierre boolean not null default true,
  anticipacion int not null default 0 check (anticipacion in (0, 15)),
  canal text not null default 'app' check (canal in ('app', 'whatsapp')),
  actualizado_en timestamptz not null default now()
);
alter table public.preferencias_avisos enable row level security;
drop policy if exists preferencias_avisos_select on public.preferencias_avisos;
create policy preferencias_avisos_select on public.preferencias_avisos for select to authenticated using (profile_id = auth.uid());
revoke insert, update, delete on public.preferencias_avisos from anon, authenticated;

-- 2. Si el teléfono del participante avisa (lo decide la familia; por defecto sí).
alter table public.patients add column if not exists avisos_participante boolean not null default true;

-- 3. Interruptores de Administración por tipo de aviso de la app.
alter table public.control_servicios add column if not exists app_resumen boolean not null default true;
alter table public.control_servicios add column if not exists app_actividad boolean not null default true;
alter table public.control_servicios add column if not exists app_cierre boolean not null default true;
alter table public.control_servicios add column if not exists app_semana boolean not null default true;

create or replace function public.servicios_activos()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'clara', c.clara_activa, 'voz', c.voz_proveedor, 'ia_clinica', c.ia_clinica,
    'avisos_app', case when c.push_activo then 'local' else 'apagado' end,
    'app', jsonb_build_object('resumen', c.app_resumen, 'actividad', c.app_actividad, 'cierre', c.app_cierre, 'semana', c.app_semana)
  )
  from public.control_servicios c where c.id = 1;
$$;
revoke execute on function public.servicios_activos() from public, anon;
grant execute on function public.servicios_activos() to authenticated;

create or replace function public.actualizar_control_servicio(p_campo text, p_valor jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  if p_campo in ('wa_activo', 'wa_manana', 'wa_tarde', 'wa_noche', 'wa_semana', 'correos_activo', 'ia_clinica', 'ia_familia', 'clara_activa', 'push_activo',
                 'app_resumen', 'app_actividad', 'app_cierre', 'app_semana') then
    if jsonb_typeof(p_valor) <> 'boolean' then raise exception 'Valor inválido.'; end if;
    execute format('update public.control_servicios set %I = $1, actualizado_en = now(), actualizado_por = $2 where id = 1', p_campo) using (p_valor)::boolean, auth.uid();
  elsif p_campo = 'wa_tope_diario' then
    update public.control_servicios set wa_tope_diario = (p_valor)::int, actualizado_en = now(), actualizado_por = auth.uid() where id = 1;
  elsif p_campo = 'voz_proveedor' then
    update public.control_servicios set voz_proveedor = p_valor #>> '{}', actualizado_en = now(), actualizado_por = auth.uid() where id = 1;
  else
    raise exception 'Ajuste inexistente.';
  end if;
  insert into public.audit_log (entidad, accion, autor_id) values ('control_servicios', p_campo || '=' || (p_valor #>> '{}'), auth.uid());
end;
$$;
revoke execute on function public.actualizar_control_servicio(text, jsonb) from public, anon;
grant execute on function public.actualizar_control_servicio(text, jsonb) to authenticated;

-- 4. Leer y guardar las preferencias. Incluye, para cada persona que la
-- cuenta administra y que tiene su propia cuenta de participante, si su
-- teléfono avisa; y, para cada persona vinculada, ese mismo valor (el
-- teléfono del participante lo lee para saber si programa avisos).
create or replace function public.preferencias_avisos()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'resumen', coalesce(pa.resumen, true),
    'actividad', coalesce(pa.actividad, true),
    'cierre', coalesce(pa.cierre, true),
    'anticipacion', coalesce(pa.anticipacion, 0),
    'canal', coalesce(pa.canal, 'app'),
    'participantes', coalesce((
      select jsonb_agg(jsonb_build_object('patient_id', p.id, 'nombre', p.nombre, 'activo', p.avisos_participante) order by p.nombre)
      from public.patient_links l
      join public.patients p on p.id = l.patient_id
      where l.profile_id = auth.uid() and l.relation = 'familiar_admin'
        and exists (select 1 from public.patient_links lp where lp.patient_id = p.id and lp.relation = 'participante')
    ), '[]'::jsonb),
    'avisos_participante', coalesce((
      select jsonb_object_agg(p.id, p.avisos_participante)
      from public.patient_links l
      join public.patients p on p.id = l.patient_id
      where l.profile_id = auth.uid()
    ), '{}'::jsonb)
  )
  from (select 1) x
  left join public.preferencias_avisos pa on pa.profile_id = auth.uid();
$$;
revoke execute on function public.preferencias_avisos() from public, anon;
grant execute on function public.preferencias_avisos() to authenticated;

create or replace function public.guardar_preferencias_avisos(p_resumen boolean, p_actividad boolean, p_cierre boolean, p_anticipacion int, p_canal text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if p_anticipacion not in (0, 15) or p_canal not in ('app', 'whatsapp') then raise exception 'Valor inválido.'; end if;
  insert into public.preferencias_avisos (profile_id, resumen, actividad, cierre, anticipacion, canal)
  values (auth.uid(), p_resumen, p_actividad, p_cierre, p_anticipacion, p_canal)
  on conflict (profile_id) do update set resumen = excluded.resumen, actividad = excluded.actividad, cierre = excluded.cierre,
    anticipacion = excluded.anticipacion, canal = excluded.canal, actualizado_en = now();
end;
$$;
revoke execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text) from public, anon;
grant execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text) to authenticated;

create or replace function public.guardar_avisos_participante(p_patient_id uuid, p_activo boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.patient_links where patient_id = p_patient_id and profile_id = auth.uid() and relation = 'familiar_admin') then
    raise exception 'Solo la familia que administra la cuenta.' using errcode = '42501';
  end if;
  update public.patients set avisos_participante = p_activo where id = p_patient_id;
end;
$$;
revoke execute on function public.guardar_avisos_participante(uuid, boolean) from public, anon;
grant execute on function public.guardar_avisos_participante(uuid, boolean) to authenticated;

-- 5. Qué se hace con los avisos (para saber si sirven): tocar, empezar,
-- posponer. Sin contenido, solo el tipo y la acción.
create table if not exists public.avisos_eventos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  origen text not null check (origen in ('local', 'push')),
  tipo text not null check (tipo in ('actividad', 'grupo', 'resumen', 'cierre', 'semana', 'cambio', 'otro')),
  accion text not null check (accion in ('abrir', 'empezar', 'posponer')),
  created_at timestamptz not null default now()
);
create index if not exists avisos_eventos_fecha on public.avisos_eventos (created_at);
alter table public.avisos_eventos enable row level security;
drop policy if exists avisos_eventos_select on public.avisos_eventos;
create policy avisos_eventos_select on public.avisos_eventos for select to authenticated using (public.es_admin());
revoke insert, update, delete on public.avisos_eventos from anon, authenticated;

create or replace function public.registrar_evento_aviso(p_origen text, p_tipo text, p_accion text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.avisos_eventos (profile_id, origen, tipo, accion)
  select auth.uid(), p_origen,
    case when p_tipo in ('actividad', 'grupo', 'resumen', 'cierre', 'semana', 'cambio') then p_tipo else 'otro' end,
    p_accion
  where auth.uid() is not null and p_origen in ('local', 'push') and p_accion in ('abrir', 'empezar', 'posponer');
$$;
revoke execute on function public.registrar_evento_aviso(text, text, text) from public, anon;
grant execute on function public.registrar_evento_aviso(text, text, text) to authenticated;

-- 6. Registro de push: también los cambios de la clínica.
alter table public.push_log drop constraint if exists push_log_tipo_check;
alter table public.push_log add constraint push_log_tipo_check check (tipo in ('start', 'prep', 'semana', 'cambio'));
