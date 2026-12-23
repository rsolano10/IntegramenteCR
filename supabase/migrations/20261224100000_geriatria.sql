-- Recomendaciones de la revisión geriátrica (2026-12-23), menos la
-- valoración inicial y trimestral (queda en el backlog hasta revisarla con
-- el equipo clínico):
--
--   1. Riesgo de caída: medicamentos (los que dan sueño o mareo, presión o
--      azúcar) y cantidad de medicamentos suben la ruta física. Antecedente
--      + sedantes o 5+ medicamentos → ruta roja (sentado) hasta que un
--      profesional fije la ruta a mano. Misma regla que src/lib/riesgoCaida.ts.
--   2. perfil_recursos devuelve metas y vista/oído (la familia y la persona
--      los ven en cada actividad).
--   3. resumen_datos (resumen para el médico) suma metas, vista/oído y los
--      datos del riesgo de caída. Nada de quien cuida.
--   4. «¿Cómo estás vos?»: chequeo mensual de quien cuida, visible solo para
--      esa persona y para la clínica; se borra con su cuenta.
--
-- Aplicada por partes con execute_sql (nunca db push).

-- 1. Motor clínico: nivel físico con riesgo por medicamentos ----------------

create or replace function public.compute_clinical_tiers(a jsonb)
returns table (cognitivo public.tier, fisico public.tier, funcional public.tier, nutricional public.tier)
language plpgsql
immutable
as $$
declare
  v_cognitivo public.tier;
  v_fisico public.tier;
  v_funcional public.tier;
  v_nutricional public.tier;
  v_avdi_ayuda_directa int := 0;
  v_avdi_recordatorios int := 0;
  v_avdb_necesita_ayuda boolean := false;
  v_senales_deglucion boolean;
  v_disfagia_sin_indicaciones boolean;
  v_indicacion_estable boolean;
  v_meds jsonb := case when jsonb_typeof(a -> 'medicamentos_riesgo_caida') = 'array' then a -> 'medicamentos_riesgo_caida' else '[]'::jsonb end;
  v_sedantes boolean;
  v_presion_azucar boolean;
  v_polifarmacia boolean;
  v_antecedente boolean;
  fname text;
begin
  -- §8.1 nivel_cognitivo (COG-01 a COG-06).
  if (a ->> 'memoria_reciente_funcional' = 'recordatorio_constante')
    or (a ->> 'atencion_funcional' = 'periodos_muy_cortos')
    or (a ->> 'comprension_consignas' = 'otra_guia_completa')
    or (a ->> 'organizacion_decisiones' = 'otra_decide')
    or (a ->> 'comunicacion_expresiva' in ('palabras_gestos', 'muchas_dificultades'))
  then
    v_cognitivo := 'rojo';
  elsif (a ->> 'memoria_reciente_funcional' = 'olvida_frecuente')
    or (a ->> 'atencion_funcional' = 'necesita_retomar')
    or (a ->> 'comprension_consignas' in ('uno_dos_pasos', 'una_instruccion_demostracion'))
    or (a ->> 'organizacion_decisiones' = 'necesita_opciones')
    or (a ->> 'comunicacion_expresiva' = 'frases_cortas')
  then
    v_cognitivo := 'amarillo';
  else
    v_cognitivo := 'verde';
  end if;

  -- §9.11 nivel_fisico + riesgo de caída por medicamentos.
  v_sedantes := exists (select 1 from jsonb_array_elements_text(v_meds) m where m in ('dormir_nervios', 'animo', 'dolor_fuerte'));
  v_presion_azucar := exists (select 1 from jsonb_array_elements_text(v_meds) m where m in ('presion', 'azucar'));
  v_polifarmacia := coalesce(a ->> 'cantidad_medicamentos' in ('5_9', '10_mas'), false);
  v_antecedente := coalesce(a ->> 'caidas_ultimos_6_meses' in ('casi_cae', 'una_vez'), false)
    or coalesce(a ->> 'equilibrio_de_pie' in ('pierde_a_veces', 'necesita_sostenido', 'no_puede_pie'), false)
    or coalesce(a ->> 'levantarse_silla' in ('supervision', 'ayuda_fisica', 'no_logra'), false)
    or coalesce(a ->> 'disposicion_movimiento' = 'temor_caerse', false);

  if (a ->> 'levantarse_silla' in ('ayuda_fisica', 'no_logra'))
    or (a ->> 'equilibrio_de_pie' in ('necesita_sostenido', 'no_puede_pie'))
    or (a ->> 'movilidad_dentro_casa' in ('silla_ruedas', 'cama'))
    or (a ->> 'caidas_ultimos_6_meses' = 'varias_veces')
    or (a ->> 'movilidad_extremidades' = 'muy_limitados')
    or (v_antecedente and (v_sedantes or v_polifarmacia))
  then
    v_fisico := 'rojo';
  elsif (a ->> 'movilidad_dentro_casa' in ('baston', 'andadera'))
    or (a ->> 'levantarse_silla' in ('supervision', 'apoyandose'))
    or (a ->> 'equilibrio_de_pie' in ('estable_apoyo_cerca', 'pierde_a_veces'))
    or (a ->> 'caidas_ultimos_6_meses' in ('casi_cae', 'una_vez'))
    or (a ->> 'intensidad_sintomas_movimiento' = 'leves_ocasionales')
    or (a ->> 'disposicion_movimiento' = 'temor_caerse')
    or (jsonb_typeof(a -> 'movimientos_restringidos') = 'array' and jsonb_array_length(a -> 'movimientos_restringidos') > 0)
    or v_sedantes or v_presion_azucar or v_polifarmacia
  then
    v_fisico := 'amarillo';
  else
    v_fisico := 'verde';
  end if;

  -- §8.4 nivel_funcional (AVDI/AVDB).
  foreach fname in array array['avdi_finanzas', 'avdi_compras_organizacion', 'avdi_preparacion_alimentos', 'avdi_telefono', 'avdi_agenda_responsabilidades']
  loop
    if a ->> fname in ('ayuda_directa', 'otra_persona') then
      v_avdi_ayuda_directa := v_avdi_ayuda_directa + 1;
    elsif a ->> fname = 'recordatorios_supervision' then
      v_avdi_recordatorios := v_avdi_recordatorios + 1;
    end if;
  end loop;
  foreach fname in array array['avdb_bano_aseo', 'avdb_vestido', 'avdb_alimentacion', 'avdb_uso_bano']
  loop
    if a ->> fname in ('ayuda_parcial', 'otra_persona') then
      v_avdb_necesita_ayuda := true;
    end if;
  end loop;

  if v_avdi_ayuda_directa >= 2 or v_avdb_necesita_ayuda or (a ->> 'organizacion_decisiones' = 'otra_decide') then
    v_funcional := 'rojo';
  elsif v_avdi_recordatorios >= 1 or v_avdi_ayuda_directa = 1 then
    v_funcional := 'amarillo';
  else
    v_funcional := 'verde';
  end if;

  -- §10.6 nivel_nutricional.
  v_senales_deglucion := (
    select coalesce(bool_or(elem in ('tose', 'atraganta', 'alimento_no_pasa', 'voz_cambia', 'guarda_comida')), false)
    from jsonb_array_elements_text(coalesce(a -> 'dificultades_alimentacion', '[]'::jsonb)) as elem
  );
  v_disfagia_sin_indicaciones := v_senales_deglucion and (a ->> 'valoracion_deglucion' is distinct from 'si_indicaciones');

  if v_disfagia_sin_indicaciones
    or (a ->> 'perdida_peso_no_intencional' = 'si_evidente')
    or (a ->> 'cambio_apetito' = 'disminuido_importante')
    or (a ->> 'regularidad_alimentacion' = 'come_poco_rechaza')
    or (a ->> 'apoyo_durante_alimentacion' in ('ayuda_fisica_parcial', 'otra_alimenta'))
    or exists (
      select 1 from jsonb_array_elements_text(coalesce(a -> 'indicaciones_alimentarias', '[]'::jsonb)) as elem
      where elem in ('renal', 'restriccion_liquidos')
    )
  then
    v_nutricional := 'rojo';
  else
    v_indicacion_estable := exists (
      select 1 from jsonb_array_elements_text(coalesce(a -> 'indicaciones_alimentarias', '[]'::jsonb)) as elem
      where elem in ('diabetes', 'baja_sal', 'colesterol', 'sin_gluten', 'textura_modificada', 'otra')
    );
    if (a ->> 'regularidad_alimentacion' = 'salta_comidas')
      or (a ->> 'apoyo_durante_alimentacion' in ('recordatorios', 'otra_prepara'))
      or (a ->> 'patron_hidratacion' = 'toma_poco')
      or v_indicacion_estable
      or exists (
        select 1 from jsonb_array_elements_text(coalesce(a -> 'dificultades_alimentacion', '[]'::jsonb)) as elem
        where elem = 'masticar'
      )
      or (a ->> 'variedad_alimentaria' in ('variedad_limitada', 'siempre_lo_mismo'))
    then
      v_nutricional := 'amarillo';
    else
      v_nutricional := 'verde';
    end if;
  end if;

  return query select v_cognitivo, v_fisico, v_funcional, v_nutricional;
end;
$$;

-- Lo que la app muestra de la persona en cada actividad (metas, vista y
-- oído). Una sola fuente para perfil_recursos y resumen_datos.
create or replace function public.perfil_persona_respuestas(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'metas', coalesce(oa.answers -> 'metas_funcionales', '[]'::jsonb),
    'metasOtra', oa.answers ->> 'metas_funcionales_otra',
    'vistaOido', coalesce(oa.answers -> 'vista_oido', '[]'::jsonb),
    'antecedentes', coalesce((
      select jsonb_agg(e) from jsonb_array_elements_text(
        case when jsonb_typeof(oa.answers -> 'antecedentes_medicos') = 'array' then oa.answers -> 'antecedentes_medicos' else '[]'::jsonb end
      ) e where e in ('vision', 'audicion')), '[]'::jsonb)
  )
  from public.onboarding_answers oa where oa.patient_id = p_patient;
$$;
revoke all on function public.perfil_persona_respuestas(uuid) from public, anon, authenticated;

-- 2. perfil_recursos con metas y vista/oído ---------------------------------

create or replace function public.perfil_recursos(p_patient_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_patient_id uuid := p_patient_id;
  v_pro boolean := public.is_profesional();
  v_ruta text;
  p public.patients;
begin
  if v_patient_id is null then
    select pl.patient_id into v_patient_id
    from public.patient_links pl
    where pl.profile_id = auth.uid() and pl.relation in ('familiar_admin', 'participante')
    limit 1;
  elsif not v_pro and not exists (
    select 1 from public.patient_links pl where pl.profile_id = auth.uid() and pl.patient_id = v_patient_id
  ) then
    raise exception 'Sin acceso a este paciente.' using errcode = '42501';
  end if;
  if v_patient_id is null then
    return null;
  end if;

  -- La familia recibe su etapa, los datos de nutrición que cargó la clínica
  -- y lo que ella misma contó de metas, vista y oído. Nunca la ruta física
  -- ni la supervisión.
  if not v_pro then
    return jsonb_build_object(
      'etapas', to_jsonb(public.etapas_cognitivas(v_patient_id)),
      'nutricion', (select nullif(pt.nutricion, '{}'::jsonb) from public.patients pt where pt.id = v_patient_id)
    ) || coalesce(public.perfil_persona_respuestas(v_patient_id), '{}'::jsonb);
  end if;

  select * into p from public.patients where id = v_patient_id;
  select coalesce(p.tier_override_fisico::text, cp.fisico::text) into v_ruta
  from public.clinical_profiles cp where cp.patient_id = v_patient_id;
  return jsonb_build_object(
    'etapas', to_jsonb(public.etapas_cognitivas(v_patient_id)),
    'etapaOverride', p.etapa_cognitiva_override,
    'rutaOverride', p.tier_override_fisico::text,
    'ruta', coalesce(v_ruta, p.tier_override_fisico::text),
    'supervision', p.supervision,
    'nutricion', p.nutricion
  ) || coalesce(public.perfil_persona_respuestas(v_patient_id), '{}'::jsonb);
end;
$$;
grant execute on function public.perfil_recursos(uuid) to authenticated;

-- 3. Resumen para el médico: metas, vista/oído y riesgo de caída ------------

create or replace function public.resumen_datos(p_patient uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with pt as (select * from public.patients where id = p_patient),
  planes as (
    select p.* from public.plans p
    where p.patient_id = p_patient and p.status = 'published' and p.publish_at <= now()
    order by p.publish_at desc limit 8
  ),
  tareas as (
    select t.*, pl.publish_at, mr.modulo::text as modulo
    from public.plan_tasks t join planes pl on pl.id = t.plan_id
    left join public.media_resources mr on mr.id = t.media_resource_id
    where not coalesce(t.es_onboarding, false)
  )
  select jsonb_build_object(
    'generado_en', now(),
    'persona', (select jsonb_build_object(
      'nombre', pt.nombre, 'edad', pt.edad, 'programa', pt.modalidad::text,
      'desde', coalesce(pt.aprobada_en, pt.created_at)) from pt),
    'totales', (select jsonb_build_object(
      'semanas', (select count(*) from planes),
      'actividades', count(*),
      'hechas', count(*) filter (where estado = 'realizado'),
      'en_parte', count(*) filter (where estado = 'parcial'),
      'no', count(*) filter (where estado = 'no'),
      'sin_registrar', count(*) filter (where estado in ('pendiente', 'futuro'))) from tareas),
    'semanas', coalesce((select jsonb_agg(jsonb_build_object(
      'inicio', pl.publish_at,
      'total', (select count(*) from tareas t where t.plan_id = pl.id),
      'hechas', (select count(*) from tareas t where t.plan_id = pl.id and t.estado = 'realizado'),
      'en_parte', (select count(*) from tareas t where t.plan_id = pl.id and t.estado = 'parcial'),
      'animo', pl.week_mood,
      'lo_que_mas_gusto', pl.review_favorita,
      'preocupacion', pl.review_preocupacion,
      'mensaje_equipo', pl.feedback_mensaje) order by pl.publish_at desc) from planes pl), '[]'::jsonb),
    'por_area', coalesce((select jsonb_agg(x order by x.total desc) from (
      select coalesce(modulo, 'otra') as modulo, count(*)::int as total,
        count(*) filter (where estado in ('realizado', 'parcial'))::int as hechas
      from tareas group by 1) x), '[]'::jsonb),
    'ultimas', coalesce((select jsonb_agg(x order by x.fecha desc) from (
      select t.registrado_en as fecha, t.titulo, t.modulo, t.estado::text as estado, t.comentario, t.dificultad_percibida
      from tareas t where t.registrado_en is not null order by t.registrado_en desc limit 12) x), '[]'::jsonb),
    'avisos', (select jsonb_build_object(
      'alertas_90_dias', (select count(*) from public.alertas_riesgo a where a.patient_id = p_patient and a.created_at > now() - interval '90 days'),
      'ultima_alerta', (select max(a.created_at) from public.alertas_riesgo a where a.patient_id = p_patient),
      'pedidos_ayuda_90_dias', (select count(*) from public.pedidos_ayuda h where h.patient_id = p_patient and h.created_at > now() - interval '90 days'))),
    -- Lo que contó la familia que le sirve al médico: metas, vista y oído,
    -- y los datos con que la app estima el riesgo de caída.
    'perfil', coalesce(public.perfil_persona_respuestas(p_patient), '{}'::jsonb) || (
      select jsonb_build_object(
        'caidas', oa.answers ->> 'caidas_ultimos_6_meses',
        'equilibrio', oa.answers ->> 'equilibrio_de_pie',
        'levantarse', oa.answers ->> 'levantarse_silla',
        'disposicion', oa.answers ->> 'disposicion_movimiento',
        'cantidadMedicamentos', oa.answers ->> 'cantidad_medicamentos',
        'medicamentosRiesgo', coalesce(oa.answers -> 'medicamentos_riesgo_caida', '[]'::jsonb),
        'rutaFijadaPorProfesional', (select pt.tier_override_fisico is not null from pt))
      from public.onboarding_answers oa where oa.patient_id = p_patient),
    -- «En pocas palabras» (IA o automático), el último generado.
    'ia', (select r.contenido || jsonb_build_object('fuente', r.fuente, 'generado_en', r.generado_en) from public.resumen_medico_ia r where r.patient_id = p_patient)
  );
$$;

-- 4. «¿Cómo estás vos?» ------------------------------------------------------

create table if not exists public.chequeos_cuidador (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  -- Se borra con la cuenta de quien cuida (es un dato suyo, no del paciente).
  profile_id uuid not null references public.profiles(id) on delete cascade,
  respuestas jsonb not null,
  carga text not null check (carga in ('baja', 'media', 'alta')),
  comentario text check (comentario is null or char_length(comentario) <= 1000),
  created_at timestamptz not null default now(),
  atendido_en timestamptz,
  atendido_por uuid references public.profiles(id) on delete set null
);
create index if not exists chequeos_cuidador_patient_idx on public.chequeos_cuidador (patient_id, created_at desc);
create index if not exists chequeos_cuidador_profile_idx on public.chequeos_cuidador (profile_id, created_at desc);

alter table public.chequeos_cuidador enable row level security;

-- Quien cuida ve los suyos; la clínica, todos. Nadie edita desde el
-- cliente.
create policy chequeos_cuidador_select on public.chequeos_cuidador
  for select to authenticated
  using (profile_id = auth.uid() or public.is_profesional());

-- Solo quien cuida (no la persona participante), por sí y para su familiar.
create policy chequeos_cuidador_insert on public.chequeos_cuidador
  for insert to authenticated
  with check (
    profile_id = auth.uid()
    and atendido_en is null and atendido_por is null
    and exists (
      select 1 from public.patient_links pl
      where pl.profile_id = auth.uid() and pl.patient_id = chequeos_cuidador.patient_id and pl.relation <> 'participante'
    )
  );

grant select, insert on public.chequeos_cuidador to authenticated;

-- La clínica lee la tabla directo (política de lectura) y muestra en el
-- panel el último chequeo de cada familia si salió con carga alta.
-- Pendiente: marcar «ya lo contactamos» (atendido_en) desde la app; la
-- función para hacerlo no se aplicó todavía.
--
-- Pendiente (no se aplicó todavía): sumar a ejecutar_eliminacion la línea
--   delete from public.chequeos_cuidador where profile_id = s.profile_id;
-- para que el chequeo de quien cuida se borre al eliminar su cuenta (Ley
-- 8968). Hasta entonces el borrado completo de la cuenta en auth sí lo
-- borra (cascada), pero la eliminación automática de la app no.

-- 5. Quien revisa el eje físico ve también los medicamentos y la vista y el
-- oído (misma lista que PREGUNTAS_EJE en src/lib/expedienteEje.ts).
insert into public.ejes_preguntas (eje, pregunta) values
  ('fisico', 'manejo_medicamentos'),
  ('fisico', 'cantidad_medicamentos'),
  ('fisico', 'medicamentos_riesgo_caida'),
  ('fisico', 'vista_oido')
on conflict do nothing;
