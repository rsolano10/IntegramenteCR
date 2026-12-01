-- Avisos de la app instalable: local (programados en el teléfono), push
-- (desde el servidor) o ambos. Se elige en Administración → Servicios.
--   local  el teléfono programa sus avisos al abrir la app (sin cuentas ni
--          claves, sin costo); el servidor no manda push.
--   push   todo por push desde el servidor (push-notify-tick).
--   ambos  local para el día a día y push solo para lo que sabe el servidor:
--          la semana nueva o un cambio de la clínica.
alter table public.control_servicios
  add column if not exists avisos_app_modo text not null default 'local' check (avisos_app_modo in ('local', 'push', 'ambos'));

-- Lo que la app necesita saber: el modo y qué momentos están encendidos
-- (los mismos interruptores que WhatsApp).
create or replace function public.servicios_activos()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'clara', c.clara_activa, 'voz', c.voz_proveedor, 'ia_clinica', c.ia_clinica,
    'avisos_app', case when c.push_activo then c.avisos_app_modo else 'apagado' end,
    'momentos', jsonb_build_object('manana', c.wa_manana, 'tarde', c.wa_tarde, 'noche', c.wa_noche, 'semana', c.wa_semana)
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
  if p_campo in ('wa_activo', 'wa_manana', 'wa_tarde', 'wa_noche', 'wa_semana', 'correos_activo', 'ia_clinica', 'ia_familia', 'clara_activa', 'push_activo') then
    if jsonb_typeof(p_valor) <> 'boolean' then raise exception 'Valor inválido.'; end if;
    execute format('update public.control_servicios set %I = $1, actualizado_en = now(), actualizado_por = $2 where id = 1', p_campo) using (p_valor)::boolean, auth.uid();
  elsif p_campo = 'wa_tope_diario' then
    update public.control_servicios set wa_tope_diario = (p_valor)::int, actualizado_en = now(), actualizado_por = auth.uid() where id = 1;
  elsif p_campo = 'voz_proveedor' then
    update public.control_servicios set voz_proveedor = p_valor #>> '{}', actualizado_en = now(), actualizado_por = auth.uid() where id = 1;
  elsif p_campo = 'avisos_app_modo' then
    update public.control_servicios set avisos_app_modo = p_valor #>> '{}', actualizado_en = now(), actualizado_por = auth.uid() where id = 1;
  else
    raise exception 'Ajuste inexistente.';
  end if;
  insert into public.audit_log (entidad, accion, autor_id) values ('control_servicios', p_campo || '=' || (p_valor #>> '{}'), auth.uid());
end;
$$;
revoke execute on function public.actualizar_control_servicio(text, jsonb) from public, anon;
grant execute on function public.actualizar_control_servicio(text, jsonb) to authenticated;

-- push_log: también el aviso de «la clínica cambió la semana».
alter table public.push_log drop constraint if exists push_log_tipo_check;
alter table public.push_log add constraint push_log_tipo_check check (tipo in ('start', 'prep', 'semana', 'cambio'));
