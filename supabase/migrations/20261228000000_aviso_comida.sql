-- Recordatorio de comida y agua (2026-12-24): la caja sale de Hoy y el
-- teléfono recuerda anotar (1:30 p.m.; si la familia lo pide, también a las
-- 8:00 p.m.). Al tocarlo se abre la pantalla «Comida y agua».

-- 1. Cuántas veces al día (0 apagado, 1 o 2) y el interruptor de Administración.
alter table public.preferencias_avisos add column if not exists comida int not null default 1 check (comida in (0, 1, 2));
alter table public.control_servicios add column if not exists app_comida boolean not null default true;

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
    'app', jsonb_build_object('resumen', c.app_resumen, 'actividad', c.app_actividad, 'cierre', c.app_cierre, 'semana', c.app_semana, 'comida', c.app_comida)
  )
  from public.control_servicios c where c.id = 1;
$$;

create or replace function public.actualizar_control_servicio(p_campo text, p_valor jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  if p_campo in ('wa_activo', 'wa_manana', 'wa_tarde', 'wa_noche', 'wa_semana', 'correos_activo', 'ia_clinica', 'ia_familia', 'clara_activa', 'push_activo',
                 'app_resumen', 'app_actividad', 'app_cierre', 'app_semana', 'app_comida') then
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

-- 2. Leer: suma «comida» y «con_familia» (personas que ya acompaña una
-- familia: ahí anota la familia, y el teléfono de la persona no lo recuerda).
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
    'comida', coalesce(pa.comida, 1),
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
    ), '{}'::jsonb),
    'con_familia', coalesce((
      select jsonb_object_agg(l.patient_id, exists (select 1 from public.patient_links lf where lf.patient_id = l.patient_id and lf.relation = 'familiar_admin'))
      from public.patient_links l
      where l.profile_id = auth.uid()
    ), '{}'::jsonb)
  )
  from (select 1) x
  left join public.preferencias_avisos pa on pa.profile_id = auth.uid();
$$;

-- 3. Guardar: p_comida es opcional, así las versiones instaladas que no lo
-- mandan siguen funcionando y no lo cambian.
drop function if exists public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text);
create or replace function public.guardar_preferencias_avisos(p_resumen boolean, p_actividad boolean, p_cierre boolean, p_anticipacion int, p_canal text, p_comida int default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if p_anticipacion not in (0, 15) or p_canal not in ('app', 'whatsapp') or coalesce(p_comida, 1) not in (0, 1, 2) then raise exception 'Valor inválido.'; end if;
  insert into public.preferencias_avisos (profile_id, resumen, actividad, cierre, anticipacion, canal, comida)
  values (auth.uid(), p_resumen, p_actividad, p_cierre, p_anticipacion, p_canal, coalesce(p_comida, 1))
  on conflict (profile_id) do update set resumen = excluded.resumen, actividad = excluded.actividad, cierre = excluded.cierre,
    anticipacion = excluded.anticipacion, canal = excluded.canal,
    comida = coalesce(p_comida, preferencias_avisos.comida), actualizado_en = now();
end;
$$;
revoke execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text, int) from public, anon;
grant execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text, int) to authenticated;

-- 4. Medir si sirve: el tipo «comida».
alter table public.avisos_eventos drop constraint if exists avisos_eventos_tipo_check;
alter table public.avisos_eventos add constraint avisos_eventos_tipo_check check (tipo in ('actividad', 'grupo', 'resumen', 'cierre', 'semana', 'cambio', 'comida', 'otro'));
create or replace function public.registrar_evento_aviso(p_origen text, p_tipo text, p_accion text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.avisos_eventos (profile_id, origen, tipo, accion)
  select auth.uid(), p_origen,
    case when p_tipo in ('actividad', 'grupo', 'resumen', 'cierre', 'semana', 'cambio', 'comida') then p_tipo else 'otro' end,
    p_accion
  where auth.uid() is not null and p_origen in ('local', 'push') and p_accion in ('abrir', 'empezar', 'posponer');
$$;
