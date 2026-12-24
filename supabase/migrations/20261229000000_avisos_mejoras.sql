-- Mejoras de los avisos (2026-12-24): horario propio, comida solo si hace
-- falta, envíos con cola y reintentos, medición, y «Necesito ayuda» al
-- instante en el teléfono de la familia.

-- ─── 1. Preferencias ───
alter table public.preferencias_avisos add column if not exists silencio_desde int not null default 21 check (silencio_desde in (20, 21, 22));
alter table public.preferencias_avisos add column if not exists silencio_hasta int not null default 7 check (silencio_hasta in (6, 7, 8));
alter table public.preferencias_avisos add column if not exists cierre_hora int not null default 19 check (cierre_hora in (18, 19, 20));
-- Comida: null = la familia no lo tocó (se recuerda solo si hay un objetivo
-- de nutrición). El 1 que había era el valor por defecto, no una elección.
alter table public.preferencias_avisos alter column comida drop not null;
alter table public.preferencias_avisos alter column comida drop default;
update public.preferencias_avisos set comida = null where comida = 1;

-- Objetivo de nutrición: el eje nutricional en amarillo o rojo (el mismo
-- criterio de pendientes_nutricion, con el ajuste manual del equipo).
create or replace function public.con_objetivo_nutricion(p_patient uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select coalesce(p.tier_override_nutricional::text, cp.nutricional::text) in ('amarillo', 'rojo')
    from public.patients p left join public.clinical_profiles cp on cp.patient_id = p.id
    where p.id = p_patient
  ), false);
$$;
revoke execute on function public.con_objetivo_nutricion(uuid) from public, anon, authenticated;

create or replace function public.preferencias_avisos()
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'resumen', coalesce(pa.resumen, true),
    'actividad', coalesce(pa.actividad, true),
    'cierre', coalesce(pa.cierre, true),
    'comida', coalesce(pa.comida, case when exists (
      select 1 from public.patient_links l where l.profile_id = auth.uid() and l.relation in ('familiar_admin', 'participante') and public.con_objetivo_nutricion(l.patient_id)
    ) then 1 else 0 end),
    'comida_personas', case when pa.comida is not null then '{}'::jsonb else coalesce((
      select jsonb_object_agg(l.patient_id, public.con_objetivo_nutricion(l.patient_id))
      from public.patient_links l where l.profile_id = auth.uid() and l.relation in ('familiar_admin', 'participante')
    ), '{}'::jsonb) end,
    'anticipacion', coalesce(pa.anticipacion, 0),
    'canal', coalesce(pa.canal, 'app'),
    'silencio_desde', coalesce(pa.silencio_desde, 21),
    'silencio_hasta', coalesce(pa.silencio_hasta, 7),
    'cierre_hora', coalesce(pa.cierre_hora, 19),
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

-- Lo nuevo es opcional: las versiones instaladas que no lo mandan no lo cambian.
drop function if exists public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text, int);
create or replace function public.guardar_preferencias_avisos(
  p_resumen boolean, p_actividad boolean, p_cierre boolean, p_anticipacion int, p_canal text, p_comida int default null,
  p_silencio_desde int default null, p_silencio_hasta int default null, p_cierre_hora int default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if p_anticipacion not in (0, 15) or p_canal not in ('app', 'whatsapp') or coalesce(p_comida, 1) not in (0, 1, 2)
     or coalesce(p_silencio_desde, 21) not in (20, 21, 22) or coalesce(p_silencio_hasta, 7) not in (6, 7, 8) or coalesce(p_cierre_hora, 19) not in (18, 19, 20)
  then raise exception 'Valor inválido.'; end if;
  insert into public.preferencias_avisos (profile_id, resumen, actividad, cierre, anticipacion, canal, comida, silencio_desde, silencio_hasta, cierre_hora)
  values (auth.uid(), p_resumen, p_actividad, p_cierre, p_anticipacion, p_canal, p_comida, coalesce(p_silencio_desde, 21), coalesce(p_silencio_hasta, 7), coalesce(p_cierre_hora, 19))
  on conflict (profile_id) do update set resumen = excluded.resumen, actividad = excluded.actividad, cierre = excluded.cierre,
    anticipacion = excluded.anticipacion, canal = excluded.canal,
    comida = coalesce(p_comida, preferencias_avisos.comida),
    silencio_desde = coalesce(p_silencio_desde, preferencias_avisos.silencio_desde),
    silencio_hasta = coalesce(p_silencio_hasta, preferencias_avisos.silencio_hasta),
    cierre_hora = coalesce(p_cierre_hora, preferencias_avisos.cierre_hora),
    actualizado_en = now();
end;
$$;
revoke execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text, int, int, int, int) from public, anon;
grant execute on function public.guardar_preferencias_avisos(boolean, boolean, boolean, int, text, int, int, int, int) to authenticated;

-- ─── 2. Envíos del servidor: cola, silencio y reintentos ───
alter table public.push_log add column if not exists payload jsonb;
alter table public.push_log add column if not exists intentos int not null default 0;
alter table public.push_log add column if not exists enviar_desde timestamptz not null default now();
alter table public.push_log drop constraint if exists push_log_tipo_check;
alter table public.push_log add constraint push_log_tipo_check check (tipo in ('start', 'prep', 'semana', 'cambio', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio'));
alter table public.push_log drop constraint if exists push_log_estado_check;
alter table public.push_log add constraint push_log_estado_check check (estado in ('pendiente', 'enviando', 'enviado', 'fallido', 'sin_configurar', 'sin_telefono'));
create index if not exists push_log_por_enviar on public.push_log (enviar_desde) where estado in ('pendiente', 'fallido');

-- ─── 3. Qué va a avisar cada teléfono ───
-- Lo pasado queda (ya sonó); lo que falta se reemplaza cada vez que el
-- teléfono reprograma. Sin títulos ni nombres: tipo, hora y actividades.
create table if not exists public.avisos_telefonos (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  telefono text not null,
  planes uuid[] not null default '{}',
  actualizado_en timestamptz not null default now(),
  primary key (profile_id, telefono)
);
create table if not exists public.avisos_programados (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  telefono text not null,
  aviso_id bigint not null,
  at timestamptz not null,
  tipo text not null,
  tareas uuid[] not null default '{}',
  primary key (profile_id, telefono, aviso_id, at)
);
create index if not exists avisos_programados_at on public.avisos_programados (at);
alter table public.avisos_telefonos enable row level security;
alter table public.avisos_programados enable row level security;
revoke all on public.avisos_telefonos, public.avisos_programados from anon, authenticated;
grant select, insert, update, delete on public.avisos_telefonos, public.avisos_programados to service_role;

create or replace function public.registrar_avisos_programados(p_telefono text, p_planes uuid[], p_avisos jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if length(coalesce(p_telefono, '')) not between 1 and 64 or jsonb_typeof(p_avisos) <> 'array' or jsonb_array_length(p_avisos) > 80 or coalesce(array_length(p_planes, 1), 0) > 60 then
    raise exception 'Datos inválidos.';
  end if;
  insert into public.avisos_telefonos (profile_id, telefono, planes) values (auth.uid(), p_telefono, coalesce(p_planes, '{}'))
  on conflict (profile_id, telefono) do update set planes = excluded.planes, actualizado_en = now();
  delete from public.avisos_programados
    where profile_id = auth.uid() and ((telefono = p_telefono and at > now()) or at < now() - interval '180 days');
  insert into public.avisos_programados (profile_id, telefono, aviso_id, at, tipo, tareas)
  select auth.uid(), p_telefono, (x ->> 'id')::bigint, (x ->> 'at')::timestamptz, left(x ->> 'tipo', 20),
    coalesce((select array_agg(t::uuid) from jsonb_array_elements_text(coalesce(x -> 'tareas', '[]'::jsonb)) t), '{}')
  from jsonb_array_elements(p_avisos) x
  on conflict do nothing;
end;
$$;
revoke execute on function public.registrar_avisos_programados(text, uuid[], jsonb) from public, anon;
grant execute on function public.registrar_avisos_programados(text, uuid[], jsonb) to authenticated;

-- ─── 4. Toques: los tipos nuevos ───
alter table public.avisos_eventos drop constraint if exists avisos_eventos_tipo_check;
alter table public.avisos_eventos add constraint avisos_eventos_tipo_check check (tipo in ('actividad', 'grupo', 'franja', 'resumen', 'cierre', 'semana', 'cambio', 'comida', 'evaluar', 'volver', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio', 'otro'));
create or replace function public.registrar_evento_aviso(p_origen text, p_tipo text, p_accion text)
returns void
language sql security definer set search_path = public as $$
  insert into public.avisos_eventos (profile_id, origen, tipo, accion)
  select auth.uid(), p_origen,
    case when p_tipo in ('actividad', 'grupo', 'franja', 'resumen', 'cierre', 'semana', 'cambio', 'comida', 'evaluar', 'volver', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio') then p_tipo else 'otro' end,
    p_accion
  where auth.uid() is not null and p_origen in ('local', 'push') and p_accion in ('abrir', 'empezar', 'posponer');
$$;

-- Por tipo: cuántos sonaron, cuántos se tocaron y, si nombraban
-- actividades, cuántos terminaron con una registrada en las 3 horas siguientes.
create or replace function public.metricas_avisos(p_dias int default 90)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(7, least(p_dias, 180)));
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  return coalesce((
    with sonaron as (
      select a.tipo, count(*) n, count(*) filter (where cardinality(a.tareas) > 0) con_tareas,
        count(*) filter (where exists (select 1 from public.plan_tasks t where t.id = any (a.tareas) and t.registrado_en >= a.at and t.registrado_en < a.at + interval '3 hours')) hechas
      from public.avisos_programados a where a.at >= desde and a.at <= now() group by a.tipo
      union all
      select l.tipo, count(*), 0, 0 from public.push_log l where l.estado = 'enviado' and l.created_at >= desde group by l.tipo
    ),
    toques as (
      select e.tipo, count(*) filter (where e.accion <> 'posponer') n, count(*) filter (where e.accion = 'posponer') pospuestos
      from public.avisos_eventos e where e.created_at >= desde group by e.tipo
    )
    select jsonb_agg(jsonb_build_object('tipo', coalesce(s.tipo, t.tipo), 'avisos', coalesce(s.n, 0), 'tocados', coalesce(t.n, 0), 'pospuestos', coalesce(t.pospuestos, 0),
      'con_tareas', coalesce(s.con_tareas, 0), 'hechas', coalesce(s.hechas, 0)) order by coalesce(s.n, 0) desc, coalesce(t.n, 0) desc)
    from sonaron s full join toques t on t.tipo = s.tipo
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.metricas_avisos(int) from public, anon;
grant execute on function public.metricas_avisos(int) to authenticated;

-- ─── 5. «Necesito ayuda»: al instante ───
-- Desde la base, así sale igual con cualquier versión de la app. Si el
-- llamado falla, el pedido queda guardado de todos modos.
create or replace function public.avisar_pedido_ayuda()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    perform net.http_post(
      url := 'https://vamjqcmklwrkjcgzwsnm.supabase.co/functions/v1/push-notify-tick',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_cron_secret')),
      body := jsonb_build_object('pedidoAyuda', new.id)
    );
  exception when others then
    raise warning 'avisar_pedido_ayuda: %', sqlerrm;
  end;
  return new;
end;
$$;
revoke execute on function public.avisar_pedido_ayuda() from public, anon, authenticated;
drop trigger if exists pedidos_ayuda_avisar on public.pedidos_ayuda;
create trigger pedidos_ayuda_avisar after insert on public.pedidos_ayuda for each row execute function public.avisar_pedido_ayuda();

-- Para el botón «Llamar a …» de la familia.
create or replace function public.telefono_participante(p_patient_id uuid)
returns text
language sql stable security definer set search_path = public as $$
  select pr.whatsapp_phone
  from public.patient_links pl join public.profiles pr on pr.id = pl.profile_id
  where pl.patient_id = p_patient_id and pl.relation = 'participante' and pr.whatsapp_phone is not null
    and public.has_patient_link(p_patient_id, array['familiar_admin']::public.patient_relation[])
  order by pl.created_at limit 1;
$$;
revoke execute on function public.telefono_participante(uuid) from public, anon;
grant execute on function public.telefono_participante(uuid) to authenticated;

-- ─── 6. WhatsApp: un solo mensaje por día ───
update public.control_servicios set wa_manana = true, wa_tarde = false, wa_noche = false, wa_tope_diario = 1, actualizado_en = now() where id = 1;
