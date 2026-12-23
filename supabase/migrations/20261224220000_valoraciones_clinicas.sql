-- Evaluación neuropsicológica 2026-12-23, puntos 1, 2, 5 y 7.
--
--   1. Valoraciones clínicas: línea base y control cada 6 meses con
--      instrumentos breves de uso libre (IQCODE-16, Lawton, GDS-15) que
--      aplica la clínica o el equipo. La familia nunca ve puntajes.
--   2. El cuestionario se revisa cada 6 meses: onboarding_answers.revisado_en
--      (la familia confirma «sigue todo igual» o edita) y historial_perfil
--      guarda cada cambio de color para que la clínica revise el plan.
--   5. La etapa la confirma un profesional: CDR global o GDS/FAST de
--      Reisberg, guardado como valoración; al confirmarla queda como ajuste.
--   7. pendientes_clinicos(): lo que la clínica tiene que mirar por persona
--      (eje cognitivo a revisar, valoraciones, etapa sin confirmar, perfil
--      que cambió, actividades que conviene ajustar), para el Panel.
--
-- Aplicada con `supabase db query --linked -f` (nunca db push).

-- ─── 1 y 5. Valoraciones clínicas ───
create table if not exists public.valoraciones_clinicas (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  instrumento text not null check (instrumento in ('iqcode16', 'lawton', 'gds15', 'cdr', 'gds_fast')),
  respuestas jsonb not null default '{}'::jsonb,
  puntaje numeric not null,
  resultado text,
  momento text not null default 'control' check (momento in ('linea_base', 'control')),
  etapa text check (etapa in ('preventivo', 'dcl', 'leve', 'moderada', 'avanzada')),
  nota text,
  aplicada_en date not null default current_date,
  aplicada_por uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists valoraciones_clinicas_paciente on public.valoraciones_clinicas (patient_id, instrumento, aplicada_en desc);
alter table public.valoraciones_clinicas enable row level security;
drop policy if exists "valoraciones clinicas: clinica y equipo con tarea" on public.valoraciones_clinicas;
create policy "valoraciones clinicas: clinica y equipo con tarea" on public.valoraciones_clinicas for select to authenticated
  using (public.is_profesional() or (public.es_equipo() and exists (
    select 1 from public.tareas_equipo t where t.patient_id = valoraciones_clinicas.patient_id and t.asignada_a = auth.uid() and t.estado <> 'cancelada')));
grant select on public.valoraciones_clinicas to authenticated;

-- Guardar una valoración. El puntaje lo calcula la app (src/lib/instrumentos.ts)
-- y acá se valida el rango. CDR o GDS/FAST con etapa: si la guarda la
-- clínica, la etapa queda confirmada (ajuste de la etapa).
create or replace function public.guardar_valoracion_clinica(
  p_patient uuid, p_instrumento text, p_respuestas jsonb, p_puntaje numeric, p_resultado text,
  p_nota text default null, p_fecha date default null, p_etapa text default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_momento text;
begin
  if not (public.is_profesional() or (public.es_equipo() and exists (
      select 1 from public.tareas_equipo t where t.patient_id = p_patient and t.asignada_a = auth.uid() and t.estado <> 'cancelada'))) then
    raise exception 'Solo la clínica o el equipo que acompaña a esta persona.' using errcode = '42501';
  end if;
  if not (
    (p_instrumento = 'iqcode16' and p_puntaje between 1 and 5) or
    (p_instrumento = 'lawton' and p_puntaje between 0 and 8) or
    (p_instrumento = 'gds15' and p_puntaje between 0 and 15) or
    (p_instrumento = 'cdr' and p_puntaje in (0, 0.5, 1, 2, 3)) or
    (p_instrumento = 'gds_fast' and p_puntaje between 1 and 7)
  ) then raise exception 'Puntaje fuera de rango para %.', p_instrumento; end if;
  if p_fecha is not null and p_fecha > current_date then raise exception 'La fecha no puede ser futura.'; end if;
  v_momento := case when exists (select 1 from public.valoraciones_clinicas v where v.patient_id = p_patient and v.instrumento = p_instrumento) then 'control' else 'linea_base' end;
  insert into public.valoraciones_clinicas (patient_id, instrumento, respuestas, puntaje, resultado, momento, etapa, nota, aplicada_en, aplicada_por)
  values (p_patient, p_instrumento, coalesce(p_respuestas, '{}'::jsonb), p_puntaje, nullif(btrim(coalesce(p_resultado, '')), ''), v_momento,
          case when p_instrumento in ('cdr', 'gds_fast') then p_etapa end,
          nullif(btrim(coalesce(p_nota, '')), ''), coalesce(p_fecha, current_date), auth.uid())
  returning id into v_id;
  if p_instrumento in ('cdr', 'gds_fast') and p_etapa is not null and public.is_profesional() then
    perform public.ajustar_valoracion(p_patient, 'etapa', p_etapa);
  end if;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (p_patient, 'valoracion_clinica', p_instrumento || ':' || v_id, auth.uid());
  return v_id;
end;
$$;
revoke execute on function public.guardar_valoracion_clinica(uuid, text, jsonb, numeric, text, text, date, text) from public, anon;
grant execute on function public.guardar_valoracion_clinica(uuid, text, jsonb, numeric, text, text, date, text) to authenticated;

-- Borrar una cargada por error (solo la clínica).
create or replace function public.borrar_valoracion_clinica(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_patient uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  delete from public.valoraciones_clinicas where id = p_id returning patient_id into v_patient;
  if v_patient is not null then
    insert into public.audit_log (patient_id, entidad, accion, autor_id) values (v_patient, 'valoracion_clinica', 'borrar:' || p_id, auth.uid());
  end if;
end;
$$;
revoke execute on function public.borrar_valoracion_clinica(uuid) from public, anon;
grant execute on function public.borrar_valoracion_clinica(uuid) to authenticated;

-- ─── 2. El cuestionario se revisa cada 6 meses ───
alter table public.onboarding_answers add column if not exists revisado_en timestamptz;
update public.onboarding_answers set revisado_en = coalesce(updated_at, now()) where revisado_en is null;
alter table public.onboarding_answers alter column revisado_en set default now();

create or replace function public.marcar_cuestionario_revisado()
returns trigger language plpgsql as $$
begin
  if new.answers is distinct from old.answers then new.revisado_en := now(); end if;
  return new;
end;
$$;
drop trigger if exists cuestionario_revisado on public.onboarding_answers;
create trigger cuestionario_revisado before update on public.onboarding_answers
  for each row execute function public.marcar_cuestionario_revisado();

-- «Sigue todo igual»: quien administra la cuenta (o la clínica).
create or replace function public.confirmar_cuestionario_vigente(p_patient uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v timestamptz;
begin
  if not (public.is_profesional() or exists (
      select 1 from public.patient_links pl where pl.patient_id = p_patient and pl.profile_id = auth.uid() and pl.relation in ('familiar_admin', 'participante'))) then
    raise exception 'Sin permiso.' using errcode = '42501';
  end if;
  update public.onboarding_answers set revisado_en = now() where patient_id = p_patient returning revisado_en into v;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (p_patient, 'cuestionario', 'sigue_igual', auth.uid());
  return v;
end;
$$;
revoke execute on function public.confirmar_cuestionario_vigente(uuid) from public, anon;
grant execute on function public.confirmar_cuestionario_vigente(uuid) to authenticated;

-- Cada cambio de color que sale del cuestionario.
create table if not exists public.historial_perfil (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.patients(id) on delete cascade,
  antes jsonb not null,
  despues jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists historial_perfil_paciente on public.historial_perfil (patient_id, created_at desc);
alter table public.historial_perfil enable row level security;
drop policy if exists "historial perfil: clinica" on public.historial_perfil;
create policy "historial perfil: clinica" on public.historial_perfil for select to authenticated using (public.is_profesional());
grant select on public.historial_perfil to authenticated;

create or replace function public.registrar_cambio_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.cognitivo, new.fisico, new.funcional, new.nutricional) is distinct from (old.cognitivo, old.fisico, old.funcional, old.nutricional) then
    insert into public.historial_perfil (patient_id, antes, despues)
    values (new.patient_id,
      jsonb_build_object('cognitivo', old.cognitivo, 'fisico', old.fisico, 'funcional', old.funcional, 'nutricional', old.nutricional),
      jsonb_build_object('cognitivo', new.cognitivo, 'fisico', new.fisico, 'funcional', new.funcional, 'nutricional', new.nutricional));
  end if;
  return new;
end;
$$;
drop trigger if exists cambio_perfil on public.clinical_profiles;
create trigger cambio_perfil after update on public.clinical_profiles
  for each row execute function public.registrar_cambio_perfil();

-- ─── 7. Lo que la clínica tiene que mirar, por persona ───
-- motivos: [{tipo, texto}] con tipo en cognitivo_a_revisar,
-- valoracion_inicial, valoracion_control, etapa_sin_confirmar,
-- perfil_cambio, nivel.
create or replace function public.pendientes_clinicos()
returns table (patient_id uuid, nombre text, motivos jsonb, desde timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  return query
  with activos as (
    select p.id, p.nombre, p.aprobada_en, p.tier_override_cognitivo
    from public.patients p
    where p.aprobada_en is not null and p.rechazada_en is null
  ),
  ult as (
    select v.patient_id, max(v.aplicada_en) filter (where v.instrumento in ('iqcode16', 'lawton', 'gds15')) as base,
           bool_or(v.instrumento in ('cdr', 'gds_fast')) as etapa
    from public.valoraciones_clinicas v group by v.patient_id
  ),
  calif as (
    -- Las dos últimas veces que contaron cómo le resultó cada actividad.
    select pl.patient_id, pt.media_resource_id, mr.titulo,
           (mr.extras ->> 'modo') = 'interactiva' as interactiva,
           coalesce(pt.nivel_interactivo::text, case when (mr.extras ->> 'modo') = 'interactiva' then coalesce(nullif(mr.extras ->> 'nivel', ''), 'suave') end) as nivel,
           pt.dificultad_percibida as dif,
           row_number() over (partition by pl.patient_id, pt.media_resource_id order by pl.publish_at desc, pt.sort_order desc nulls last) as n,
           pl.publish_at
    from public.plan_tasks pt
    join public.plans pl on pl.id = pt.plan_id
    join public.media_resources mr on mr.id = pt.media_resource_id
    where pt.dificultad_percibida is not null and pl.publish_at > now() - interval '120 days'
  ),
  sug as (
    select a.patient_id, a.titulo,
           case when a.dif = 'dificil' and (not a.interactiva or a.nivel <> 'suave') then 'bajar'
                when a.dif = 'facil' and a.interactiva and a.nivel <> 'retador' then 'subir' end as dir
    from calif a join calif b on b.patient_id = a.patient_id and b.media_resource_id = a.media_resource_id and b.n = 2
    where a.n = 1 and a.dif = b.dif and a.nivel is not distinct from b.nivel
      -- Si ya se reasignó con otro nivel después, está atendida.
      and not exists (
        select 1 from public.plan_tasks pt2 join public.plans pl2 on pl2.id = pt2.plan_id
        where pl2.patient_id = a.patient_id and pt2.media_resource_id = a.media_resource_id and pl2.publish_at > a.publish_at
          and pt2.nivel_interactivo is not null and pt2.nivel_interactivo::text is distinct from a.nivel)
  ),
  m as (
    select x.id as pid, x.nombre as pnombre, x.aprobada_en as pdesde, jsonb_build_object('tipo', 'cognitivo_a_revisar', 'texto', cp.revision_cognitiva) as motivo
      from activos x join public.clinical_profiles cp on cp.patient_id = x.id
      where cp.revision_cognitiva is not null and x.tier_override_cognitivo is null
    union all
    select x.id, x.nombre, x.aprobada_en, jsonb_build_object('tipo', 'valoracion_inicial', 'texto', 'Falta la valoración inicial (IQCODE, Lawton y GDS-15).')
      from activos x left join ult u on u.patient_id = x.id where u.base is null
    union all
    select x.id, x.nombre, (u.base + interval '6 months')::timestamptz, jsonb_build_object('tipo', 'valoracion_control', 'texto', 'Toca la valoración de control: la última fue el ' || to_char(u.base, 'DD/MM/YYYY') || '.')
      from activos x join ult u on u.patient_id = x.id where u.base < current_date - interval '6 months'
    union all
    select x.id, x.nombre, x.aprobada_en, jsonb_build_object('tipo', 'etapa_sin_confirmar', 'texto', 'La etapa es la que informó la familia: falta confirmarla (CDR o GDS/FAST).')
      from activos x left join ult u on u.patient_id = x.id where not coalesce(u.etapa, false)
    union all
    -- Cambio neto en los últimos 14 días (lo primero de antes contra lo último de después).
    select x.id, x.nombre, f.ultimo, jsonb_build_object('tipo', 'perfil_cambio', 'texto',
        'Cambió el perfil al actualizar el cuestionario: ' || c.lista || '. Revisá el plan.')
      from activos x
      cross join lateral (
        select max(h.created_at) as ultimo,
               (array_agg(h.antes order by h.id asc))[1] as a0,
               (array_agg(h.despues order by h.id desc))[1] as d1
        from public.historial_perfil h where h.patient_id = x.id and h.created_at > now() - interval '14 days'
      ) f
      cross join lateral (
        select string_agg(e.lbl || ' ' || (f.a0 ->> e.k) || ' → ' || (f.d1 ->> e.k), ', ' order by e.o) as lista
        from (values (1, 'cognitivo', 'cognitivo'), (2, 'fisico', 'físico'), (3, 'funcional', 'funcional'), (4, 'nutricional', 'nutricional')) e(o, k, lbl)
        where (f.a0 ->> e.k) is distinct from (f.d1 ->> e.k)
      ) c
      where f.ultimo is not null and c.lista is not null
    union all
    select x.id, x.nombre, x.aprobada_en, jsonb_build_object('tipo', 'nivel', 'texto',
        case when count(*) = 1 then 'Conviene ajustar «' || min(s.titulo) || '»: ' || case min(s.dir) when 'subir' then 'le resultó fácil' else 'le resultó difícil' end || ' las dos últimas veces.'
             else 'Conviene ajustar ' || string_agg('«' || s.titulo || '» (' || case s.dir when 'subir' then 'fácil' else 'difícil' end || ')', ', ' order by s.titulo) || ': así le resultaron las dos últimas veces.' end)
      from activos x join sug s on s.patient_id = x.id where s.dir is not null
      group by x.id, x.nombre, x.aprobada_en
  )
  select m.pid, m.pnombre, jsonb_agg(m.motivo order by m.motivo ->> 'tipo'), min(m.pdesde)
  from m group by m.pid, m.pnombre;
end;
$$;
revoke execute on function public.pendientes_clinicos() from public, anon;
grant execute on function public.pendientes_clinicos() to authenticated;
