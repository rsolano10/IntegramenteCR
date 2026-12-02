-- Medición de las actividades (2026-12-02): conformidad (CSAT) mensual de
-- las familias y un tablero de uso para la administración (adopción,
-- finalización, abandono por pantalla, esfuerzo y conformidad).

-- 1. Conformidad (CSAT): una pregunta al mes en Hoy, que se puede descartar.
create table if not exists public.csat_respuestas (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  -- null: «Ahora no» (se vuelve a preguntar el mes siguiente).
  valor smallint check (valor between 1 and 5),
  created_at timestamptz not null default now()
);
create index if not exists csat_respuestas_perfil on public.csat_respuestas (profile_id, created_at desc);
alter table public.csat_respuestas enable row level security;
drop policy if exists csat_respuestas_select on public.csat_respuestas;
create policy csat_respuestas_select on public.csat_respuestas for select to authenticated using (profile_id = auth.uid() or public.es_admin());
revoke insert, update, delete on public.csat_respuestas from anon, authenticated;

-- Se pregunta a una cuenta familiar con al menos 14 días y 3 actividades
-- registradas, si no respondió (ni descartó) en los últimos 30 días.
create or replace function public.csat_pendiente()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'familiar' and p.is_active
      and p.created_at < now() - interval '14 days'
      and (select count(*) from public.audit_log a where a.autor_id = p.id and a.entidad = 'Registro') >= 3
      and not exists (select 1 from public.csat_respuestas c where c.profile_id = p.id and c.created_at > now() - interval '30 days')
  );
$$;
revoke execute on function public.csat_pendiente() from public, anon;
grant execute on function public.csat_pendiente() to authenticated;

create or replace function public.responder_csat(p_valor int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión.'; end if;
  if p_valor is not null and (p_valor < 1 or p_valor > 5) then raise exception 'Valor inválido.'; end if;
  insert into public.csat_respuestas (profile_id, valor) values (auth.uid(), p_valor);
end;
$$;
revoke execute on function public.responder_csat(int) from public, anon;
grant execute on function public.responder_csat(int) to authenticated;

-- 2. Tablero de uso (Administración → Uso). Solo la administración.
-- p_dias: el período (por defecto, 90 días).
create or replace function public.metricas_uso(p_dias int default 90)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(7, least(p_dias, 365)));
  r jsonb;
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;

  with
  -- Las actividades del período: de semanas publicadas que ya empezaron.
  tareas as (
    select t.*, pl.patient_id, r.codigo, r.titulo as recurso,
      -- La fecha real de la actividad (día de la semana desde el inicio).
      ((pl.publish_at at time zone 'America/Costa_Rica')::date
        + ((array_position(array['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], t.dia) - 1
            - extract(dow from pl.publish_at at time zone 'America/Costa_Rica')::int + 7) % 7)) as fecha
    from public.plan_tasks t
    join public.plans pl on pl.id = t.plan_id and pl.status = 'published'
    left join public.media_resources r on r.id = t.media_resource_id
    where pl.publish_at >= desde and pl.publish_at <= now()
  ),
  sesiones as (
    select codigo, recurso, estado,
      coalesce((progreso -> 'uso' ->> 'terminada')::boolean, false) as terminada,
      coalesce((progreso -> 'uso' ->> 'vistas')::int, 0) as vistas,
      coalesce((progreso -> 'uso' ->> 'total')::int, 0) as total,
      progreso -> 'uso' ->> 'clara' as facil
    from tareas where progreso ? 'uso'
  ),
  -- Adopción: por semana, personas con semana publicada y personas con al
  -- menos una actividad registrada esa semana.
  semanas as (
    select generate_series(date_trunc('week', desde), date_trunc('week', now()), interval '1 week') as semana
  ),
  adopcion as (
    select s.semana,
      (select count(distinct pl.patient_id) from public.plans pl
        where pl.status = 'published' and pl.publish_at < s.semana + interval '7 days' and pl.publish_at > s.semana - interval '7 days') as con_semana,
      (select count(distinct pl.patient_id) from public.plan_tasks t join public.plans pl on pl.id = t.plan_id
        where t.registrado_en >= s.semana and t.registrado_en < s.semana + interval '7 days') as con_registro
    from semanas s
  )
  select jsonb_build_object(
    'desde', desde,
    'actividades', (select count(*) from tareas),
    'registradas', (select count(*) from tareas where estado not in ('pendiente', 'futuro')),
    -- Finalización: de las actividades de días que ya pasaron, cuántas se registraron.
    'pasadas', (select count(*) from tareas where fecha < (now() at time zone 'America/Costa_Rica')::date),
    'registradas_pasadas', (select count(*) from tareas where fecha < (now() at time zone 'America/Costa_Rica')::date and estado not in ('pendiente', 'futuro')),
    'sesiones', (select count(*) from sesiones),
    'sesiones_terminadas', (select count(*) from sesiones where terminada),
    'sesiones_registradas', (select count(*) from sesiones where estado not in ('pendiente', 'futuro')),
    'facil', (select jsonb_build_object('si', count(*) filter (where facil = 'si'), 'masomenos', count(*) filter (where facil = 'masomenos'), 'no', count(*) filter (where facil = 'no')) from sesiones),
    'csat', (select jsonb_build_object('respuestas', count(valor), 'promedio', round(avg(valor)::numeric, 1), 'satisfechos', count(*) filter (where valor >= 4), 'descartadas', count(*) filter (where valor is null))
             from public.csat_respuestas where created_at >= desde),
    'adopcion', (select coalesce(jsonb_agg(jsonb_build_object('semana', semana, 'con_semana', con_semana, 'con_registro', con_registro) order by semana), '[]'::jsonb) from adopcion),
    'por_actividad', (
      select coalesce(jsonb_agg(x order by x->>'abandonos' desc, x->>'sesiones' desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'codigo', codigo, 'titulo', max(recurso),
          'sesiones', count(*),
          'terminadas', count(*) filter (where terminada),
          'registradas', count(*) filter (where estado not in ('pendiente', 'futuro')),
          'abandonos', count(*) filter (where not terminada),
          'pantallas', max(total),
          -- Dónde salen: pantalla a la que llegaron los que no terminaron.
          'salidas', coalesce((select jsonb_object_agg(v, n) from (select s2.vistas as v, count(*) as n from sesiones s2 where s2.codigo = s.codigo and not s2.terminada group by s2.vistas) q), '{}'::jsonb),
          'dificil', count(*) filter (where facil = 'no'),
          'con_facil', count(facil)
        ) as x
        from sesiones s where codigo is not null group by codigo
      ) z
    ),
    'avisos', (select coalesce(jsonb_object_agg(tipo || ':' || accion, n), '{}'::jsonb) from (select tipo, accion, count(*) n from public.avisos_eventos where created_at >= desde group by 1, 2) a)
  ) into r;
  return r;
end;
$$;
revoke execute on function public.metricas_uso(int) from public, anon;
grant execute on function public.metricas_uso(int) to authenticated;
