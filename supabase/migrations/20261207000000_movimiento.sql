-- Gerontogimnasia con cámara, POC «Simón dice» (business/GERONTOGIMNASIA_POC_SIMON_DICE.md).
--   1. Quién puede dirigir una sesión de movimiento en el consultorio.
--   2. Una cuenta «equipo» no puede darse a sí misma el permiso cambiando su
--      especialidad (la cambia la clínica desde Cuentas).
--   3. Tarea «sesion_movimiento» para el profesional de gerontogimnasia.
--   4. Calibración (movimiento_baselines) y sesiones del consultorio
--      (sesiones_movimiento): datos de salud del paciente, solo para el
--      equipo. Nunca familia, participante ni referidor.
--   5. Lo único que lee el modo casa: la meta de rodillas de la última
--      calibración, sin ver el resto.
-- Ningún fotograma ni punto del cuerpo se guarda: solo resultados por ronda.

-- ─── 1. Permiso ───
-- Áreas de movimiento (decisión D8): Gerontogimnasia, Fisioterapia y Terapia ocupacional.
create or replace function public.es_area_movimiento(p_especialidad text)
returns boolean
language sql immutable as $$
  select coalesce(lower(btrim(p_especialidad)) in ('gerontogimnasia', 'fisioterapia', 'terapia ocupacional'), false);
$$;

create or replace function public.puede_dirigir_movimiento(p_patient uuid default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or public.is_profesional()
    or (
      public.es_equipo()
      and exists (select 1 from public.profiles p where p.id = auth.uid() and public.es_area_movimiento(p.especialidad))
      and (
        p_patient is null
        or exists (
          select 1 from public.tareas_equipo t
          where t.patient_id = p_patient and t.asignada_a = auth.uid()
            and t.tipo = 'sesion_movimiento' and t.estado in ('pendiente', 'en_curso')
        )
      )
    );
$$;
revoke execute on function public.puede_dirigir_movimiento(uuid) from public, anon;
grant execute on function public.puede_dirigir_movimiento(uuid) to authenticated;

-- ─── 2. La especialidad de una cuenta «equipo» la cambia la clínica ───
-- Hoy cada cuenta puede editar su especialidad (grant de 20260913000000). Una
-- cuenta «equipo» que se cambia a sí misma no pasa; la clínica la cambia desde
-- Cuentas (admin-accounts, con la clave de servicio: auth.uid() es null).
create or replace function public.proteger_especialidad_equipo()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.especialidad is distinct from old.especialidad
     and auth.uid() is not null
     and auth.uid() = new.id
     and old.role = 'equipo'
     and not public.is_profesional()
     and not public.es_admin() then
    raise exception 'La especialidad la cambia la coordinación.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_proteger_especialidad on public.profiles;
create trigger profiles_proteger_especialidad before update of especialidad on public.profiles
  for each row execute function public.proteger_especialidad_equipo();

-- ─── 3. Tarea de sesiones de movimiento ───
alter table public.tareas_equipo drop constraint if exists tareas_equipo_tipo_check;
alter table public.tareas_equipo add constraint tareas_equipo_tipo_check
  check (tipo in ('revisar_paciente', 'revisar_semana', 'armar_semana', 'revisar_plantilla', 'revisar_borrador', 'valorar_paciente', 'sesion_movimiento', 'otra'));

-- ─── 4. Calibración y sesiones ───
create table if not exists public.movimiento_baselines (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  -- Nunca se borra una anterior: cada calibración suma una versión.
  version int not null,
  motor text not null default 'mediapipe' check (motor in ('mediapipe', 'vision2d')),
  postura text not null default 'sentado',
  -- En el POC: { "kneeLift": { "right": 0.31, "left": 0.27 }, "anchoHombros": ... }
  valores jsonb not null,
  ajustado_a_mano boolean not null default false,
  creado_por uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (patient_id, version)
);
create index if not exists movimiento_baselines_paciente on public.movimiento_baselines (patient_id, version desc);

create table if not exists public.sesiones_movimiento (
  -- Lo genera el cliente: guardado idempotente (cola sin red).
  id uuid primary key,
  patient_id uuid not null references public.patients(id) on delete cascade,
  lugar text not null default 'consultorio' check (lugar in ('consultorio')),
  -- 'vision2d' queda para importar el historial de la app iOS (Fase 2).
  motor text not null default 'mediapipe' check (motor in ('mediapipe', 'vision2d')),
  actividad text not null,
  actividad_version int not null,
  baseline_id uuid references public.movimiento_baselines(id),
  ajustes jsonb not null,
  nivel_final int,
  -- null si se jugó sin puntos.
  puntos int,
  rondas jsonb not null default '[]',
  seguimiento_valido numeric,
  telemetria jsonb not null default '{}',
  apta_para_casa text check (apta_para_casa in ('si', 'todavia_no', 'no')),
  nota text,
  creada_por uuid not null references public.profiles(id),
  tarea_id uuid references public.tareas_equipo(id) on delete set null,
  inicio timestamptz not null,
  fin timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sesiones_movimiento_paciente on public.sesiones_movimiento (patient_id, inicio desc);

alter table public.movimiento_baselines enable row level security;
alter table public.sesiones_movimiento enable row level security;
drop policy if exists movimiento_baselines_select on public.movimiento_baselines;
create policy movimiento_baselines_select on public.movimiento_baselines for select to authenticated using (public.puede_dirigir_movimiento(patient_id));
drop policy if exists sesiones_movimiento_select on public.sesiones_movimiento;
create policy sesiones_movimiento_select on public.sesiones_movimiento for select to authenticated using (public.puede_dirigir_movimiento(patient_id));
-- Escritura solo por las funciones de abajo (verifican el permiso).
revoke insert, update, delete on public.movimiento_baselines from anon, authenticated;
revoke insert, update, delete on public.sesiones_movimiento from anon, authenticated;

-- Guardar una calibración: versión nueva.
create or replace function public.guardar_baseline_movimiento(p_patient uuid, p_valores jsonb, p_ajustado boolean default false)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_version int;
begin
  if not public.puede_dirigir_movimiento(p_patient) then raise exception 'Sin permiso de movimiento para esta persona.' using errcode = '42501'; end if;
  if jsonb_typeof(p_valores) <> 'object' then raise exception 'Valores inválidos.'; end if;
  perform pg_advisory_xact_lock(hashtext('movimiento_baselines:' || p_patient::text));
  select coalesce(max(version), 0) + 1 into v_version from public.movimiento_baselines where patient_id = p_patient;
  insert into public.movimiento_baselines (patient_id, version, valores, ajustado_a_mano, creado_por)
  values (p_patient, v_version, p_valores, coalesce(p_ajustado, false), auth.uid())
  returning id into v_id;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (p_patient, 'movimiento', 'calibracion:v' || v_version, auth.uid());
  return v_id;
end;
$$;
revoke execute on function public.guardar_baseline_movimiento(uuid, jsonb, boolean) from public, anon;
grant execute on function public.guardar_baseline_movimiento(uuid, jsonb, boolean) to authenticated;

-- Guardar una sesión (idempotente por id: la cola sin red puede reintentar).
create or replace function public.guardar_sesion_movimiento(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_patient uuid := (p ->> 'patient_id')::uuid;
  v_dueno uuid;
begin
  if v_id is null or v_patient is null then raise exception 'Faltan datos de la sesión.'; end if;
  if not public.puede_dirigir_movimiento(v_patient) then raise exception 'Sin permiso de movimiento para esta persona.' using errcode = '42501'; end if;
  select creada_por into v_dueno from public.sesiones_movimiento where id = v_id;
  if v_dueno is not null and v_dueno <> auth.uid() and not public.is_profesional() then
    raise exception 'Esa sesión es de otra persona del equipo.' using errcode = '42501';
  end if;
  insert into public.sesiones_movimiento (
    id, patient_id, actividad, actividad_version, baseline_id, ajustes, nivel_final, puntos, rondas,
    seguimiento_valido, telemetria, apta_para_casa, nota, creada_por, tarea_id, inicio, fin
  ) values (
    v_id, v_patient, coalesce(p ->> 'actividad', 'simon-dice'), coalesce((p ->> 'actividad_version')::int, 1),
    nullif(p ->> 'baseline_id', '')::uuid, coalesce(p -> 'ajustes', '{}'::jsonb), (p ->> 'nivel_final')::int,
    (p ->> 'puntos')::int, coalesce(p -> 'rondas', '[]'::jsonb), (p ->> 'seguimiento_valido')::numeric,
    coalesce(p -> 'telemetria', '{}'::jsonb), nullif(p ->> 'apta_para_casa', ''), nullif(btrim(coalesce(p ->> 'nota', '')), ''),
    auth.uid(), nullif(p ->> 'tarea_id', '')::uuid, (p ->> 'inicio')::timestamptz, (p ->> 'fin')::timestamptz
  )
  on conflict (id) do update set
    nivel_final = excluded.nivel_final, puntos = excluded.puntos, rondas = excluded.rondas,
    seguimiento_valido = excluded.seguimiento_valido, telemetria = excluded.telemetria,
    apta_para_casa = excluded.apta_para_casa, nota = excluded.nota, fin = excluded.fin;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (v_patient, 'movimiento', 'sesion:' || v_id, auth.uid());
  return v_id;
end;
$$;
revoke execute on function public.guardar_sesion_movimiento(jsonb) from public, anon;
grant execute on function public.guardar_sesion_movimiento(jsonb) to authenticated;

-- ─── 5. Lo que lee el modo casa: solo la meta de rodillas ───
create or replace function public.baseline_rodillas(p_patient uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  select b.valores -> 'kneeLift'
  from public.movimiento_baselines b
  where b.patient_id = p_patient
    and (
      exists (select 1 from public.patient_links pl where pl.patient_id = p_patient and pl.profile_id = auth.uid() and pl.relation in ('familiar_admin', 'participante'))
      or public.puede_dirigir_movimiento(p_patient)
    )
  order by b.version desc
  limit 1;
$$;
revoke execute on function public.baseline_rodillas(uuid) from public, anon;
grant execute on function public.baseline_rodillas(uuid) to authenticated;

-- Para asignar Simón dice para casa (planificador): la última sesión de
-- consultorio y si se indicó «apta para casa», con fecha y quién.
create or replace function public.ultima_sesion_movimiento(p_patient uuid, p_actividad text default 'simon-dice')
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'apta_para_casa', s.apta_para_casa, 'fecha', coalesce(s.fin, s.inicio), 'por', p.nombre)
  from public.sesiones_movimiento s
  left join public.profiles p on p.id = s.creada_por
  where s.patient_id = p_patient and s.actividad = p_actividad
    and (public.is_profesional() or public.es_admin() or public.puede_dirigir_movimiento(p_patient))
  order by coalesce(s.fin, s.inicio) desc
  limit 1;
$$;
revoke execute on function public.ultima_sesion_movimiento(uuid, text) from public, anon;
grant execute on function public.ultima_sesion_movimiento(uuid, text) to authenticated;
