-- Nutrición (business/NUTRICION_DEFINICION.md, 2026-12-28).
--
--   1. Lo que la familia contó de su alimentación (cuestionario) vale desde el
--      primer día, sin esperar a que la clínica marque las casillas:
--      nutricion_efectiva() une las casillas con lo contado y sin confirmar.
--      Es la única fuente: la usan la IA (nutricion-ia), las actividades
--      sugeridas y las pantallas de la familia.
--      La clínica confirma o descarta cada una (revisar_indicacion). La
--      revisión guarda qué se había contado: si la respuesta cambia, vuelve a
--      preguntar.
--   2. etiquetas_leidas: el sodio y el azúcar de una etiqueta. Se guardan los
--      números; el color lo calcula la app (_shared/etiqueta.ts).
--
-- Aplicada con `supabase db query --linked -f` (nunca db push).

-- ─── 1. Indicaciones contadas y sin confirmar ───
-- Una fila por indicación que contó la familia, con lo que contó.
create or replace function public.indicaciones_contadas(a jsonb)
returns table (clave text, contado text)
language sql immutable set search_path = public as $$
  with r as (
    select case when jsonb_typeof(a -> 'indicaciones_alimentarias') = 'array' then a -> 'indicaciones_alimentarias' else '[]'::jsonb end as ind,
           case when jsonb_typeof(a -> 'dificultades_alimentacion') = 'array' then a -> 'dificultades_alimentacion' else '[]'::jsonb end as dif,
           case when jsonb_typeof(a -> 'alergias_alimentarias') = 'array' then a -> 'alergias_alimentarias' else '[]'::jsonb end as al
  ),
  -- Señales de que cuesta tragar (las mismas que la alerta del cuestionario).
  t as (select coalesce(string_agg(x, ',' order by x), '') as signos from r, jsonb_array_elements_text(r.dif) x where x in ('tose', 'atraganta', 'alimento_no_pasa', 'voz_cambia'))
  select 'alergia', coalesce((select string_agg(x, ',' order by x) from jsonb_array_elements_text(r.al) x), '') || '|' || coalesce(btrim(a ->> 'alergias_alimentarias_otra'), '') from r where r.ind ? 'alergia'
  union all select 'renal', 'si' from r where r.ind ? 'renal'
  union all select 'restriccion_liquidos', 'si' from r where r.ind ? 'restriccion_liquidos' or a ->> 'patron_hidratacion' = 'restriccion_indicada'
  union all select 'diabetes', 'si' from r where r.ind ? 'diabetes'
  union all select 'baja_sal', 'si' from r where r.ind ? 'baja_sal'
  union all select 'sin_gluten', 'si' from r where r.ind ? 'sin_gluten'
  union all select 'textura', (case when r.ind ? 'textura_modificada' then 'textura' else '' end) || '|' || t.signos from r, t where r.ind ? 'textura_modificada' or t.signos <> '';
$$;
revoke execute on function public.indicaciones_contadas(jsonb) from public, anon, authenticated;

create or replace function public.nutricion_efectiva(p_patient uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  n jsonb;
  a jsonb;
  al jsonb;
  pend text[];
  x text;
begin
  select coalesce(p.nutricion, '{}'::jsonb), coalesce(oa.answers, '{}'::jsonb) into n, a
  from public.patients p left join public.onboarding_answers oa on oa.patient_id = p.id where p.id = p_patient;
  if not found then return '{}'::jsonb; end if;

  select coalesce(array_agg(c.clave order by c.clave), '{}') into pend
  from public.indicaciones_contadas(a) c
  where (n -> 'revisadas' ->> c.clave) is distinct from c.contado
    and not case c.clave
      when 'alergia' then exists (select 1 from jsonb_each_text(case when jsonb_typeof(n -> 'alergias') = 'object' then n -> 'alergias' else '{}'::jsonb end) e where e.value = 'true') and not (n ? 'revisadas' and n -> 'revisadas' ? 'alergia')
      when 'renal' then coalesce((n ->> 'renal')::boolean, false)
      when 'restriccion_liquidos' then coalesce((n ->> 'restriccion_liquidos')::boolean, false)
      when 'diabetes' then coalesce((n ->> 'diabetes')::boolean, false)
      when 'baja_sal' then coalesce((n ->> 'sodio')::boolean, false)
      when 'sin_gluten' then coalesce((n ->> 'celiaquia')::boolean, false)
      when 'textura' then coalesce((n ->> 'disfagia')::boolean, false) or coalesce(n ->> 'textura_prescrita', '') <> ''
    end;

  n := n - 'revisadas';
  if cardinality(pend) = 0 then return n; end if;

  if 'alergia' = any (pend) then
    al := case when jsonb_typeof(n -> 'alergias') = 'object' then n -> 'alergias' else '{}'::jsonb end;
    for x in select v from jsonb_array_elements_text(case when jsonb_typeof(a -> 'alergias_alimentarias') = 'array' then a -> 'alergias_alimentarias' else '[]'::jsonb end) v
      where v in ('pescado', 'frutos_secos', 'huevo', 'leche') loop
      al := al || jsonb_build_object(x, true);
    end loop;
    n := n || jsonb_build_object('alergias', al, 'alergia_contada', left(coalesce(btrim(a ->> 'alergias_alimentarias_otra'), ''), 200));
  end if;
  if 'renal' = any (pend) then n := n || '{"renal": true}'; end if;
  if 'restriccion_liquidos' = any (pend) then n := n || '{"restriccion_liquidos": true}'; end if;
  if 'diabetes' = any (pend) then n := n || '{"diabetes": true}'; end if;
  if 'baja_sal' = any (pend) then n := n || '{"sodio": true}'; end if;
  if 'sin_gluten' = any (pend) then n := n || '{"celiaquia": true}'; end if;
  if 'textura' = any (pend) then n := n || '{"disfagia": true}'; end if;
  return n || jsonb_build_object('por_confirmar', to_jsonb(pend));
end;
$$;
revoke execute on function public.nutricion_efectiva(uuid) from public, anon, authenticated;
grant execute on function public.nutricion_efectiva(uuid) to service_role;

-- La clínica confirma (aplica) o descarta lo que contó la familia. También
-- sirve para marcar una indicación que no contó (p. ej., baja en sal en
-- alguien con presión alta).
create or replace function public.revisar_indicacion(p_patient uuid, p_clave text, p_aplica boolean, p_alergias text[] default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  n jsonb;
  v_contado text;
  v_flag text := case p_clave when 'renal' then 'renal' when 'restriccion_liquidos' then 'restriccion_liquidos' when 'diabetes' then 'diabetes'
    when 'baja_sal' then 'sodio' when 'sin_gluten' then 'celiaquia' when 'textura' then 'disfagia' when 'alergia' then 'alergias' end;
  v_al jsonb;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica.' using errcode = '42501'; end if;
  if v_flag is null or p_aplica is null then raise exception 'Indicación desconocida.' using errcode = '22023'; end if;
  select coalesce(nutricion, '{}'::jsonb) into n from public.patients where id = p_patient for update;
  if not found then raise exception 'Paciente no encontrado.' using errcode = '22023'; end if;
  select c.contado into v_contado from public.onboarding_answers oa, public.indicaciones_contadas(oa.answers) c where oa.patient_id = p_patient and c.clave = p_clave;

  if p_aplica and p_clave = 'alergia' then
    select jsonb_object_agg(k, true) into v_al from (
      select distinct left(replace(lower(btrim(u)), ' ', '_'), 60) as k from unnest(p_alergias) u where length(btrim(u)) >= 3) s;
    if v_al is null then raise exception 'Escribí a qué es la alergia.' using errcode = '22023'; end if;
    n := n || jsonb_build_object('alergias', (case when jsonb_typeof(n -> 'alergias') = 'object' then n -> 'alergias' else '{}'::jsonb end) || v_al);
  elsif p_aplica then
    n := n || jsonb_build_object(v_flag, true);
  end if;
  n := n || jsonb_build_object('revisadas', (case when jsonb_typeof(n -> 'revisadas') = 'object' then n -> 'revisadas' else '{}'::jsonb end) || jsonb_build_object(p_clave, coalesce(v_contado, 'clinica')));
  update public.patients set nutricion = n where id = p_patient;
  insert into public.audit_log (patient_id, entidad, accion, autor_id)
  values (p_patient, 'nutricion_indicacion', (case when p_aplica then 'confirmar:' else 'descartar:' end) || p_clave, auth.uid());
end;
$$;
revoke execute on function public.revisar_indicacion(uuid, text, boolean, text[]) from public, anon;
grant execute on function public.revisar_indicacion(uuid, text, boolean, text[]) to authenticated;

-- La familia y las sugerencias usan lo efectivo; la clínica edita lo suyo y
-- ve aparte lo que falta confirmar.
do $m$
declare d text;
begin
  d := pg_get_functiondef('public.perfil_recursos(uuid)'::regprocedure);
  if position('nutricion_efectiva' in d) = 0 then
    if position('(select nullif(pt.nutricion, ''{}''::jsonb) from public.patients pt where pt.id = v_patient_id)' in d) = 0
      or position('''nutricion'', p.nutricion' in d) = 0 then raise exception 'perfil_recursos cambió: revisar.'; end if;
    d := replace(d, '(select nullif(pt.nutricion, ''{}''::jsonb) from public.patients pt where pt.id = v_patient_id)', 'nullif(public.nutricion_efectiva(v_patient_id), ''{}''::jsonb)');
    d := replace(d, '''nutricion'', p.nutricion', '''nutricion'', p.nutricion, ''porConfirmar'', coalesce(public.nutricion_efectiva(v_patient_id) -> ''por_confirmar'', ''[]''::jsonb)');
    execute d;
  end if;

  d := pg_get_functiondef('public.actividades_sugeridas(uuid)'::regprocedure);
  if position('nutricion_efectiva' in d) = 0 then
    if position('coalesce(pt.nutricion, ''{}''::jsonb)' in d) = 0
      or position('-- Dieta renal, de potasio' in d) = 0 then raise exception 'actividades_sugeridas cambió: revisar.'; end if;
    d := replace(d, 'coalesce(pt.nutricion, ''{}''::jsonb)', 'public.nutricion_efectiva(pt.id)');
    d := replace(d, '-- Dieta renal, de potasio', '-- Alergia contada y sin confirmar: ninguna receta que lleve un alérgeno.
    and not (coalesce(v_nut -> ''por_confirmar'', ''[]''::jsonb) ? ''alergia'' and cardinality(coalesce(r.alergenos, ''{}'')) > 0)
    -- Dieta renal, de potasio');
    execute d;
  end if;
end;
$m$;

-- El área «nutricional» de las revisiones ve las respuestas nuevas.
insert into public.ejes_preguntas (eje, pregunta) values
  ('nutricional', 'alergias_alimentarias'),
  ('nutricional', 'alergias_alimentarias_otra')
on conflict do nothing;

-- ─── 2. Etiquetas ───
create table if not exists public.etiquetas_leidas (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  producto text check (producto is null or length(producto) <= 120),
  -- Los números, como dice la etiqueta (ValoresEtiqueta en _shared/etiqueta.ts).
  valores jsonb not null check (jsonb_typeof(valores) = 'object' and length(valores::text) <= 4000),
  corregida boolean not null default false,
  leida_por uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists etiquetas_leidas_paciente on public.etiquetas_leidas (patient_id, created_at desc);
alter table public.etiquetas_leidas enable row level security;
drop policy if exists "etiquetas: ver" on public.etiquetas_leidas;
create policy "etiquetas: ver" on public.etiquetas_leidas for select to authenticated
  using (public.is_profesional() or public.equipo_con_tarea(patient_id) or (public.nutricion_activa(patient_id) and public.vinculado_a(patient_id)));
revoke all on public.etiquetas_leidas from anon, authenticated;
grant select on public.etiquetas_leidas to authenticated;

-- «No dice eso»: la familia corrige un número (o el nombre).
create or replace function public.corregir_etiqueta(p_id uuid, p_valores jsonb, p_producto text)
returns void language plpgsql security definer set search_path = public as $$
declare e public.etiquetas_leidas;
begin
  select * into e from public.etiquetas_leidas where id = p_id;
  if e.id is null or not public.vinculado_a(e.patient_id) then raise exception 'Sin acceso a esta etiqueta.' using errcode = '42501'; end if;
  if jsonb_typeof(p_valores) is distinct from 'object' then raise exception 'Valores inválidos.' using errcode = '22023'; end if;
  update public.etiquetas_leidas set valores = p_valores, producto = nullif(left(btrim(coalesce(p_producto, '')), 120), ''), corregida = true where id = p_id;
end;
$$;
revoke execute on function public.corregir_etiqueta(uuid, jsonb, text) from public, anon;
grant execute on function public.corregir_etiqueta(uuid, jsonb, text) to authenticated;

create or replace function public.borrar_etiqueta(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.etiquetas_leidas e where e.id = p_id and public.vinculado_a(e.patient_id);
  if not found then raise exception 'Sin acceso a esta etiqueta.' using errcode = '42501'; end if;
end;
$$;
revoke execute on function public.borrar_etiqueta(uuid) from public, anon;
grant execute on function public.borrar_etiqueta(uuid) to authenticated;

-- «Mis datos» y los pendientes de la clínica.
do $m$
declare d text;
begin
  d := pg_get_functiondef('public.exportar_mi_nutricion()'::regprocedure);
  if position('etiquetas_leidas' in d) = 0 then
    if position('''notas_del_equipo''' in d) = 0 then raise exception 'exportar_mi_nutricion cambió: revisar.'; end if;
    execute replace(d, '''notas_del_equipo''', '''etiquetas'', coalesce((select jsonb_agg(jsonb_build_object(''fecha'', t.created_at, ''producto'', t.producto, ''valores'', t.valores) order by t.created_at) from public.etiquetas_leidas t where t.patient_id = p.id), ''[]''::jsonb),
    ''notas_del_equipo''');
  end if;

  d := pg_get_functiondef('public.pendientes_nutricion_area()'::regprocedure);
  if position('nutricion_indicacion' in d) = 0 then
    if position('''menu_falta''' in d) = 0 or position('m as (' in d) = 0 then raise exception 'pendientes_nutricion_area cambió: revisar.'; end if;
    -- Toda persona aprobada, tenga o no Nutrición activa.
    execute regexp_replace(d, 'm as \(\s*', 'm as (
    select p.id as pid, p.nombre as pnombre, p.aprobada_en as pdesde, jsonb_build_object(''tipo'', ''nutricion_indicacion'', ''texto'', ''La familia contó una alergia o una indicación de alimentación: falta confirmarla.'') as motivo
      from public.patients p where p.aprobada_en is not null and p.rechazada_en is null and public.nutricion_efectiva(p.id) ? ''por_confirmar''
    union all
    ');
  end if;
end;
$m$;
