-- Área de Nutrición (2026-12-24): se activa por persona desde la ficha.
--
--   1. nutricion_area: si está activa, indicaciones, metas y próxima consulta.
--   2. nutricion_notas: notas internas del equipo (la familia no las ve).
--   3. composicion_corporal: los informes de la máquina (foto o PDF) con sus
--      valores. La IA los lee; nada entra al historial sin que la
--      nutricionista lo confirme. La familia ve solo lo confirmado.
--   4. resumenes_nutricion: el resumen con IA, visible solo aprobado.
--   5. menus_semana: varias opciones por comida, borrador a mano, y aprobar
--      uno reemplaza al anterior de la misma semana.
--   6. menu_elecciones: qué opción comieron.
--   7. platos_ia: lo que la IA reconoció en un plato, con una estimación que
--      ve solo el equipo.
--
-- Aplicada con `supabase db query --linked -f` (nunca db push).

-- ─── 1. El área de cada persona ───
create table if not exists public.nutricion_area (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  activa boolean not null default false,
  activada_en timestamptz,
  activada_por uuid references public.profiles(id) on delete set null,
  indicaciones text check (indicaciones is null or length(indicaciones) <= 2000),
  meta_peso text check (meta_peso in ('bajar', 'mantener', 'subir')),
  metas text[] not null default '{}',
  proxima_consulta date,
  updated_at timestamptz not null default now()
);
create or replace function public.nutricion_activa(p_patient uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select a.activa from public.nutricion_area a where a.patient_id = p_patient), false);
$$;
revoke execute on function public.nutricion_activa(uuid) from public, anon;
grant execute on function public.nutricion_activa(uuid) to authenticated, service_role;

alter table public.nutricion_area enable row level security;
drop policy if exists "area nutricion: ver" on public.nutricion_area;
create policy "area nutricion: ver" on public.nutricion_area for select to authenticated
  using (public.is_profesional() or public.equipo_con_tarea(patient_id) or (activa and public.vinculado_a(patient_id)));
revoke all on public.nutricion_area from anon, authenticated;
grant select on public.nutricion_area to authenticated;

create or replace function public.activar_nutricion(p_patient uuid, p_activa boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  insert into public.nutricion_area (patient_id, activa, activada_en, activada_por)
  values (p_patient, p_activa, case when p_activa then now() end, auth.uid())
  on conflict (patient_id) do update set activa = excluded.activa,
    activada_en = case when excluded.activa and not nutricion_area.activa then now() else nutricion_area.activada_en end,
    activada_por = auth.uid(), updated_at = now();
  insert into public.audit_log (patient_id, entidad, accion, autor_id)
  values (p_patient, 'nutricion_area', case when p_activa then 'activar' else 'desactivar' end, auth.uid());
end;
$$;
revoke execute on function public.activar_nutricion(uuid, boolean) from public, anon;
grant execute on function public.activar_nutricion(uuid, boolean) to authenticated;

create or replace function public.guardar_nutricion_area(p_patient uuid, p_indicaciones text, p_meta_peso text, p_metas text[], p_proxima date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  update public.nutricion_area set indicaciones = nullif(btrim(coalesce(p_indicaciones, '')), ''), meta_peso = p_meta_peso,
    metas = coalesce((select array_agg(left(btrim(m), 200)) from unnest(p_metas) m where btrim(m) <> ''), '{}'),
    proxima_consulta = p_proxima, updated_at = now()
  where patient_id = p_patient;
  if not found then raise exception 'Primero activá Nutrición para esta persona.'; end if;
end;
$$;
revoke execute on function public.guardar_nutricion_area(uuid, text, text, text[], date) from public, anon;
grant execute on function public.guardar_nutricion_area(uuid, text, text, text[], date) to authenticated;

-- ─── 2. Notas internas ───
create table if not exists public.nutricion_notas (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  texto text not null check (length(btrim(texto)) between 1 and 4000),
  autor_id uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists nutricion_notas_paciente on public.nutricion_notas (patient_id, created_at desc);
alter table public.nutricion_notas enable row level security;
drop policy if exists "notas nutricion: ver" on public.nutricion_notas;
create policy "notas nutricion: ver" on public.nutricion_notas for select to authenticated using (public.is_profesional() or public.equipo_con_tarea(patient_id));
drop policy if exists "notas nutricion: escribir" on public.nutricion_notas;
create policy "notas nutricion: escribir" on public.nutricion_notas for insert to authenticated with check (public.is_profesional() and autor_id = auth.uid());
drop policy if exists "notas nutricion: borrar" on public.nutricion_notas;
create policy "notas nutricion: borrar" on public.nutricion_notas for delete to authenticated using (public.is_profesional() and autor_id = auth.uid());
revoke all on public.nutricion_notas from anon, authenticated;
grant select, insert, delete on public.nutricion_notas to authenticated;

-- ─── 3. Composición corporal ───
create table if not exists public.composicion_corporal (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  fecha date not null default current_date,
  archivo_path text,
  archivo_mime text,
  -- Clave → número, y clave → [mínimo, máximo] (supabase/functions/_shared/composicion.ts).
  valores jsonb not null default '{}'::jsonb check (jsonb_typeof(valores) = 'object'),
  rangos jsonb not null default '{}'::jsonb check (jsonb_typeof(rangos) = 'object'),
  leida_ia boolean not null default false,
  estado text not null default 'borrador' check (estado in ('borrador', 'confirmada')),
  nota_familia text check (nota_familia is null or length(nota_familia) <= 1000),
  creada_por uuid references public.profiles(id) on delete set null,
  confirmada_por uuid references public.profiles(id) on delete set null,
  confirmada_en timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists composicion_paciente on public.composicion_corporal (patient_id, fecha desc);
alter table public.composicion_corporal enable row level security;
drop policy if exists "composicion: ver" on public.composicion_corporal;
create policy "composicion: ver" on public.composicion_corporal for select to authenticated
  using (public.is_profesional() or public.equipo_con_tarea(patient_id)
    or (estado = 'confirmada' and public.nutricion_activa(patient_id) and public.vinculado_a(patient_id)));
revoke all on public.composicion_corporal from anon, authenticated;
grant select on public.composicion_corporal to authenticated;

-- El peso confirmado también cuenta como medida (alertas de pérdida de peso).
alter table public.medidas_nutricion add column if not exists composicion_id uuid references public.composicion_corporal(id) on delete cascade;
create unique index if not exists medidas_nutricion_composicion on public.medidas_nutricion (composicion_id) where composicion_id is not null;

create or replace function public.crear_composicion(p_patient uuid, p_path text, p_mime text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if not public.nutricion_activa(p_patient) then raise exception 'Primero activá Nutrición para esta persona.'; end if;
  if p_path is not null and split_part(p_path, '/', 1) <> p_patient::text then raise exception 'Archivo de otra persona.'; end if;
  insert into public.composicion_corporal (patient_id, archivo_path, archivo_mime, creada_por)
  values (p_patient, p_path, p_mime, auth.uid()) returning id into v;
  return v;
end;
$$;
revoke execute on function public.crear_composicion(uuid, text, text) from public, anon;
grant execute on function public.crear_composicion(uuid, text, text) to authenticated;

create or replace function public.confirmar_composicion(p_id uuid, p_fecha date, p_valores jsonb, p_rangos jsonb, p_nota text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.composicion_corporal; v_peso numeric;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if p_fecha is null or p_fecha > current_date then raise exception 'Revisá la fecha: no puede ser futura.'; end if;
  if jsonb_typeof(p_valores) is distinct from 'object' or exists (
      select 1 from jsonb_each(p_valores) e where jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}')::numeric not between 0 and 10000) then
    raise exception 'Hay un valor que no es un número válido.';
  end if;
  v_peso := (p_valores ->> 'peso')::numeric;
  if v_peso is null or v_peso not between 25 and 250 then raise exception 'Falta el peso, o está fuera de rango (25 a 250 kg).'; end if;
  update public.composicion_corporal set fecha = p_fecha, valores = p_valores, rangos = coalesce(p_rangos, '{}'::jsonb),
    nota_familia = nullif(btrim(coalesce(p_nota, '')), ''), estado = 'confirmada', confirmada_por = auth.uid(),
    confirmada_en = coalesce(confirmada_en, now())
  where id = p_id returning * into c;
  if not found then raise exception 'No se encontró la medición.'; end if;
  delete from public.medidas_nutricion where composicion_id = p_id;
  insert into public.medidas_nutricion (patient_id, fecha, peso_kg, nota, registrado_por, composicion_id)
  values (c.patient_id, p_fecha, round(v_peso, 1), 'Medición en la clínica', auth.uid(), p_id);
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (c.patient_id, 'composicion_corporal', 'confirmar:' || p_id, auth.uid());
end;
$$;
revoke execute on function public.confirmar_composicion(uuid, date, jsonb, jsonb, text) from public, anon;
grant execute on function public.confirmar_composicion(uuid, date, jsonb, jsonb, text) to authenticated;

create or replace function public.borrar_composicion(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  delete from public.composicion_corporal where id = p_id returning patient_id into v;
  if v is not null then insert into public.audit_log (patient_id, entidad, accion, autor_id) values (v, 'composicion_corporal', 'borrar:' || p_id, auth.uid()); end if;
end;
$$;
revoke execute on function public.borrar_composicion(uuid) from public, anon;
grant execute on function public.borrar_composicion(uuid) to authenticated;

-- Los originales: bucket privado, <patient_id>/<archivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mediciones', 'mediciones', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create or replace function public.puede_ver_medicion(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_profesional() or exists (
    select 1 from public.composicion_corporal c
    where c.archivo_path = p_path
      and (public.equipo_con_tarea(c.patient_id)
        or (c.estado = 'confirmada' and public.nutricion_activa(c.patient_id) and public.vinculado_a(c.patient_id))));
$$;
revoke execute on function public.puede_ver_medicion(text) from public, anon;
grant execute on function public.puede_ver_medicion(text) to authenticated;

drop policy if exists "mediciones: leer" on storage.objects;
create policy "mediciones: leer" on storage.objects for select to authenticated using (bucket_id = 'mediciones' and public.puede_ver_medicion(name));
drop policy if exists "mediciones: subir" on storage.objects;
create policy "mediciones: subir" on storage.objects for insert to authenticated with check (bucket_id = 'mediciones' and public.is_profesional());
drop policy if exists "mediciones: borrar" on storage.objects;
create policy "mediciones: borrar" on storage.objects for delete to authenticated using (bucket_id = 'mediciones' and public.is_profesional());

-- Archivos sin medición (se borró la fila): los limpia derechos-datos.
create or replace function public.mediciones_huerfanas()
returns setof text language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o
  where o.bucket_id = 'mediciones' and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.composicion_corporal c where c.archivo_path = o.name)
  limit 500;
$$;
revoke execute on function public.mediciones_huerfanas() from public, anon, authenticated;
grant execute on function public.mediciones_huerfanas() to service_role;

-- ─── 4. Resumen con IA ───
create table if not exists public.resumenes_nutricion (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  -- { estado, cambios, siguiente }
  contenido jsonb not null check (jsonb_typeof(contenido) = 'object'),
  con_ia boolean not null default true,
  estado text not null default 'borrador' check (estado in ('borrador', 'aprobado', 'descartado')),
  creado_por uuid references public.profiles(id) on delete set null,
  aprobado_por uuid references public.profiles(id) on delete set null,
  aprobado_en timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists resumenes_nutricion_paciente on public.resumenes_nutricion (patient_id, created_at desc);
alter table public.resumenes_nutricion enable row level security;
drop policy if exists "resumenes nutricion: ver" on public.resumenes_nutricion;
create policy "resumenes nutricion: ver" on public.resumenes_nutricion for select to authenticated
  using (public.is_profesional() or public.equipo_con_tarea(patient_id)
    or (estado = 'aprobado' and public.nutricion_activa(patient_id) and public.vinculado_a(patient_id)));
revoke all on public.resumenes_nutricion from anon, authenticated;
grant select on public.resumenes_nutricion to authenticated;

create or replace function public.decidir_resumen_nutricion(p_id uuid, p_estado text, p_contenido jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if p_estado not in ('aprobado', 'descartado') then raise exception 'Estado desconocido.'; end if;
  if p_estado = 'aprobado' and btrim(coalesce(p_contenido ->> 'estado', '')) = '' then raise exception 'Escribí cómo está hoy.'; end if;
  update public.resumenes_nutricion set estado = p_estado, contenido = coalesce(p_contenido, contenido),
    aprobado_por = case when p_estado = 'aprobado' then auth.uid() end, aprobado_en = case when p_estado = 'aprobado' then now() end
  where id = p_id;
end;
$$;
revoke execute on function public.decidir_resumen_nutricion(uuid, text, jsonb) from public, anon;
grant execute on function public.decidir_resumen_nutricion(uuid, text, jsonb) to authenticated;

create or replace function public.crear_resumen_nutricion(p_patient uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  insert into public.resumenes_nutricion (patient_id, contenido, con_ia, creado_por)
  values (p_patient, '{"estado":"","cambios":"","siguiente":""}'::jsonb, false, auth.uid()) returning id into v;
  return v;
end;
$$;
revoke execute on function public.crear_resumen_nutricion(uuid) from public, anon;
grant execute on function public.crear_resumen_nutricion(uuid) to authenticated;

-- ─── 5. Menú con opciones ───
create or replace function public.guardar_menu(p_id uuid, p_patient uuid, p_semana date, p_contenido jsonb, p_nota text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if not public.nutricion_activa(p_patient) then raise exception 'Primero activá Nutrición para esta persona.'; end if;
  if extract(isodow from p_semana) <> 1 then raise exception 'La semana empieza un lunes.'; end if;
  if jsonb_typeof(p_contenido -> 'dias') is distinct from 'array' then raise exception 'Menú inválido.'; end if;
  if p_id is null then
    insert into public.menus_semana (patient_id, semana, contenido, nota, creado_por)
    values (p_patient, p_semana, p_contenido, nullif(btrim(coalesce(p_nota, '')), ''), auth.uid()) returning id into v;
  else
    update public.menus_semana set semana = p_semana, contenido = p_contenido, nota = nullif(btrim(coalesce(p_nota, '')), '')
    where id = p_id and patient_id = p_patient and estado = 'borrador' returning id into v;
    if v is null then raise exception 'Ese borrador ya no está.'; end if;
  end if;
  return v;
end;
$$;
revoke execute on function public.guardar_menu(uuid, uuid, date, jsonb, text) from public, anon;
grant execute on function public.guardar_menu(uuid, uuid, date, jsonb, text) to authenticated;

create or replace function public.decidir_menu(p_id uuid, p_estado text, p_contenido jsonb default null, p_nota text default null)
returns void language plpgsql security definer set search_path = public as $$
declare m public.menus_semana;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if p_estado not in ('aprobado', 'descartado') then raise exception 'Estado desconocido.'; end if;
  update public.menus_semana set estado = p_estado, contenido = coalesce(p_contenido, contenido),
    nota = nullif(btrim(coalesce(p_nota, '')), ''),
    aprobado_por = case when p_estado = 'aprobado' then auth.uid() end,
    aprobado_en = case when p_estado = 'aprobado' then now() end
  where id = p_id returning * into m;
  -- El nuevo reemplaza al que ya estaba aprobado para esa semana.
  if p_estado = 'aprobado' and m.id is not null then
    update public.menus_semana set estado = 'descartado'
    where patient_id = m.patient_id and semana = m.semana and estado = 'aprobado' and id <> m.id;
  end if;
end;
$$;

-- ─── 6. Qué opción comieron ───
create table if not exists public.menu_elecciones (
  patient_id uuid not null references public.patients(id) on delete cascade,
  fecha date not null,
  momento text not null check (momento in ('desayuno', 'merienda_manana', 'almuerzo', 'merienda_tarde', 'cena')),
  opcion text not null check (length(btrim(opcion)) between 1 and 300),
  del_menu boolean not null default true,
  registrado_por uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (patient_id, fecha, momento)
);
alter table public.menu_elecciones enable row level security;
drop policy if exists "elecciones: ver" on public.menu_elecciones;
create policy "elecciones: ver" on public.menu_elecciones for select to authenticated using (public.vinculado_a(patient_id) or public.equipo_con_tarea(patient_id));
revoke all on public.menu_elecciones from anon, authenticated;
grant select on public.menu_elecciones to authenticated;

create or replace function public.elegir_comida(p_patient uuid, p_fecha date, p_momento text, p_opcion text, p_del_menu boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.vinculado_a(p_patient) then raise exception 'Sin acceso a esta persona.' using errcode = '42501'; end if;
  if p_fecha > current_date or p_fecha < current_date - 7 then raise exception 'Solo se anota la última semana.'; end if;
  if p_opcion is null then
    delete from public.menu_elecciones where patient_id = p_patient and fecha = p_fecha and momento = p_momento;
    return;
  end if;
  insert into public.menu_elecciones (patient_id, fecha, momento, opcion, del_menu, registrado_por)
  values (p_patient, p_fecha, p_momento, p_opcion, coalesce(p_del_menu, true), auth.uid())
  on conflict (patient_id, fecha, momento) do update set opcion = excluded.opcion, del_menu = excluded.del_menu, registrado_por = auth.uid(), updated_at = now();
end;
$$;
revoke execute on function public.elegir_comida(uuid, date, text, text, boolean) from public, anon;
grant execute on function public.elegir_comida(uuid, date, text, text, boolean) to authenticated;

-- ─── 7. Platos que miró la IA ───
create table if not exists public.platos_ia (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  alimentos text[] not null default '{}',
  -- { verduras, proteina, harinas } en porcentaje del plato
  partes jsonb not null default '{}'::jsonb,
  sugerencia text,
  -- { kcal, proteina_g }: aproximado, solo para el equipo.
  estimacion jsonb,
  pedido_por uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists platos_ia_paciente on public.platos_ia (patient_id, created_at desc);
alter table public.platos_ia enable row level security;
drop policy if exists "platos ia: equipo" on public.platos_ia;
create policy "platos ia: equipo" on public.platos_ia for select to authenticated using (public.is_profesional() or public.equipo_con_tarea(patient_id));
revoke all on public.platos_ia from anon, authenticated;
grant select on public.platos_ia to authenticated;

-- ─── Lo que la clínica tiene que mirar (se suma a pendientes_nutricion) ───
create or replace function public.pendientes_nutricion_area()
returns table (patient_id uuid, nombre text, motivos jsonb, desde timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  return query
  with activos as (
    select p.id, p.nombre, a.activada_en from public.nutricion_area a join public.patients p on p.id = a.patient_id where a.activa and p.rechazada_en is null
  ),
  orden as (
    select c.patient_id as pid, c.fecha, coalesce((c.valores ->> 'esqueletica_kg')::numeric, (c.valores ->> 'muscular_kg')::numeric) as musculo,
      (c.valores ? 'esqueletica_kg') as esq,
      row_number() over (partition by c.patient_id order by c.fecha desc, c.created_at desc) as n
    from public.composicion_corporal c where c.estado = 'confirmada'
  ),
  m as (
    select x.id as pid, x.nombre as pnombre, min(c.created_at) as pdesde, jsonb_build_object('tipo', 'composicion', 'texto', 'Hay una medición corporal sin confirmar.') as motivo
      from activos x join public.composicion_corporal c on c.patient_id = x.id where c.estado = 'borrador' group by x.id, x.nombre
    union all
    select x.id, x.nombre, min(r.created_at), jsonb_build_object('tipo', 'resumen_nutricion', 'texto', 'Hay un resumen de nutrición en borrador para aprobar.')
      from activos x join public.resumenes_nutricion r on r.patient_id = x.id where r.estado = 'borrador' group by x.id, x.nombre
    union all
    select x.id, x.nombre, u.fecha::timestamptz, jsonb_build_object('tipo', 'nutricion_musculo', 'texto',
        'Bajó ' || replace(round(100 * (a.musculo - u.musculo) / a.musculo, 1)::text, '.', ',') || ' % de músculo desde la medición anterior.')
      from activos x join orden u on u.pid = x.id and u.n = 1 join orden a on a.pid = x.id and a.n = 2 and a.esq = u.esq
      where a.musculo > 0 and (a.musculo - u.musculo) / a.musculo >= 0.05 and u.fecha > current_date - 60
    union all
    select x.id, x.nombre, x.activada_en, jsonb_build_object('tipo', 'menu_falta', 'texto', 'Tiene Nutrición activa y todavía no hay un menú aprobado.')
      from activos x where not exists (select 1 from public.menus_semana s where s.patient_id = x.id and s.estado in ('aprobado', 'borrador'))
  )
  select m.pid, m.pnombre, jsonb_agg(m.motivo order by m.motivo ->> 'tipo'), min(m.pdesde) from m group by m.pid, m.pnombre;
end;
$$;
revoke execute on function public.pendientes_nutricion_area() from public, anon;
grant execute on function public.pendientes_nutricion_area() to authenticated;

-- ─── Mis datos (Ley 8968): lo de nutrición de las personas vinculadas ───
create or replace function public.exportar_mi_nutricion()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'nombre', p.nombre,
    'indicaciones', (select a.indicaciones from public.nutricion_area a where a.patient_id = p.id),
    'medidas', coalesce((select jsonb_agg(jsonb_build_object('fecha', m.fecha, 'peso_kg', m.peso_kg, 'pantorrilla_cm', m.pantorrilla_cm) order by m.fecha) from public.medidas_nutricion m where m.patient_id = p.id), '[]'::jsonb),
    'mediciones', coalesce((select jsonb_agg(jsonb_build_object('fecha', c.fecha, 'valores', c.valores, 'nota', c.nota_familia) order by c.fecha) from public.composicion_corporal c where c.patient_id = p.id and c.estado = 'confirmada'), '[]'::jsonb),
    'resumenes', coalesce((select jsonb_agg(jsonb_build_object('fecha', r.aprobado_en, 'contenido', r.contenido) order by r.aprobado_en) from public.resumenes_nutricion r where r.patient_id = p.id and r.estado = 'aprobado'), '[]'::jsonb),
    'comidas', coalesce((select jsonb_agg(jsonb_build_object('fecha', i.fecha, 'comida', i.comida, 'porcion', i.porcion) order by i.fecha) from public.ingesta_comidas i where i.patient_id = p.id), '[]'::jsonb),
    'agua', coalesce((select jsonb_agg(jsonb_build_object('fecha', h.fecha, 'vasos', h.vasos) order by h.fecha) from public.hidratacion_dia h where h.patient_id = p.id), '[]'::jsonb),
    'elecciones', coalesce((select jsonb_agg(jsonb_build_object('fecha', e.fecha, 'momento', e.momento, 'opcion', e.opcion) order by e.fecha) from public.menu_elecciones e where e.patient_id = p.id), '[]'::jsonb),
    'platos', coalesce((select jsonb_agg(jsonb_build_object('fecha', q.created_at, 'alimentos', q.alimentos, 'partes', q.partes, 'estimacion', q.estimacion) order by q.created_at) from public.platos_ia q where q.patient_id = p.id), '[]'::jsonb),
    'notas_del_equipo', coalesce((select jsonb_agg(jsonb_build_object('fecha', n.created_at, 'texto', n.texto) order by n.created_at) from public.nutricion_notas n where n.patient_id = p.id), '[]'::jsonb)
  )), '[]'::jsonb)
  from public.patients p
  where exists (select 1 from public.patient_links l where l.patient_id = p.id and l.profile_id = auth.uid());
$$;
revoke execute on function public.exportar_mi_nutricion() from public, anon;
grant execute on function public.exportar_mi_nutricion() to authenticated;
