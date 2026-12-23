-- Panel de la clínica (2026-12-23):
--   1. Cuentas de prueba: una marca por paciente que el administrador pone o
--      quita; las métricas del programa las dejan afuera.
--   2. panel_senales(): por familia, lo que pasa en la semana antes de que se
--      vuelva un problema (días sin registrar, «Hoy no» seguidos, actividades
--      difíciles, comentarios) y los pedidos de ayuda sin ver.
--   3. metricas_programa(): las del administrador, sin cuentas de prueba:
--      adherencia de las últimas 4 semanas, el recorrido de las familias,
--      ingresos del mes y familias perdidas.

alter table public.patients add column if not exists es_prueba boolean not null default false;

create or replace function public.marcar_paciente_prueba(p_id uuid, p_valor boolean)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede marcar cuentas de prueba.' using errcode = '42501';
  end if;
  update public.patients set es_prueba = p_valor where id = p_id;
end;
$$;
revoke all on function public.marcar_paciente_prueba(uuid, boolean) from public, anon;
grant execute on function public.marcar_paciente_prueba(uuid, boolean) to authenticated;

create or replace function public.panel_senales()
returns table(
  patient_id uuid,
  nombre text,
  es_prueba boolean,
  semana_activa boolean,
  ultimo_registro timestamptz,
  dias_sin_registrar integer,
  no_seguidos integer,
  dificiles_7d integer,
  comentarios_7d integer,
  ultimo_comentario text,
  pedidos_sin_ver integer,
  ultimo_pedido timestamptz
)
language plpgsql
stable security definer
set search_path to 'public'
as $$
declare
  v_hoy date := (now() at time zone 'America/Costa_Rica')::date;
begin
  if not public.is_profesional() then
    raise exception 'Solo el equipo clínico puede ver esta información.' using errcode = '42501';
  end if;

  return query
  with base as (
    select pt.id, pt.nombre, pt.es_prueba, cur.inicio,
      case
        when cur.inicio is null then null
        when extract(dow from cur.inicio) = 0 then cur.inicio + 6
        else cur.inicio + (7 - extract(dow from cur.inicio))::int
      end as fin
    from public.patients pt
    left join lateral (
      select (p.publish_at at time zone 'America/Costa_Rica')::date as inicio
      from public.plans p
      where p.patient_id = pt.id and p.status = 'published' and p.publish_at <= now()
      order by p.publish_at desc
      limit 1
    ) cur on true
  ),
  reg as (
    select p.patient_id, t.estado, t.registrado_en, t.dificultad_percibida, t.comentario
    from public.plan_tasks t
    join public.plans p on p.id = t.plan_id
    where t.registrado_en is not null and not coalesce(t.es_onboarding, false)
  ),
  ultimos as (
    select r.patient_id, max(r.registrado_en) as ultimo,
      count(*) filter (where r.dificultad_percibida = 'dificil' and r.registrado_en > now() - interval '7 days')::int as dificiles,
      count(*) filter (where nullif(btrim(r.comentario), '') is not null and r.registrado_en > now() - interval '7 days')::int as comentarios
    from reg r
    group by r.patient_id
  ),
  -- «Hoy no» seguidos: los registros más recientes antes del primero que no lo es.
  racha as (
    select x.patient_id, count(*)::int as n
    from (
      select r.patient_id, r.estado,
        sum(case when r.estado <> 'no' then 1 else 0 end) over (partition by r.patient_id order by r.registrado_en desc rows unbounded preceding) as cortes
      from reg r
    ) x
    where x.cortes = 0
    group by x.patient_id
  ),
  coment as (
    select distinct on (r.patient_id) r.patient_id, btrim(r.comentario) as texto
    from reg r
    where nullif(btrim(r.comentario), '') is not null and r.registrado_en > now() - interval '7 days'
    order by r.patient_id, r.registrado_en desc
  ),
  pedidos as (
    select pa.patient_id, count(*)::int as n, max(pa.created_at) as ultimo
    from public.pedidos_ayuda pa
    where pa.visto_at is null and pa.created_at > now() - interval '14 days'
    group by pa.patient_id
  ),
  calc as (
    select b.*, (b.fin is not null and b.fin >= v_hoy) as activa,
      u.ultimo, u.dificiles, u.comentarios, ra.n as racha_no, c.texto, pe.n as pedidos, pe.ultimo as ultimo_pedido
    from base b
    left join ultimos u on u.patient_id = b.id
    left join racha ra on ra.patient_id = b.id
    left join coment c on c.patient_id = b.id
    left join pedidos pe on pe.patient_id = b.id
  )
  select c.id, c.nombre, c.es_prueba, c.activa, c.ultimo,
    -- Solo con una semana en curso: días desde el último registro (o desde
    -- que empezó la semana, si fue después).
    case when c.activa then (v_hoy - greatest(c.inicio, coalesce((c.ultimo at time zone 'America/Costa_Rica')::date, c.inicio)))::int end,
    coalesce(c.racha_no, 0),
    coalesce(c.dificiles, 0),
    coalesce(c.comentarios, 0),
    c.texto,
    coalesce(c.pedidos, 0),
    c.ultimo_pedido
  from calc c
  where (c.activa and v_hoy - greatest(c.inicio, coalesce((c.ultimo at time zone 'America/Costa_Rica')::date, c.inicio)) >= 3)
     or coalesce(c.racha_no, 0) >= 2
     or coalesce(c.dificiles, 0) > 0
     or coalesce(c.comentarios, 0) > 0
     or coalesce(c.pedidos, 0) > 0;
end;
$$;
revoke all on function public.panel_senales() from public, anon;
grant execute on function public.panel_senales() to authenticated;

create or replace function public.metricas_programa(p_con_prueba boolean)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $$
declare
  v_hoy date := (now() at time zone 'America/Costa_Rica')::date;
  -- Lunes de esta semana.
  v_lunes date := v_hoy - ((extract(isodow from v_hoy)::int) - 1);
  v_mes date := date_trunc('month', v_hoy)::date;
  v_semanas jsonb;
  v_embudo jsonb;
  v_ingresos jsonb;
  v_res jsonb;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede ver las métricas generales.' using errcode = '42501';
  end if;

  -- Adherencia por semana (de lunes a domingo, según cuándo empezó la
  -- semana de la familia): hechas o en parte sobre las que ya tocaban.
  select coalesce(jsonb_agg(jsonb_build_object('desde', s.desde, 'hechas', s.hechas, 'total', s.total, 'familias', s.familias) order by s.desde), '[]'::jsonb)
  into v_semanas
  from (
    select w.desde,
      count(t.id) filter (where t.estado in ('realizado', 'parcial'))::int as hechas,
      count(t.id) filter (where t.estado <> 'futuro')::int as total,
      count(distinct p.patient_id)::int as familias
    from (select v_lunes - 7 * i as desde from generate_series(0, 3) as i) w
    left join public.plans p
      on p.status = 'published' and p.publish_at <= now()
      and (p.publish_at at time zone 'America/Costa_Rica')::date between w.desde and w.desde + 6
      and exists (select 1 from public.patients pt where pt.id = p.patient_id and (p_con_prueba or not pt.es_prueba))
    left join public.plan_tasks t on t.plan_id = p.id and not coalesce(t.es_onboarding, false)
    group by w.desde
  ) s;

  select jsonb_build_object(
    'cuestionario', count(*) filter (where pt.onboarding_complete),
    'aprobadas', count(*) filter (where pt.aprobada_en is not null),
    'semana_gratis', count(*) filter (where pt.demo_inicio is not null),
    'pagadas', count(*) filter (where pt.pagada_desde is not null),
    'activas_30d', count(*) filter (where public.ultima_actividad_paciente(pt.id) > now() - interval '30 days' and pt.aprobada_en is not null),
    'perdidas', count(*) filter (where pt.aprobada_en is not null and coalesce(public.ultima_actividad_paciente(pt.id), pt.aprobada_en) <= now() - interval '30 days'),
    'rechazadas', count(*) filter (where pt.rechazada_en is not null)
  )
  into v_embudo
  from public.patients pt
  where p_con_prueba or not pt.es_prueba;

  select jsonb_build_object(
    'mes', coalesce(sum(pg.monto) filter (where pg.fecha_pago >= v_mes), 0),
    'mes_anterior', coalesce(sum(pg.monto) filter (where pg.fecha_pago >= (v_mes - interval '1 month')::date and pg.fecha_pago < v_mes), 0),
    'pagos_mes', count(*) filter (where pg.fecha_pago >= v_mes)
  )
  into v_ingresos
  from public.pagos pg
  where p_con_prueba or not exists (select 1 from public.patients pt where pt.id = pg.patient_id and pt.es_prueba);

  v_res := jsonb_build_object(
    'pacientes', (select count(*) from public.patients where p_con_prueba or not es_prueba),
    'de_prueba', (select count(*) from public.patients where es_prueba),
    'semanas', v_semanas,
    'embudo', v_embudo,
    'ingresos', v_ingresos
  );
  return v_res;
end;
$$;
revoke all on function public.metricas_programa(boolean) from public, anon;
grant execute on function public.metricas_programa(boolean) to authenticated;

