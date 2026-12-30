-- Mejoras del perfil de la clínica (2026-12-30).
-- 1. Biblioteca: aprobar recursos desde la app, con historial y opinión del equipo.
-- 2. Panel: posponer pendientes y responsable por familia.
-- 3. Ficha: línea de tiempo, cambios del cuestionario, objetivos y motivo de baja.
-- 4. Plantillas: con qué plantilla se armó cada semana y cómo resultó.
-- 5. Administración: saldo de Gemini y resumen diario por correo.

-- ─── 1. Biblioteca ───────────────────────────────────────────────────────
alter table public.media_resources alter column estado_clinico set default 'en_revision';

create table if not exists public.recurso_decisiones (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.media_resources(id) on delete cascade,
  decision text not null check (decision in ('aprobado', 'cambios', 'bloqueado', 'reabierto')),
  nota text,
  autor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists recurso_decisiones_recurso on public.recurso_decisiones (resource_id, created_at desc);
alter table public.recurso_decisiones enable row level security;
create policy "recurso_decisiones: clinica lee" on public.recurso_decisiones for select to authenticated using (public.is_profesional());

alter table public.tareas_equipo add column if not exists recursos uuid[];
alter table public.tareas_equipo add column if not exists recordada_en timestamptz;
alter table public.tareas_equipo drop constraint tareas_equipo_tipo_check;
alter table public.tareas_equipo add constraint tareas_equipo_tipo_check check (tipo in
  ('revisar_paciente', 'revisar_semana', 'armar_semana', 'revisar_plantilla', 'revisar_borrador', 'valorar_paciente', 'sesion_movimiento', 'revisar_recursos', 'otra'));

create table if not exists public.recurso_opiniones (
  tarea_id uuid not null references public.tareas_equipo(id) on delete cascade,
  resource_id uuid not null references public.media_resources(id) on delete cascade,
  autor_id uuid not null references public.profiles(id) on delete cascade,
  opinion text not null check (opinion in ('aprobar', 'cambios')),
  nota text,
  created_at timestamptz not null default now(),
  primary key (tarea_id, resource_id)
);
alter table public.recurso_opiniones enable row level security;
create policy "recurso_opiniones: clinica o autor lee" on public.recurso_opiniones for select to authenticated using (public.is_profesional() or autor_id = auth.uid());

-- Lo que señaló la IA antes de la revisión humana. Nunca aprueba.
create table if not exists public.recurso_prerevision (
  resource_id uuid primary key references public.media_resources(id) on delete cascade,
  avisos jsonb not null default '[]'::jsonb,
  huella text not null,
  generado_en timestamptz not null default now()
);
alter table public.recurso_prerevision enable row level security;
create policy "recurso_prerevision: clinica lee" on public.recurso_prerevision for select to authenticated using (public.is_profesional());

-- El estado clínico solo cambia con una decisión registrada: lo que se crea
-- desde la app entra «En revisión». Las migraciones (sin sesión) quedan igual.
create or replace function public.cuidar_estado_clinico() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.estado_clinico := 'en_revision';
  elsif new.estado_clinico is distinct from old.estado_clinico and coalesce(current_setting('app.decidir_recurso', true), '') <> '1' then
    raise exception 'El estado se cambia desde «Por aprobar».' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cuidar_estado_clinico on public.media_resources;
create trigger cuidar_estado_clinico before insert or update on public.media_resources for each row execute function public.cuidar_estado_clinico();

create or replace function public.decidir_recurso(p_id uuid, p_decision text, p_nota text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  if not public.is_profesional() then raise exception 'Solo la clínica o la coordinación.' using errcode = '42501'; end if;
  if p_decision not in ('aprobado', 'cambios', 'bloqueado', 'reabierto') then raise exception 'Decisión inválida.'; end if;
  if p_decision in ('cambios', 'bloqueado') and v_nota is null then raise exception 'Contá qué hay que cambiar.'; end if;
  perform set_config('app.decidir_recurso', '1', true);
  update public.media_resources
     set estado_clinico = case p_decision when 'aprobado' then 'aprobado' when 'bloqueado' then 'bloqueado' else 'en_revision' end, updated_at = now()
   where id = p_id;
  if not found then raise exception 'El recurso ya no existe.'; end if;
  perform set_config('app.decidir_recurso', '', true);
  insert into public.recurso_decisiones (resource_id, decision, nota, autor_id) values (p_id, p_decision, v_nota, auth.uid());
  insert into public.audit_log (entidad, accion, autor_id) values ('media_resources', p_decision || ':' || p_id, auth.uid());
end $$;

create or replace function public.crear_tarea_recursos(p_asignada_a uuid, p_recursos uuid[], p_vence date default null, p_detalle text default null, p_area text default null) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid; v_area text; v_ids uuid[]; n int;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica o la coordinación.' using errcode = '42501'; end if;
  select coalesce(nullif(btrim(coalesce(p_area, '')), ''), especialidad) into v_area
    from public.profiles where id = p_asignada_a and role in ('equipo', 'profesional') and is_active;
  if not found then raise exception 'Elegí a alguien del equipo clínico.'; end if;
  select array_agg(m.id order by m.codigo nulls last, m.titulo) into v_ids from public.media_resources m where m.id = any (p_recursos);
  n := coalesce(array_length(v_ids, 1), 0);
  if n = 0 then raise exception 'Elegí al menos un recurso.'; end if;
  insert into public.tareas_equipo (tipo, titulo, detalle, asignada_a, creada_por, vence, area, recursos)
  values ('revisar_recursos', case when n = 1 then 'Revisar 1 recurso' else 'Revisar ' || n || ' recursos' end, nullif(btrim(coalesce(p_detalle, '')), ''), p_asignada_a, auth.uid(), p_vence, v_area, v_ids)
  returning id into v_id;
  insert into public.audit_log (entidad, accion, autor_id) values ('tarea_equipo', 'crear:' || v_id, auth.uid());
  return v_id;
end $$;

-- Los recursos de una tarea, con las notas internas y la opinión ya dada.
create or replace function public.recursos_de_tarea(p_tarea uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare t public.tareas_equipo;
begin
  select * into t from public.tareas_equipo where id = p_tarea;
  if t.id is null or not (public.is_profesional() or t.asignada_a = auth.uid()) then raise exception 'Sin acceso.' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('recurso', to_jsonb(m), 'interno', to_jsonb(i), 'opinion', o.opinion, 'nota', o.nota) order by m.codigo nulls last, m.titulo)
    from public.media_resources m
    left join public.media_resources_interno i on i.resource_id = m.id
    left join public.recurso_opiniones o on o.resource_id = m.id and o.tarea_id = t.id
    where m.id = any (t.recursos)), '[]'::jsonb);
end $$;

create or replace function public.opinar_recurso(p_tarea uuid, p_recurso uuid, p_opinion text, p_nota text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
declare t public.tareas_equipo; v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  select * into t from public.tareas_equipo where id = p_tarea;
  if t.id is null or t.asignada_a <> auth.uid() then raise exception 'No es tu tarea.' using errcode = '42501'; end if;
  if t.estado not in ('pendiente', 'en_curso') then raise exception 'La tarea ya está cerrada.'; end if;
  if not (p_recurso = any (coalesce(t.recursos, '{}'))) then raise exception 'Ese recurso no está en la tarea.'; end if;
  if p_opinion = 'cambios' and v_nota is null then raise exception 'Contá qué cambiarías.'; end if;
  insert into public.recurso_opiniones (tarea_id, resource_id, autor_id, opinion, nota) values (p_tarea, p_recurso, auth.uid(), p_opinion, v_nota)
  on conflict (tarea_id, resource_id) do update set opinion = excluded.opinion, nota = excluded.nota, created_at = now();
  update public.tareas_equipo set estado = 'en_curso', updated_at = now() where id = p_tarea and estado = 'pendiente';
end $$;

-- Cuánto se usa cada recurso y cómo sale (sin cuentas de prueba, salvo que se pidan).
create or replace function public.uso_recursos(p_con_prueba boolean default true)
returns table (resource_id uuid, veces int, personas int, hechas int, dificiles int, ultima timestamptz)
language sql stable security definer set search_path to 'public' as $$
  select t.media_resource_id, count(*)::int, count(distinct p.patient_id)::int,
    count(*) filter (where t.estado in ('realizado', 'parcial'))::int,
    count(*) filter (where t.dificultad_percibida = 'dificil')::int, max(p.publish_at)
  from public.plan_tasks t join public.plans p on p.id = t.plan_id join public.patients pt on pt.id = p.patient_id
  where public.is_profesional() and t.media_resource_id is not null and p.status = 'published' and (p_con_prueba or not coalesce(pt.es_prueba, false))
  group by 1;
$$;

drop function public.tareas_equipo_lista();
create function public.tareas_equipo_lista()
returns table (id uuid, tipo text, titulo text, detalle text, estado text, resultado text, respuesta text, vence date, created_at timestamptz, resuelta_en timestamptz, patient_id uuid, paciente text, plan_id uuid, plan_inicio timestamptz, plantilla_id uuid, plantilla text, asignada_a uuid, asignada_nombre text, asignada_area text, creada_por_nombre text, eje text, archivada boolean, aportes integer, area text, decision jsonb, vista_en timestamptz, por_decidir integer, recursos uuid[])
language sql stable security definer set search_path to 'public' as $$
  select t.id, t.tipo, t.titulo, t.detalle, t.estado, t.resultado, t.respuesta, t.vence, t.created_at, t.resuelta_en,
    t.patient_id, pt.nombre, t.plan_id, pl.publish_at, t.plantilla_id, ps.nombre,
    t.asignada_a, a.nombre, a.especialidad, c.nombre, t.eje, t.archivada,
    case when t.tipo = 'revisar_recursos' then (select count(*)::int from public.recurso_opiniones o where o.tarea_id = t.id) else
    (select count(*)::int from public.revision_items i where i.tarea_id = t.id or (i.autor_id = t.asignada_a
       and i.objeto = (public.objeto_de_tarea(t)).objeto and i.objeto_id = (public.objeto_de_tarea(t)).objeto_id and i.created_at >= t.created_at)) end,
    coalesce(t.area, a.especialidad), t.decision, t.vista_en,
    (select count(*)::int from public.revision_items i where i.estado = 'abierta' and (i.tarea_id = t.id or (i.autor_id = t.asignada_a
       and i.objeto = (public.objeto_de_tarea(t)).objeto and i.objeto_id = (public.objeto_de_tarea(t)).objeto_id and i.created_at >= t.created_at))),
    t.recursos
  from public.tareas_equipo t
  left join public.patients pt on pt.id = t.patient_id
  left join public.plans pl on pl.id = t.plan_id
  left join public.plantillas_semana ps on ps.id = t.plantilla_id
  join public.profiles a on a.id = t.asignada_a
  left join public.profiles c on c.id = t.creada_por
  where public.is_profesional() or t.asignada_a = auth.uid()
  order by (t.estado in ('pendiente', 'en_curso')) desc, t.vence nulls last, t.created_at desc;
$$;

-- ─── 2. Panel ────────────────────────────────────────────────────────────
create table if not exists public.panel_pospuestos (
  clave text primary key,
  patient_id uuid references public.patients(id) on delete cascade,
  hasta date not null,
  motivo text,
  autor_id uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.panel_pospuestos enable row level security;
create policy "panel_pospuestos: clinica" on public.panel_pospuestos for all to authenticated using (public.is_profesional()) with check (public.is_profesional());

create table if not exists public.responsables_familia (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  asignado_por uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.responsables_familia enable row level security;
create policy "responsables_familia: clinica" on public.responsables_familia for all to authenticated using (public.is_profesional()) with check (public.is_profesional());

-- ─── 3. Ficha ────────────────────────────────────────────────────────────
create table if not exists public.cuestionario_cambios (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.patients(id) on delete cascade,
  cambios jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists cuestionario_cambios_paciente on public.cuestionario_cambios (patient_id, created_at desc);
alter table public.cuestionario_cambios enable row level security;
create policy "cuestionario_cambios: clinica lee" on public.cuestionario_cambios for select to authenticated using (public.is_profesional());

-- Solo lo que cambió de una respuesta que ya existía: completar una pregunta
-- nueva no es un cambio.
create or replace function public.registrar_cambio_cuestionario() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare v jsonb;
begin
  select jsonb_agg(jsonb_build_object('id', k.key, 'antes', old.answers -> k.key, 'despues', k.value)) into v
  from jsonb_each(coalesce(new.answers, '{}'::jsonb)) k
  where old.answers ? k.key and (old.answers -> k.key) is distinct from k.value and (old.answers -> k.key) not in ('null'::jsonb, '""'::jsonb, '[]'::jsonb);
  if v is not null then insert into public.cuestionario_cambios (patient_id, cambios) values (new.patient_id, v); end if;
  return new;
end $$;
drop trigger if exists registrar_cambio_cuestionario on public.onboarding_answers;
create trigger registrar_cambio_cuestionario after update of answers on public.onboarding_answers for each row execute function public.registrar_cambio_cuestionario();

create table if not exists public.objetivos_persona (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  texto text not null check (length(btrim(texto)) between 3 and 300),
  modulos text[] not null default '{}',
  meta_fecha date,
  estado text not null default 'activo' check (estado in ('activo', 'logrado', 'dejado')),
  creado_por uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  cerrado_en timestamptz
);
create index if not exists objetivos_persona_paciente on public.objetivos_persona (patient_id);
alter table public.objetivos_persona enable row level security;
create policy "objetivos_persona: clinica" on public.objetivos_persona for all to authenticated using (public.is_profesional()) with check (public.is_profesional());

create or replace function public.objetivos_de(p_patient uuid)
returns table (id uuid, texto text, modulos text[], meta_fecha date, estado text, created_at timestamptz, cerrado_en timestamptz, hechas int, total int)
language sql stable security definer set search_path to 'public' as $$
  select o.id, o.texto, o.modulos, o.meta_fecha, o.estado, o.created_at, o.cerrado_en, coalesce(a.hechas, 0), coalesce(a.total, 0)
  from public.objetivos_persona o
  left join lateral (
    select count(*) filter (where t.estado in ('realizado', 'parcial'))::int hechas, count(*)::int total
    from public.plan_tasks t join public.plans p on p.id = t.plan_id join public.media_resources m on m.id = t.media_resource_id
    where p.patient_id = o.patient_id and p.status = 'published' and p.publish_at <= now() and p.publish_at >= o.created_at - interval '6 days'
      and (o.cerrado_en is null or p.publish_at <= o.cerrado_en) and m.modulo::text = any (o.modulos)
  ) a on true
  where o.patient_id = p_patient and public.is_profesional()
  order by (o.estado = 'activo') desc, o.meta_fecha nulls last, o.created_at desc;
$$;

create table if not exists public.motivos_baja (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  motivo text not null check (motivo in ('sin_tiempo', 'costo', 'salud', 'no_le_gusto', 'dificil_de_usar', 'otro_servicio', 'fallecimiento', 'no_responde', 'otro')),
  nota text,
  autor_id uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.motivos_baja enable row level security;
create policy "motivos_baja: clinica" on public.motivos_baja for all to authenticated using (public.is_profesional()) with check (public.is_profesional());

-- Todo lo que pasó con una persona, en orden. Una fila por hecho.
create or replace function public.linea_tiempo(p_patient uuid)
returns table (fecha timestamptz, tipo text, dato jsonb)
language sql stable security definer set search_path to 'public' as $$
  select x.fecha, x.tipo, x.dato from (
    select v.aplicada_en::timestamptz + interval '18 hours' as fecha, 'valoracion' as tipo, jsonb_build_object('instrumento', v.instrumento, 'puntaje', v.puntaje, 'resultado', v.resultado, 'nota', v.nota) as dato
      from public.valoraciones_clinicas v where v.patient_id = p_patient
    union all
    select a.created_at, 'alerta', jsonb_build_object('tipo', a.tipo, 'atendida', a.atendida_at is not null) from public.alertas_riesgo a where a.patient_id = p_patient
    union all
    select m.fecha::timestamptz + interval '18 hours', 'peso', jsonb_build_object('peso', m.peso_kg, 'pantorrilla', m.pantorrilla_cm) from public.medidas_nutricion m where m.patient_id = p_patient
    union all
    select n.created_at, 'nota', jsonb_build_object('texto', n.texto, 'autor', pr.nombre) from public.notas_clinicas n left join public.profiles pr on pr.id = n.autor_id where n.patient_id = p_patient
    union all
    select p.publish_at, 'semana', jsonb_build_object('total', count(t.id), 'hechas', count(t.id) filter (where t.estado in ('realizado', 'parcial')), 'preocupacion', p.review_preocupacion, 'revisada', p.reviewed_at is not null)
      from public.plans p left join public.plan_tasks t on t.plan_id = p.id
      where p.patient_id = p_patient and p.status = 'published' and p.origen = 'clinica' and p.publish_at <= now() group by p.id
    union all
    select h.created_at, 'perfil', jsonb_build_object('antes', h.antes, 'despues', h.despues) from public.historial_perfil h where h.patient_id = p_patient
    union all
    select c.created_at, 'cuestionario', jsonb_build_object('cambios', c.cambios) from public.cuestionario_cambios c where c.patient_id = p_patient
    union all
    select o.created_at, 'objetivo', jsonb_build_object('texto', o.texto, 'momento', 'inicio') from public.objetivos_persona o where o.patient_id = p_patient
    union all
    select o.cerrado_en, 'objetivo', jsonb_build_object('texto', o.texto, 'momento', o.estado) from public.objetivos_persona o where o.patient_id = p_patient and o.cerrado_en is not null
    union all
    select pt.aprobada_en, 'ingreso', '{}'::jsonb from public.patients pt where pt.id = p_patient and pt.aprobada_en is not null
  ) x
  where public.is_profesional()
  order by x.fecha desc limit 200;
$$;

-- ─── 4. Plantillas ───────────────────────────────────────────────────────
alter table public.plans add column if not exists plantilla_id uuid references public.plantillas_semana(id) on delete set null;
create or replace function public.trg_plantilla_del_plan() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.plantilla_id is null and new.origen = 'clinica' then
    new.plantilla_id := coalesce(
      (select s.id from public.plantillas_semana s where s.id = nullif(current_setting('app.plantilla', true), '')::uuid),
      (select b.plantilla_id from public.semanas_borrador b where b.patient_id = new.patient_id));
  end if;
  return new;
end $$;
drop trigger if exists plantilla_del_plan on public.plans;
create trigger plantilla_del_plan before insert on public.plans for each row execute function public.trg_plantilla_del_plan();

-- Cómo resultó cada plantilla: usos, cuánto se completa y qué se quita más.
create or replace function public.resultado_plantillas()
returns table (plantilla_id uuid, usos int, total int, hechas int, dificiles int, mas_quitada text, veces_quitada int)
language sql stable security definer set search_path to 'public' as $$
  with pl as (select p.id, p.plantilla_id from public.plans p where p.plantilla_id is not null and p.status = 'published' and p.publish_at < now() - interval '6 days'),
  quitadas as (
    select pl.plantilla_id, m.titulo, count(distinct pl.id)::int n,
      row_number() over (partition by pl.plantilla_id order by count(distinct pl.id) desc, m.titulo) r
    from pl join public.plantilla_tareas x on x.plantilla_id = pl.plantilla_id join public.media_resources m on m.id = x.media_resource_id
    where not exists (select 1 from public.plan_tasks t where t.plan_id = pl.id and t.media_resource_id = x.media_resource_id)
    group by pl.plantilla_id, m.titulo)
  select pl.plantilla_id, count(distinct pl.id)::int, count(t.id)::int, count(t.id) filter (where t.estado in ('realizado', 'parcial'))::int,
    count(t.id) filter (where t.dificultad_percibida = 'dificil')::int, max(q.titulo), max(q.n)
  from pl left join public.plan_tasks t on t.plan_id = pl.id left join quitadas q on q.plantilla_id = pl.plantilla_id and q.r = 1
  where public.is_profesional() group by pl.plantilla_id;
$$;

-- Una plantilla nueva a partir de una semana ya hecha. Se deja afuera lo que
-- no se hizo y lo que era solo para esa persona.
create or replace function public.plantilla_desde_semana(p_plan uuid, p_nombre text, p_perfil text default null, p_solo_hechas boolean default true) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare v_id uuid; v_n int;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if nullif(btrim(coalesce(p_nombre, '')), '') is null then raise exception 'Poné un nombre.'; end if;
  insert into public.plantillas_semana (nombre, perfil_objetivo, created_by) values (btrim(p_nombre), nullif(btrim(coalesce(p_perfil, '')), ''), auth.uid()) returning id into v_id;
  insert into public.plantilla_tareas (plantilla_id, dia_idx, hora, media_resource_id, orden, nivel_interactivo)
  select v_id, array_position(array['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], t.dia) - 1, t.hora, t.media_resource_id, row_number() over (order by t.sort_order), t.nivel_interactivo
  from public.plan_tasks t join public.media_resources m on m.id = t.media_resource_id and m.activo
  where t.plan_id = p_plan and not coalesce(t.es_onboarding, false) and array_position(array['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], t.dia) is not null
    and (not p_solo_hechas or t.estado in ('realizado', 'parcial'));
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Esa semana no tiene actividades de la biblioteca para copiar.'; end if;
  return v_id;
end $$;

-- ─── 5. Administración ───────────────────────────────────────────────────
alter table public.control_servicios add column if not exists correo_panel boolean not null default true;
alter table public.control_servicios add column if not exists aviso_pago boolean not null default true;
alter table public.control_servicios add column if not exists correo_referidor boolean not null default true;
-- Apagado hasta la revisión legal: se enciende en Administración → Gastos.
alter table public.control_servicios add column if not exists notas_dictadas boolean not null default false;

create table if not exists public.recargas_gemini (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  saldo_usd numeric not null check (saldo_usd >= 0),
  registrado_por uuid default auth.uid() references public.profiles(id) on delete set null
);
alter table public.recargas_gemini enable row level security;
create policy "recargas_gemini: admin" on public.recargas_gemini for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- Google no publica el saldo prepago: se parte del que anota la
-- administración y se le resta lo consumido desde entonces.
create or replace function public.saldo_gemini_calculado() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  with r as (select fecha, saldo_usd from public.recargas_gemini order by fecha desc limit 1),
  t as (select max(valor) filter (where clave = 'gemini_entrada') gin, max(valor) filter (where clave = 'gemini_salida') gout from public.tarifas_servicio),
  u as (select x.created_at, x.entrada / 1e6 * coalesce(t.gin, 0) + x.salida / 1e6 * coalesce(t.gout, 0) usd from public.uso_servicios x, t where x.servicio = 'gemini'),
  s as (select (select sum(usd) from u where created_at >= r.fecha) gastado, (select sum(usd) from u where created_at > now() - interval '14 days') / 14 por_dia from r)
  select case when exists (select 1 from r) then
    (select jsonb_build_object('fecha', r.fecha, 'anotado', r.saldo_usd, 'saldo', round(greatest(0, r.saldo_usd - coalesce(s.gastado, 0)), 2),
      'dias', case when coalesce(s.por_dia, 0) > 0 then floor(greatest(0, r.saldo_usd - coalesce(s.gastado, 0)) / s.por_dia) end,
      'bajo', greatest(0, r.saldo_usd - coalesce(s.gastado, 0)) < greatest(1, r.saldo_usd * 0.2)
         or (coalesce(s.por_dia, 0) > 0 and greatest(0, r.saldo_usd - coalesce(s.gastado, 0)) / s.por_dia < 7)) from r, s) end;
$$;
create or replace function public.saldo_gemini() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.es_admin() then return null; end if;
  return public.saldo_gemini_calculado();
end $$;

create or replace function public.actualizar_control_servicio(p_campo text, p_valor jsonb) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.es_admin() then raise exception 'Solo la administración.' using errcode = '42501'; end if;
  if p_campo in ('wa_activo', 'wa_manana', 'wa_tarde', 'wa_noche', 'wa_semana', 'correos_activo', 'ia_clinica', 'ia_familia', 'clara_activa', 'push_activo',
                 'app_resumen', 'app_actividad', 'app_cierre', 'app_semana', 'app_comida', 'correo_panel', 'aviso_pago', 'correo_referidor', 'notas_dictadas') then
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
end $$;

-- Los números del correo de la mañana, sin las cuentas de prueba. Se calculan
-- como si los pidiera esa persona, con las mismas funciones del Panel.
create or replace function public.resumen_diario_clinica(p_profile uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v jsonb; v_hoy date := (now() at time zone 'America/Costa_Rica')::date;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_profile, 'role', 'authenticated')::text, true);
  if not public.is_profesional() then return null; end if;
  with reales as (select id, responsable.profile_id resp from public.patients left join public.responsables_familia responsable on responsable.patient_id = id where not coalesce(es_prueba, false)),
  lp as (select l.* from public.list_patients() l join reales r on r.id = l.id where l.plan_status <> 'pendiente'),
  pc as (select c.* from public.panel_cuentas() c join reales r on r.id = c.patient_id),
  ps as (select s.* from public.panel_senales() s join reales r on r.id = s.patient_id)
  select jsonb_build_object(
    'riesgo', (select count(*) from public.alertas_riesgo a join reales r on r.id = a.patient_id where a.atendida_at is null),
    'ayuda', (select count(*) from ps where pedidos_sin_ver > 0),
    'aprobar', (select count(distinct patient_id) from pc where estado = 'pendiente_aprobacion'),
    'sin_semana', (select count(*) from lp where sin_semana),
    'asignar', (select count(*) from lp where needs_assignment and not sin_semana),
    'revisar', (select count(*) from lp where needs_review),
    'sin_registrar', (select count(*) from ps where coalesce(dias_sin_registrar, 0) >= 3),
    'cobrar', (select count(*) from public.patients p join reales r on r.id = p.id where p.pagado_hasta between v_hoy and v_hoy + 3),
    'tareas_vencidas', (select count(*) from public.tareas_equipo where estado in ('pendiente', 'en_curso') and not archivada and vence < v_hoy),
    'recursos', (select count(*) from public.media_resources where activo and estado_clinico = 'en_revision'),
    'mias', (select count(*) from lp join reales r on r.id = lp.id where r.resp = p_profile and (lp.needs_review or lp.needs_assignment or lp.sin_semana))
  ) into v;
  return v;
end $$;

-- Un envío por clave: el correo diario no se repite si el cron corre dos veces.
create table if not exists public.correos_clinica (clave text primary key, created_at timestamptz not null default now());
alter table public.correos_clinica enable row level security;

-- Totales del mes de cada referidor, sin nombres de personas.
create or replace function public.resumen_mes_referidor(p_referidor uuid, p_desde date, p_hasta date) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'total', count(*), 'nuevos', count(*) filter (where r.created_at >= p_desde and r.created_at < p_hasta),
    'activas', count(*) filter (where public.estado_programa(pt) in ('semana_gratis', 'pagando')),
    'con_permiso', count(*) filter (where public.consentimiento_paciente(pt.id, 'compartir_referidor')))
  from public.referidos r join public.patients pt on pt.id = r.patient_id where r.referidor_id = p_referidor and not coalesce(pt.es_prueba, false);
$$;

-- ─── Permisos ────────────────────────────────────────────────────────────
revoke all on function public.cuidar_estado_clinico(), public.registrar_cambio_cuestionario(), public.trg_plantilla_del_plan(), public.saldo_gemini_calculado(),
  public.resumen_diario_clinica(uuid), public.resumen_mes_referidor(uuid, date, date) from public, anon, authenticated;
grant execute on function public.saldo_gemini_calculado(), public.resumen_diario_clinica(uuid), public.resumen_mes_referidor(uuid, date, date) to service_role;
revoke all on function public.decidir_recurso(uuid, text, text), public.crear_tarea_recursos(uuid, uuid[], date, text, text), public.recursos_de_tarea(uuid),
  public.opinar_recurso(uuid, uuid, text, text), public.uso_recursos(boolean), public.tareas_equipo_lista(), public.objetivos_de(uuid), public.linea_tiempo(uuid),
  public.resultado_plantillas(), public.plantilla_desde_semana(uuid, text, text, boolean), public.saldo_gemini() from public, anon;
grant execute on function public.decidir_recurso(uuid, text, text), public.crear_tarea_recursos(uuid, uuid[], date, text, text), public.recursos_de_tarea(uuid),
  public.opinar_recurso(uuid, uuid, text, text), public.uso_recursos(boolean), public.tareas_equipo_lista(), public.objetivos_de(uuid), public.linea_tiempo(uuid),
  public.resultado_plantillas(), public.plantilla_desde_semana(uuid, text, text, boolean), public.saldo_gemini() to authenticated;

-- La ficha necesita saber si las notas dictadas están encendidas.
create or replace function public.servicios_activos() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'clara', c.clara_activa, 'voz', c.voz_proveedor, 'ia_clinica', c.ia_clinica, 'notas_dictadas', c.notas_dictadas,
    'avisos_app', case when c.push_activo then 'local' else 'apagado' end,
    'app', jsonb_build_object('resumen', c.app_resumen, 'actividad', c.app_actividad, 'cierre', c.app_cierre, 'semana', c.app_semana, 'comida', c.app_comida)
  )
  from public.control_servicios c where c.id = 1;
$$;

-- ─── Avisos de pago y correos de la mañana ───
alter table public.push_log drop constraint if exists push_log_tipo_check;
alter table public.push_log add constraint push_log_tipo_check check (tipo in ('start', 'prep', 'semana', 'cambio', 'ayuda', 'mensaje', 'demo', 'cuenta', 'recordatorio', 'pago'));

select cron.unschedule('clinica-diario') where exists (select 1 from cron.job where jobname = 'clinica-diario');
-- 13:00 UTC = 7:00 a.m. en Costa Rica.
select cron.schedule('clinica-diario', '0 13 * * *', $$
  select net.http_post(
    url := 'https://vamjqcmklwrkjcgzwsnm.supabase.co/functions/v1/clinica-diario',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_cron_secret')),
    body := '{}'::jsonb
  );
$$);
