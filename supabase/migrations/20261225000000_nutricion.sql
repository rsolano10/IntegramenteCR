-- Nutrición (evaluación de la profesional de nutrición, 2026-12-23).
--
--   1. medidas_nutricion: peso y circunferencia de pantorrilla, una vez al
--      mes, desde casa o en la clínica.
--   2. MNA-SF como valoración clínica (0 a 14), al lado de IQCODE/Lawton/GDS.
--   3. Pérdida de peso real (≥5 % en un mes o ≥10 % en seis meses) y
--      4. pendientes de nutrición para el Panel: pendientes_nutricion() (se
--      suma en la app a pendientes_clinicos(), sin tocar esa función).
--   5. media_resources.apto_dietas: para qué indicaciones sirve cada receta.
--      Las etiquetas iniciales son una PROPUESTA (apto_dietas_revisado =
--      false) hasta que la nutricionista las revise. Con dieta renal,
--      restricción de líquidos o de potasio solo se asignan recetas
--      revisadas y aptas (reglasRecursos.ts y actividades_sugeridas).
--   6. ingesta_comidas: cuánto comió (0, 25, 50, 75 o 100 %).
--   7. hidratacion_dia: vasos del día.
--   9/10. recetas_ia: lo que propuso la IA con lo que hay en la refri (la
--      foto no se guarda) para que la nutricionista lo revise.
--   19. menus_semana: menú sugerido por IA, la familia lo ve solo aprobado.
--   Permiso nuevo «ia_cocina» (ideas de cocina con IA para la familia).
--
-- Aplicada con `supabase db query --linked -f` (nunca db push).

-- ─── Acceso: la clínica, o una cuenta vinculada a la persona ───
create or replace function public.vinculado_a(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_profesional() or exists (
    select 1 from public.patient_links pl where pl.patient_id = p_patient and pl.profile_id = auth.uid());
$$;
revoke execute on function public.vinculado_a(uuid) from public, anon;
grant execute on function public.vinculado_a(uuid) to authenticated;

-- El equipo con una tarea abierta de esa persona también ve lo de nutrición.
create or replace function public.equipo_con_tarea(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.es_equipo() and exists (
    select 1 from public.tareas_equipo t where t.patient_id = p_patient and t.asignada_a = auth.uid() and t.estado <> 'cancelada');
$$;
revoke execute on function public.equipo_con_tarea(uuid) from public, anon;
grant execute on function public.equipo_con_tarea(uuid) to authenticated;

-- ─── 1. Medidas ───
create table if not exists public.medidas_nutricion (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  fecha date not null default current_date,
  peso_kg numeric(5, 1) check (peso_kg is null or peso_kg between 25 and 250),
  pantorrilla_cm numeric(4, 1) check (pantorrilla_cm is null or pantorrilla_cm between 15 and 60),
  nota text,
  registrado_por uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (peso_kg is not null or pantorrilla_cm is not null)
);
create index if not exists medidas_nutricion_paciente on public.medidas_nutricion (patient_id, fecha desc);
alter table public.medidas_nutricion enable row level security;
drop policy if exists "medidas: vinculados y equipo" on public.medidas_nutricion;
create policy "medidas: vinculados y equipo" on public.medidas_nutricion for select to authenticated
  using (public.vinculado_a(patient_id) or public.equipo_con_tarea(patient_id));
grant select on public.medidas_nutricion to authenticated;

create or replace function public.registrar_medida(p_patient uuid, p_peso numeric, p_pantorrilla numeric, p_fecha date default null, p_nota text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not (public.vinculado_a(p_patient) or public.equipo_con_tarea(p_patient)) then
    raise exception 'Sin acceso a esta persona.' using errcode = '42501';
  end if;
  if p_fecha is not null and p_fecha > current_date then raise exception 'La fecha no puede ser futura.'; end if;
  insert into public.medidas_nutricion (patient_id, fecha, peso_kg, pantorrilla_cm, nota, registrado_por)
  values (p_patient, coalesce(p_fecha, current_date), p_peso, p_pantorrilla, nullif(btrim(coalesce(p_nota, '')), ''), auth.uid())
  returning id into v;
  return v;
end;
$$;
revoke execute on function public.registrar_medida(uuid, numeric, numeric, date, text) from public, anon;
grant execute on function public.registrar_medida(uuid, numeric, numeric, date, text) to authenticated;

create or replace function public.borrar_medida(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.medidas_nutricion m
  where m.id = p_id and (public.is_profesional() or (m.registrado_por = auth.uid() and m.created_at > now() - interval '1 day'));
end;
$$;
revoke execute on function public.borrar_medida(uuid) from public, anon;
grant execute on function public.borrar_medida(uuid) to authenticated;

-- ─── 2. MNA-SF como valoración clínica ───
alter table public.valoraciones_clinicas drop constraint if exists valoraciones_clinicas_instrumento_check;
alter table public.valoraciones_clinicas add constraint valoraciones_clinicas_instrumento_check
  check (instrumento in ('iqcode16', 'lawton', 'gds15', 'cdr', 'gds_fast', 'mna_sf'));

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
    (p_instrumento = 'gds_fast' and p_puntaje between 1 and 7) or
    (p_instrumento = 'mna_sf' and p_puntaje between 0 and 14)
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

-- ─── 5. Para qué indicaciones sirve cada receta ───
alter table public.media_resources add column if not exists apto_dietas text[];
alter table public.media_resources add column if not exists apto_dietas_revisado boolean not null default false;
alter table public.media_resources add column if not exists apto_dietas_revisado_por uuid references public.profiles(id) on delete set null;
alter table public.media_resources add column if not exists apto_dietas_revisado_en timestamptz;

-- Propuesta inicial (sin revisar). Indicaciones: diabetes, baja_sal, renal,
-- restriccion_liquidos, colesterol, sin_gluten, textura_modificada.
with propuesta(codigo, dietas) as (values
  ('PRE-001', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-002', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-003', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten']),
  ('PRE-004', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-005', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-006', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-007', array['diabetes', 'baja_sal', 'colesterol', 'restriccion_liquidos']),
  ('PRE-008', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-009', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-010', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-011', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-012', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-013', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-014', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-015', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-016', array['diabetes', 'baja_sal', 'colesterol', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-018', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-019', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-021', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-022', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-023', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-024', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-025', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-026', array['diabetes', 'baja_sal', 'colesterol', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-027', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten']),
  ('PRE-028', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-029', array['baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-030', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-031', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-034', array['diabetes', 'baja_sal', 'colesterol', 'restriccion_liquidos']),
  ('PRE-036', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-037', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-038', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-039', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-042', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-043', array['diabetes', 'baja_sal', 'renal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-044', array['diabetes', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-046', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos']),
  ('PRE-048', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada']),
  ('PRE-049', array['diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'restriccion_liquidos', 'textura_modificada'])
)
update public.media_resources mr set apto_dietas = p.dietas
from propuesta p where mr.codigo = p.codigo and mr.apto_dietas is null and not mr.apto_dietas_revisado;

-- La nutricionista confirma o corrige las etiquetas de una receta.
create or replace function public.revisar_apto_dietas(p_resource uuid, p_dietas text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if exists (select 1 from unnest(coalesce(p_dietas, '{}')) d where d not in ('diabetes', 'baja_sal', 'renal', 'restriccion_liquidos', 'colesterol', 'sin_gluten', 'textura_modificada')) then
    raise exception 'Indicación desconocida.';
  end if;
  update public.media_resources set apto_dietas = coalesce(p_dietas, '{}'), apto_dietas_revisado = true,
    apto_dietas_revisado_por = auth.uid(), apto_dietas_revisado_en = now(), updated_at = now()
  where id = p_resource;
end;
$$;
revoke execute on function public.revisar_apto_dietas(uuid, text[]) from public, anon;
grant execute on function public.revisar_apto_dietas(uuid, text[]) to authenticated;

-- Regla de seguridad compartida con reglasRecursos.ts (dietaBloquea): con
-- dieta renal, restricción de líquidos o de potasio, una receta (nutrición,
-- no los juegos en pantalla) solo se asigna si está revisada y es apta.
create or replace function public.receta_bloqueada_por_dieta(r public.media_resources, nut jsonb)
returns boolean language sql immutable as $$
  select r.modulo::text = 'nutricion'
    and coalesce(r.extras ->> 'modo', '') <> 'interactiva'
    and (
      (coalesce((nut ->> 'renal')::boolean, false) or coalesce((nut ->> 'potasio')::boolean, false))
        and not (r.apto_dietas_revisado and 'renal' = any(coalesce(r.apto_dietas, '{}')))
      or coalesce((nut ->> 'restriccion_liquidos')::boolean, false)
        and not (r.apto_dietas_revisado and 'restriccion_liquidos' = any(coalesce(r.apto_dietas, '{}')))
    );
$$;

-- ─── 6. Cuánto comió ───
create table if not exists public.ingesta_comidas (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  fecha date not null default current_date,
  comida text not null check (comida in ('desayuno', 'almuerzo', 'cena')),
  porcion smallint not null check (porcion in (0, 25, 50, 75, 100)),
  origen text not null default 'toque' check (origen in ('toque', 'foto')),
  registrado_por uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (patient_id, fecha, comida)
);
create index if not exists ingesta_comidas_paciente on public.ingesta_comidas (patient_id, fecha desc);
alter table public.ingesta_comidas enable row level security;
drop policy if exists "ingesta: vinculados y equipo" on public.ingesta_comidas;
create policy "ingesta: vinculados y equipo" on public.ingesta_comidas for select to authenticated
  using (public.vinculado_a(patient_id) or public.equipo_con_tarea(patient_id));
grant select on public.ingesta_comidas to authenticated;

create or replace function public.registrar_ingesta(p_patient uuid, p_fecha date, p_comida text, p_porcion smallint, p_origen text default 'toque')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.vinculado_a(p_patient) then raise exception 'Sin acceso a esta persona.' using errcode = '42501'; end if;
  if p_fecha > current_date or p_fecha < current_date - 7 then raise exception 'Solo se anota la última semana.'; end if;
  if p_porcion is null then
    delete from public.ingesta_comidas where patient_id = p_patient and fecha = p_fecha and comida = p_comida;
    return;
  end if;
  insert into public.ingesta_comidas (patient_id, fecha, comida, porcion, origen, registrado_por)
  values (p_patient, p_fecha, p_comida, p_porcion, coalesce(p_origen, 'toque'), auth.uid())
  on conflict (patient_id, fecha, comida) do update
    set porcion = excluded.porcion, origen = excluded.origen, registrado_por = excluded.registrado_por, updated_at = now();
end;
$$;
revoke execute on function public.registrar_ingesta(uuid, date, text, smallint, text) from public, anon;
grant execute on function public.registrar_ingesta(uuid, date, text, smallint, text) to authenticated;

-- ─── 7. Agua del día ───
create table if not exists public.hidratacion_dia (
  patient_id uuid not null references public.patients(id) on delete cascade,
  fecha date not null default current_date,
  vasos smallint not null default 0 check (vasos between 0 and 30),
  updated_at timestamptz not null default now(),
  primary key (patient_id, fecha)
);
alter table public.hidratacion_dia enable row level security;
drop policy if exists "hidratacion: vinculados y equipo" on public.hidratacion_dia;
create policy "hidratacion: vinculados y equipo" on public.hidratacion_dia for select to authenticated
  using (public.vinculado_a(patient_id) or public.equipo_con_tarea(patient_id));
grant select on public.hidratacion_dia to authenticated;

create or replace function public.sumar_vasos(p_patient uuid, p_fecha date, p_delta smallint)
returns smallint language plpgsql security definer set search_path = public as $$
declare v smallint;
begin
  if not public.vinculado_a(p_patient) then raise exception 'Sin acceso a esta persona.' using errcode = '42501'; end if;
  if p_fecha > current_date or p_fecha < current_date - 7 then raise exception 'Solo se anota la última semana.'; end if;
  insert into public.hidratacion_dia (patient_id, fecha, vasos) values (p_patient, p_fecha, greatest(0, least(30, p_delta)))
  on conflict (patient_id, fecha) do update set vasos = greatest(0, least(30, hidratacion_dia.vasos + p_delta)), updated_at = now()
  returning vasos into v;
  return v;
end;
$$;
revoke execute on function public.sumar_vasos(uuid, date, smallint) from public, anon;
grant execute on function public.sumar_vasos(uuid, date, smallint) to authenticated;

-- ─── 9/10. Recetas que propuso la IA ───
create table if not exists public.recetas_ia (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  pedido_por uuid references public.profiles(id) on delete set null,
  ingredientes text[] not null default '{}',
  recetas jsonb not null default '[]'::jsonb,
  estado text not null default 'mostrada' check (estado in ('mostrada', 'bloqueada', 'error')),
  motivo text,
  revisada_por uuid references public.profiles(id) on delete set null,
  revisada_en timestamptz,
  revision text check (revision in ('bien', 'corregir')),
  comentario text,
  created_at timestamptz not null default now()
);
create index if not exists recetas_ia_paciente on public.recetas_ia (patient_id, created_at desc);
alter table public.recetas_ia enable row level security;
drop policy if exists "recetas ia: vinculados y equipo" on public.recetas_ia;
create policy "recetas ia: vinculados y equipo" on public.recetas_ia for select to authenticated
  using (public.vinculado_a(patient_id) or public.equipo_con_tarea(patient_id));
grant select on public.recetas_ia to authenticated;

create or replace function public.revisar_receta_ia(p_id uuid, p_revision text, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if p_revision not in ('bien', 'corregir') then raise exception 'Revisión desconocida.'; end if;
  update public.recetas_ia set revision = p_revision, comentario = nullif(btrim(coalesce(p_comentario, '')), ''),
    revisada_por = auth.uid(), revisada_en = now()
  where id = p_id;
end;
$$;
revoke execute on function public.revisar_receta_ia(uuid, text, text) from public, anon;
grant execute on function public.revisar_receta_ia(uuid, text, text) to authenticated;

-- ─── 19. Menú de la semana (lo aprueba la nutricionista) ───
create table if not exists public.menus_semana (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  semana date not null,
  contenido jsonb not null,
  estado text not null default 'borrador' check (estado in ('borrador', 'aprobado', 'descartado')),
  creado_por uuid references public.profiles(id) on delete set null,
  aprobado_por uuid references public.profiles(id) on delete set null,
  aprobado_en timestamptz,
  nota text,
  created_at timestamptz not null default now()
);
create index if not exists menus_semana_paciente on public.menus_semana (patient_id, semana desc);
alter table public.menus_semana enable row level security;
drop policy if exists "menus: clinica, o la familia si está aprobado" on public.menus_semana;
create policy "menus: clinica, o la familia si está aprobado" on public.menus_semana for select to authenticated
  using (public.is_profesional() or (estado = 'aprobado' and public.vinculado_a(patient_id)));
grant select on public.menus_semana to authenticated;

create or replace function public.decidir_menu(p_id uuid, p_estado text, p_contenido jsonb default null, p_nota text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if p_estado not in ('aprobado', 'descartado') then raise exception 'Estado desconocido.'; end if;
  update public.menus_semana set estado = p_estado, contenido = coalesce(p_contenido, contenido),
    nota = nullif(btrim(coalesce(p_nota, '')), ''),
    aprobado_por = case when p_estado = 'aprobado' then auth.uid() end,
    aprobado_en = case when p_estado = 'aprobado' then now() end
  where id = p_id;
end;
$$;
revoke execute on function public.decidir_menu(uuid, text, jsonb, text) from public, anon;
grant execute on function public.decidir_menu(uuid, text, jsonb, text) to authenticated;

-- ─── Permiso «ia_cocina» ───
alter table public.consentimientos drop constraint if exists consentimientos_tipo_check;
alter table public.consentimientos add constraint consentimientos_tipo_check
  check (tipo in ('terminos', 'datos_salud', 'proveedores', 'rol_familiar', 'confidencialidad', 'ia_clara', 'ia_equipo', 'voz', 'whatsapp', 'compartir_referidor', 'ia_cocina'));

-- Cuando una solicitud de derechos retira los permisos opcionales (inserta
-- la revocación de «ia_equipo» con versión 'solicitud'), también se retira
-- «ia_cocina», sin reescribir esas funciones.
create or replace function public.revocar_ia_cocina_con_solicitud()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'ia_equipo' and not new.otorgado and new.version = 'solicitud' then
    insert into public.consentimientos (profile_id, patient_id, tipo, otorgado, version, texto, rol)
    values (new.profile_id, new.patient_id, 'ia_cocina', false, 'solicitud', new.texto, new.rol);
  end if;
  return new;
end;
$$;
drop trigger if exists revocar_ia_cocina on public.consentimientos;
create trigger revocar_ia_cocina after insert on public.consentimientos
  for each row execute function public.revocar_ia_cocina_con_solicitud();

-- ─── 3 y 4. Lo que la clínica tiene que mirar en nutrición ───
-- motivos: nutricion_peso, nutricion_ingesta, nutricion_medida, mna_sf,
-- receta_ia, menu_ia. Se suma en la app a pendientes_clinicos().
create or replace function public.pendientes_nutricion()
returns table (patient_id uuid, nombre text, motivos jsonb, desde timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  return query
  with activos as (
    select p.id, p.nombre, p.aprobada_en, cp.nutricional::text as nutricional
    from public.patients p left join public.clinical_profiles cp on cp.patient_id = p.id
    where p.aprobada_en is not null and p.rechazada_en is null
  ),
  ultima as (
    select distinct on (m.patient_id) m.patient_id, m.fecha, m.peso_kg
    from public.medidas_nutricion m where m.peso_kg is not null order by m.patient_id, m.fecha desc, m.created_at desc
  ),
  ref1 as (
    -- La medida de hace entre 3 y 6 semanas: compara un mes.
    select distinct on (u.patient_id) u.patient_id, m.peso_kg as ref
    from ultima u join public.medidas_nutricion m on m.patient_id = u.patient_id and m.peso_kg is not null
      and m.fecha between u.fecha - 45 and u.fecha - 21
    order by u.patient_id, m.fecha desc
  ),
  ref6 as (
    -- La más vieja de los últimos 6 meses (con al menos 3 meses de distancia).
    select distinct on (u.patient_id) u.patient_id, m.peso_kg as ref
    from ultima u join public.medidas_nutricion m on m.patient_id = u.patient_id and m.peso_kg is not null
      and m.fecha between u.fecha - 200 and u.fecha - 90
    order by u.patient_id, m.fecha asc
  ),
  ingesta as (
    -- Días de la última semana con al menos dos comidas anotadas y promedio ≤ 50 %.
    select d.patient_id, count(*) filter (where d.prom <= 50 and d.n >= 2) as bajos
    from (select i.patient_id, i.fecha, avg(i.porcion) as prom, count(*) as n
          from public.ingesta_comidas i where i.fecha > current_date - 7 group by i.patient_id, i.fecha) d
    group by d.patient_id
  ),
  mna as (
    select v.patient_id, max(v.aplicada_en) as ultima from public.valoraciones_clinicas v where v.instrumento = 'mna_sf' group by v.patient_id
  ),
  m as (
    select x.id as pid, x.nombre as pnombre, u.fecha::timestamptz as pdesde, jsonb_build_object('tipo', 'nutricion_peso', 'texto',
        'Bajó ' || round(100 * (r.ref - u.peso_kg) / r.ref, 1)::text || ' % de peso en un mes (' || r.ref::text || ' → ' || u.peso_kg::text || ' kg). Valorá la alimentación.') as motivo
      from activos x join ultima u on u.patient_id = x.id join ref1 r on r.patient_id = x.id
      where r.ref > 0 and (r.ref - u.peso_kg) / r.ref >= 0.05
    union all
    select x.id, x.nombre, u.fecha::timestamptz, jsonb_build_object('tipo', 'nutricion_peso', 'texto',
        'Bajó ' || round(100 * (r.ref - u.peso_kg) / r.ref, 1)::text || ' % de peso en seis meses (' || r.ref::text || ' → ' || u.peso_kg::text || ' kg). Valorá la alimentación.')
      from activos x join ultima u on u.patient_id = x.id join ref6 r on r.patient_id = x.id
      left join ref1 r1 on r1.patient_id = x.id
      where r.ref > 0 and (r.ref - u.peso_kg) / r.ref >= 0.10 and not (r1.ref > 0 and (r1.ref - u.peso_kg) / r1.ref >= 0.05)
    union all
    select x.id, x.nombre, now() - interval '1 day', jsonb_build_object('tipo', 'nutricion_ingesta', 'texto',
        'Comió la mitad o menos ' || i.bajos::text || ' días de la última semana.')
      from activos x join ingesta i on i.patient_id = x.id where i.bajos >= 3
    union all
    select x.id, x.nombre, coalesce(u.fecha::timestamptz, x.aprobada_en), jsonb_build_object('tipo', 'nutricion_medida', 'texto',
        case when u.fecha is null then 'Tiene riesgo nutricional y todavía no hay peso anotado.'
             else 'Tiene riesgo nutricional y el último peso es del ' || to_char(u.fecha, 'DD/MM/YYYY') || '.' end)
      from activos x left join ultima u on u.patient_id = x.id
      where x.nutricional in ('amarillo', 'rojo') and (u.fecha is null or u.fecha < current_date - 40)
    union all
    select x.id, x.nombre, x.aprobada_en, jsonb_build_object('tipo', 'mna_sf', 'texto',
        case when n.ultima is null then 'Tiene riesgo nutricional: falta el MNA-SF.'
             else 'Toca repetir el MNA-SF (el último fue el ' || to_char(n.ultima, 'DD/MM/YYYY') || ').' end)
      from activos x left join mna n on n.patient_id = x.id
      where x.nutricional in ('amarillo', 'rojo') and (n.ultima is null or n.ultima < current_date - interval '3 months')
    union all
    select x.id, x.nombre, min(r.created_at), jsonb_build_object('tipo', 'receta_ia', 'texto',
        case when count(*) = 1 then 'Una receta que propuso la IA espera tu revisión.' else count(*)::text || ' recetas que propuso la IA esperan tu revisión.' end)
      from activos x join public.recetas_ia r on r.patient_id = x.id
      where r.estado = 'mostrada' and r.revisada_en is null and r.created_at > now() - interval '30 days'
      group by x.id, x.nombre
    union all
    select x.id, x.nombre, min(ms.created_at), jsonb_build_object('tipo', 'menu_ia', 'texto', 'Hay un menú semanal en borrador para aprobar.')
      from activos x join public.menus_semana ms on ms.patient_id = x.id
      where ms.estado = 'borrador'
      group by x.id, x.nombre
  )
  select m.pid, m.pnombre, jsonb_agg(m.motivo order by m.motivo ->> 'tipo'), min(m.pdesde)
  from m group by m.pid, m.pnombre;
end;
$$;
revoke execute on function public.pendientes_nutricion() from public, anon;
grant execute on function public.pendientes_nutricion() to authenticated;

-- ─── Lo de nutrición de una persona, para la caja de la clínica y el resumen médico ───
create or replace function public.nutricion_persona(p_patient uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.vinculado_a(p_patient) or public.equipo_con_tarea(p_patient)) then
    raise exception 'Sin acceso a esta persona.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'medidas', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'fecha', m.fecha, 'peso_kg', m.peso_kg, 'pantorrilla_cm', m.pantorrilla_cm, 'nota', m.nota) order by m.fecha desc, m.created_at desc)
      from (select * from public.medidas_nutricion where patient_id = p_patient order by fecha desc, created_at desc limit 24) m), '[]'::jsonb),
    'ingesta', coalesce((select jsonb_agg(jsonb_build_object('fecha', i.fecha, 'comida', i.comida, 'porcion', i.porcion, 'origen', i.origen) order by i.fecha desc)
      from public.ingesta_comidas i where i.patient_id = p_patient and i.fecha > current_date - 30), '[]'::jsonb),
    'agua', coalesce((select jsonb_agg(jsonb_build_object('fecha', h.fecha, 'vasos', h.vasos) order by h.fecha desc)
      from public.hidratacion_dia h where h.patient_id = p_patient and h.fecha > current_date - 30), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.nutricion_persona(uuid) from public, anon;
grant execute on function public.nutricion_persona(uuid) to authenticated;

-- ─── actividades_sugeridas con la regla de dieta (copia de la definición vigente + receta_bloqueada_por_dieta) ───
CREATE OR REPLACE FUNCTION public.actividades_sugeridas(p_patient uuid DEFAULT NULL::uuid)
 RETURNS SETOF media_resources
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_patient_id uuid;
  v_niveles text[];
  v_fisico text;
  v_supervision text;
  v_nut jsonb;
  v_grupos_semana text[];
begin
  v_patient_id := public.paciente_activo(p_patient);
  if v_patient_id is null then
    return;
  end if;

  v_niveles := public.etapas_cognitivas(v_patient_id);

  select coalesce(pt.tier_override_fisico::text, cp.fisico::text, 'amarillo'), pt.supervision, coalesce(pt.nutricion, '{}'::jsonb)
  into v_fisico, v_supervision, v_nut
  from public.patients pt
  left join public.clinical_profiles cp on cp.patient_id = pt.id
  where pt.id = v_patient_id;

  -- Grupos de rotación que ya tiene el plan publicado más reciente.
  select coalesce(array_agg(distinct r.grupo_rotacion) filter (where r.grupo_rotacion is not null), '{}')
  into v_grupos_semana
  from public.plan_tasks t
  join public.media_resources r on r.id = t.media_resource_id
  where t.plan_id = (
    select id from public.plans where patient_id = v_patient_id and status = 'published' order by publish_at desc limit 1
  );

  return query
  select r.*
  from public.media_resources r
  where r.activo
    and r.estado_clinico <> 'bloqueado'
    and (r.niveles_cognitivos is null or r.niveles_cognitivos && v_niveles)
    and (
      case
        when r.niveles_motores is not null then v_fisico = any (r.niveles_motores)
        when r.modulo in ('movimiento', 'gerontogimnasia') then v_fisico = 'verde'
        else true
      end
    )
    -- Gerontogimnasia en demencia avanzada: requiere pauta individual del
    -- equipo, nunca se sugiere sola (salvo la introducción, que no es ejercicio).
    and not (r.modulo = 'gerontogimnasia' and v_niveles = array['avanzada'] and r.codigo is distinct from 'GER-010')
    and (r.requiere_supervision is null or r.requiere_supervision = v_supervision)
    -- Nutrición: exclusiones solo si el dato está cargado.
    and not exists (select 1 from unnest(coalesce(r.alergenos, '{}')) al where (v_nut -> 'alergias' ->> al)::boolean is true)
    and not ('disfagia_sin_textura' = any (coalesce(r.exclusiones, '{}'))
             and (v_nut ->> 'disfagia')::boolean is true and coalesce(v_nut ->> 'textura_prescrita', '') = '')
    and not ('desnutricion' = any (coalesce(r.exclusiones, '{}')) and (v_nut ->> 'desnutricion')::boolean is true)
    -- Dieta renal, de potasio o con restricción de líquidos: solo recetas revisadas y aptas.
    and not public.receta_bloqueada_por_dieta(r, v_nut)
    and (r.grupo_rotacion is null or not (r.grupo_rotacion = any (v_grupos_semana)))
  order by r.modulo, coalesce(r.orden, 1000), r.titulo;
end;
$function$
;
grant execute on function public.actividades_sugeridas(uuid) to authenticated;
