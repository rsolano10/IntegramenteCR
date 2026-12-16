-- Álbum de la familia: lo que la persona contó en una actividad (escena
-- «recuerdo»), escrito o como nota de voz. Solo lo ven y lo borran las
-- cuentas vinculadas a esa persona (familia y participante); el equipo no
-- lo ve. El audio va en un bucket privado: <patient_id>/<archivo>.

create table if not exists public.recuerdos (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  plan_task_id uuid references public.plan_tasks(id) on delete set null,
  codigo text,
  titulo text not null,
  texto text,
  salieron text[] not null default '{}',
  audio_path text,
  audio_segundos integer,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint recuerdos_algo check (coalesce(length(trim(texto)), 0) > 0 or audio_path is not null),
  constraint recuerdos_texto_largo check (texto is null or length(texto) <= 2000)
);

-- Una actividad del plan deja un solo recuerdo (si la repiten, se reemplaza).
create unique index if not exists recuerdos_plan_task on public.recuerdos (plan_task_id) where plan_task_id is not null;
create index if not exists recuerdos_paciente on public.recuerdos (patient_id, created_at desc);

create or replace function public.vinculado_a(p_patient uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.patient_links pl
    where pl.profile_id = auth.uid() and pl.patient_id = p_patient and pl.relation in ('familiar_admin', 'participante')
  );
$$;
revoke execute on function public.vinculado_a(uuid) from public, anon;
grant execute on function public.vinculado_a(uuid) to authenticated;

alter table public.recuerdos enable row level security;

drop policy if exists recuerdos_select on public.recuerdos;
create policy recuerdos_select on public.recuerdos for select to authenticated using (public.vinculado_a(patient_id));
drop policy if exists recuerdos_insert on public.recuerdos;
create policy recuerdos_insert on public.recuerdos for insert to authenticated
  with check (public.vinculado_a(patient_id) and created_by = auth.uid());
drop policy if exists recuerdos_update on public.recuerdos;
create policy recuerdos_update on public.recuerdos for update to authenticated
  using (public.vinculado_a(patient_id)) with check (public.vinculado_a(patient_id));
drop policy if exists recuerdos_delete on public.recuerdos;
create policy recuerdos_delete on public.recuerdos for delete to authenticated using (public.vinculado_a(patient_id));

revoke all on public.recuerdos from anon;
grant select, insert, update, delete on public.recuerdos to authenticated;

-- La carpeta del archivo es el id de la persona. Sin convertir a uuid en
-- la política (fallaría con rutas de otros buckets).
create or replace function public.vinculado_a_ruta(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.patient_links pl
    where pl.profile_id = auth.uid() and pl.patient_id::text = split_part(p_name, '/', 1)
      and pl.relation in ('familiar_admin', 'participante')
  );
$$;
revoke execute on function public.vinculado_a_ruta(text) from public, anon;
grant execute on function public.vinculado_a_ruta(text) to authenticated;

-- Las notas de voz: privadas, hasta 10 MB (unos minutos).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recuerdos', 'recuerdos', false, 10485760, array['audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/mpeg', 'audio/wav'])
on conflict (id) do nothing;

drop policy if exists "recuerdos: leer" on storage.objects;
create policy "recuerdos: leer" on storage.objects for select to authenticated
  using (bucket_id = 'recuerdos' and public.vinculado_a_ruta(name));
drop policy if exists "recuerdos: subir" on storage.objects;
create policy "recuerdos: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'recuerdos' and public.vinculado_a_ruta(name));
drop policy if exists "recuerdos: borrar" on storage.objects;
create policy "recuerdos: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'recuerdos' and public.vinculado_a_ruta(name));
