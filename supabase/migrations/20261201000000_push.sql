-- Notificaciones push de la app instalable (iOS/Android). Aparte de
-- WhatsApp: su propio registro de envíos (push_log), así un canal nunca
-- frena al otro. Los mismos momentos del día que WhatsApp (mañana, tarde,
-- noche anterior, semana nueva) y los mismos interruptores por momento; un
-- interruptor propio en Administración (push_activo). La web no cambia.

-- ─── Dispositivos ───
create table if not exists public.push_tokens (
  token text primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  plataforma text not null check (plataforma in ('ios', 'android')),
  created_at timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists push_tokens_profile on public.push_tokens (profile_id);
alter table public.push_tokens enable row level security;
drop policy if exists push_tokens_select on public.push_tokens;
create policy push_tokens_select on public.push_tokens for select to authenticated using (profile_id = auth.uid());
revoke insert, update, delete on public.push_tokens from anon, authenticated;

create or replace function public.registrar_push_token(p_token text, p_plataforma text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if coalesce(btrim(p_token), '') = '' or p_plataforma not in ('ios', 'android') then raise exception 'Datos inválidos.'; end if;
  -- El mismo teléfono con otra cuenta: el token pasa a la cuenta actual.
  insert into public.push_tokens (token, profile_id, plataforma) values (p_token, auth.uid(), p_plataforma)
  on conflict (token) do update set profile_id = excluded.profile_id, plataforma = excluded.plataforma, actualizado_en = now();
end;
$$;
revoke execute on function public.registrar_push_token(text, text) from public, anon;
grant execute on function public.registrar_push_token(text, text) to authenticated;

create or replace function public.quitar_push_token(p_token text)
returns void
language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and profile_id = auth.uid();
$$;
revoke execute on function public.quitar_push_token(text) from public, anon;
grant execute on function public.quitar_push_token(text) to authenticated;

-- Cuenta desactivada o eliminada: sin avisos al teléfono.
create or replace function public.push_sin_cuenta_activa()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_active = false and coalesce(old.is_active, true) then
    delete from public.push_tokens where profile_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_push_sin_cuenta on public.profiles;
create trigger profiles_push_sin_cuenta after update of is_active on public.profiles
  for each row execute function public.push_sin_cuenta_activa();

-- ─── Registro de envíos ───
create table if not exists public.push_log (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete cascade,
  tipo text not null check (tipo in ('start', 'prep', 'semana')),
  clave text not null,
  estado text not null check (estado in ('enviado', 'fallido', 'sin_configurar')),
  error text,
  created_at timestamptz not null default now(),
  unique (profile_id, tipo, clave)
);
alter table public.push_log enable row level security;
drop policy if exists push_log_select on public.push_log;
create policy push_log_select on public.push_log for select to authenticated using (profile_id = auth.uid() or public.es_admin());
revoke insert, update, delete on public.push_log from anon, authenticated;

-- ─── Interruptor en Administración ───
alter table public.control_servicios add column if not exists push_activo boolean not null default true;

create or replace function public.actualizar_control_servicio(p_campo text, p_valor jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  if p_campo in ('wa_activo', 'wa_manana', 'wa_tarde', 'wa_noche', 'wa_semana', 'correos_activo', 'ia_clinica', 'ia_familia', 'clara_activa', 'push_activo') then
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

-- ─── Cada 10 minutos, como WhatsApp ───
select cron.unschedule('push-notify-tick') where exists (select 1 from cron.job where jobname = 'push-notify-tick');
select cron.schedule(
  'push-notify-tick',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://vamjqcmklwrkjcgzwsnm.supabase.co/functions/v1/push-notify-tick',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
