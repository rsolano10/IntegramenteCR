-- Evaluación multidisciplinaria (2026-12-24):
--   1. ejes_preguntas: orina, alcohol y manejo de vehículo; signos de poca
--      hidratación también en el eje físico.
--   2. plan_tasks.esfuerzo_percibido: «¿Podía conversar mientras se movía?».
--   3. Prueba de la silla de 30 segundos (CDC STEADI) cada 3 meses.
--   4. media_resources_interno.fuentes: fuentes científicas por revisar.
--   5. VID-001 a VID-010 aprobadas por la clínica.
-- Ningún semáforo cambia. Aplicada con `supabase db query --linked -f`.

begin;

-- ─── 1 ───
insert into public.ejes_preguntas (eje, pregunta) values
('fisico', 'control_orina'),
('funcional', 'control_orina'),
('fisico', 'consumo_alcohol'),
('nutricional', 'consumo_alcohol'),
('cognitivo', 'consumo_alcohol'),
('cognitivo', 'conduce_vehiculo'),
('funcional', 'conduce_vehiculo'),
('fisico', 'posibles_signos_baja_hidratacion')
on conflict do nothing;

-- ─── 2 ───
alter table public.plan_tasks
  add column if not exists esfuerzo_percibido text
  check (esfuerzo_percibido in ('comodo', 'con_esfuerzo', 'no_podia'));
comment on column public.plan_tasks.esfuerzo_percibido is 'Ejercicio: si podía conversar mientras se movía, según quien registra (src/lib/esfuerzo.ts).';
grant update (esfuerzo_percibido) on public.plan_tasks to authenticated;

-- ─── 3 ───
alter table public.valoraciones_clinicas drop constraint if exists valoraciones_clinicas_instrumento_check;
alter table public.valoraciones_clinicas add constraint valoraciones_clinicas_instrumento_check
  check (instrumento in ('iqcode16', 'lawton', 'gds15', 'cdr', 'gds_fast', 'mna_sf', 'silla30'));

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
    (p_instrumento = 'mna_sf' and p_puntaje between 0 and 14) or
    (p_instrumento = 'silla30' and p_puntaje between 0 and 60 and p_puntaje = trunc(p_puntaje))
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

-- Lo físico que la clínica tiene que mirar. Se suma en la app a
-- pendientes_clinicos(). motivos: silla30, esfuerzo_alto.
create or replace function public.pendientes_fisicos()
returns table (patient_id uuid, nombre text, motivos jsonb, desde timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  return query
  with activos as (
    select p.id, p.nombre, p.aprobada_en, cp.fisico::text as fisico
    from public.patients p left join public.clinical_profiles cp on cp.patient_id = p.id
    where p.aprobada_en is not null and p.rechazada_en is null
  ),
  silla as (
    select v.patient_id, max(v.aplicada_en) as ultima from public.valoraciones_clinicas v where v.instrumento = 'silla30' group by v.patient_id
  ),
  fuerte as (
    -- «No podía conversar» en dos o más ejercicios de las últimas dos semanas.
    select pl.patient_id, count(*) as n, max(pl.publish_at) as ultima
    from public.plan_tasks pt join public.plans pl on pl.id = pt.plan_id
    where pt.esfuerzo_percibido = 'no_podia' and pl.publish_at > now() - interval '14 days'
    group by pl.patient_id
  ),
  m as (
    select x.id as pid, x.nombre as pnombre, f.ultima as pdesde, jsonb_build_object('tipo', 'esfuerzo_alto', 'texto',
        'No podía conversar durante ' || f.n::text || ' ejercicios de las últimas dos semanas. Revisá la intensidad.') as motivo
      from activos x join fuerte f on f.patient_id = x.id where f.n >= 2
    union all
    select x.id, x.nombre, coalesce((s.ultima + interval '3 months')::timestamptz, x.aprobada_en), jsonb_build_object('tipo', 'silla30', 'texto',
        case when s.ultima is null then 'Falta la prueba de la silla (30 segundos).'
             else 'Toca repetir la prueba de la silla (la última fue el ' || to_char(s.ultima, 'DD/MM/YYYY') || ').' end
        || case when x.fisico = 'rojo' then ' La ruta física está en rojo: valorá antes si es seguro hacerla.' else '' end)
      from activos x left join silla s on s.patient_id = x.id
      where s.ultima is null or s.ultima < current_date - interval '3 months'
  )
  select m.pid, m.pnombre, jsonb_agg(m.motivo order by m.motivo ->> 'tipo'), min(m.pdesde)
  from m group by m.pid, m.pnombre;
end;
$$;
revoke execute on function public.pendientes_fisicos() from public, anon;
grant execute on function public.pendientes_fisicos() to authenticated;

-- ─── 4 ───
-- [{cita, url, alcance: directa|general, nota, revisada_en, revisada_por}]
alter table public.media_resources_interno add column if not exists fuentes jsonb not null default '[]'::jsonb;
comment on column public.media_resources_interno.fuentes is 'Fuentes científicas. La familia ve el enlace solo si la clínica marca como revisada una fuente directa (revisar_fuente).';

-- Marca (o desmarca) una fuente como revisada. Una fuente directa revisada
-- aparece en «La ciencia detrás» si la actividad no tenía ya un enlace.
create or replace function public.revisar_fuente(p_resource uuid, p_url text, p_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb; v_directa boolean;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  select i.fuentes into v from public.media_resources_interno i where i.resource_id = p_resource for update;
  if v is null or not exists (select 1 from jsonb_array_elements(v) f where f ->> 'url' = p_url) then raise exception 'Esa fuente no está en la actividad.'; end if;
  select bool_or(f ->> 'alcance' = 'directa') into v_directa from jsonb_array_elements(v) f where f ->> 'url' = p_url;
  update public.media_resources_interno i set fuentes = (
    select jsonb_agg(case when f.x ->> 'url' <> p_url then f.x
      when p_ok then f.x || jsonb_build_object('revisada_en', now(), 'revisada_por', auth.uid())
      else f.x - 'revisada_en' - 'revisada_por' end order by f.n)
    from jsonb_array_elements(v) with ordinality as f(x, n))
  where i.resource_id = p_resource;
  if p_ok and v_directa then
    update public.media_resources r set ciencia = r.ciencia || jsonb_build_object('url', p_url)
    where r.id = p_resource and r.ciencia is not null and coalesce(r.ciencia ->> 'url', '') = '';
  elsif not p_ok then
    update public.media_resources r set ciencia = r.ciencia - 'url' where r.id = p_resource and r.ciencia ->> 'url' = p_url;
  end if;
end;
$$;
revoke execute on function public.revisar_fuente(uuid, text, boolean) from public, anon;
grant execute on function public.revisar_fuente(uuid, text, boolean) to authenticated;

-- El estudio (Rokosz y colaboradores, 2025) tuvo 184 participantes, 101 de
-- ellos mayores, y solo mejoró quien partía con poca fluidez.
update public.media_resources set ciencia = ciencia || jsonb_build_object('evidencia',
  'Un estudio de 2025, con 101 personas mayores entre sus participantes, encontró que practicar con aromas mejoró la facilidad para encontrar palabras en quienes al empezar les costaba más. 👃🗣️✨')
where codigo = 'SEN-003' and ciencia ->> 'evidencia' like '%128 adultos mayores%';

-- ─── 5 ───
update public.media_resources set estado_clinico = 'aprobado' where codigo ~ '^VID-0(0[1-9]|10)$' and estado_clinico = 'en_revision';

commit;
