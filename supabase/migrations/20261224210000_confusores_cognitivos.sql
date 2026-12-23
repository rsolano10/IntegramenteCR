-- Cognición: lo que puede parecer deterioro sin serlo (evaluación
-- neuropsicológica 2026-12-23, punto 3). Si TODOS los criterios rojos del eje
-- cognitivo pueden deberse a un derrame (afasia), Parkinson, la vista o el
-- oído, el eje queda en amarillo y clinical_profiles.revision_cognitiva
-- guarda por qué, para que el equipo lo revise (Panel, valoración).
-- Misma regla que src/lib/confusores.ts.

create or replace function public.revision_cognitiva(a jsonb)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_ant jsonb := case when jsonb_typeof(a -> 'antecedentes_medicos') = 'array' then a -> 'antecedentes_medicos' else '[]'::jsonb end;
  v_ev jsonb := case when jsonb_typeof(a -> 'eventos_salud_ultimo_anio') = 'array' then a -> 'eventos_salud_ultimo_anio' else '[]'::jsonb end;
  v_vo jsonb := case when jsonb_typeof(a -> 'vista_oido') = 'array' then a -> 'vista_oido' else '[]'::jsonb end;
  v_derrame boolean := v_ant ? 'derrame_microinfartos' or v_ev ? 'derrame';
  v_parkinson boolean := v_ant ? 'parkinson';
  v_oido boolean := v_vo ? 'oye_poco' or v_ant ? 'audicion';
  v_vista boolean := v_vo ? 've_poco' or v_ant ? 'vision';
  v_com boolean := coalesce(a ->> 'comunicacion_expresiva' in ('palabras_gestos', 'muchas_dificultades'), false);
  v_comp boolean := coalesce(a ->> 'comprension_consignas' = 'otra_guia_completa', false);
  v_partes text[] := '{}';
  v_causas text[];
begin
  if coalesce(a ->> 'memoria_reciente_funcional' = 'recordatorio_constante', false)
     or coalesce(a ->> 'atencion_funcional' = 'periodos_muy_cortos', false)
     or coalesce(a ->> 'organizacion_decisiones' = 'otra_decide', false)
     or not (v_com or v_comp) then
    return null;
  end if;
  if v_com then
    v_causas := array_remove(array[
      case when v_derrame then 'un derrame (puede afectar el lenguaje)' end,
      case when v_parkinson then 'Parkinson (puede afectar la voz y el habla)' end,
      case when v_oido then 'dificultades para oír' end], null);
    if cardinality(v_causas) = 0 then return null; end if;
    v_partes := v_partes || ('La comunicación puede deberse a ' || public.juntar_o(v_causas));
  end if;
  if v_comp then
    v_causas := array_remove(array[
      case when v_oido then 'dificultades para oír' end,
      case when v_vista then 'dificultades para ver' end], null);
    if cardinality(v_causas) = 0 then return null; end if;
    v_partes := v_partes || ('Necesitar guía en toda la actividad puede deberse a ' || public.juntar_o(v_causas));
  end if;
  return array_to_string(v_partes, '. ') || '. Queda en amarillo hasta que el equipo lo revise.';
end;
$$;

-- «a, b o c»
create or replace function public.juntar_o(l text[])
returns text language sql immutable as $$
  select case when cardinality(l) <= 1 then coalesce(l[1], '')
    else array_to_string(l[1:cardinality(l) - 1], ', ') || ' o ' || l[cardinality(l)] end;
$$;

alter table public.clinical_profiles add column if not exists revision_cognitiva text;

CREATE OR REPLACE FUNCTION public.compute_clinical_tiers(a jsonb)
 RETURNS TABLE(cognitivo tier, fisico tier, funcional tier, nutricional tier)
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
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
    -- Si todo el rojo puede deberse a un derrame, Parkinson, la vista o el
    -- oído: amarillo hasta que el equipo lo revise (revision_cognitiva).
    v_cognitivo := case when public.revision_cognitiva(a) is null then 'rojo' else 'amarillo' end;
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
$function$;

create or replace function public.recompute_clinical_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
begin
  select * into r from public.compute_clinical_tiers(new.answers);
  insert into public.clinical_profiles (patient_id, cognitivo, fisico, funcional, nutricional, revision_cognitiva, computed_at)
  values (new.patient_id, r.cognitivo, r.fisico, r.funcional, r.nutricional, public.revision_cognitiva(new.answers), now())
  on conflict (patient_id) do update set
    cognitivo = excluded.cognitivo,
    fisico = excluded.fisico,
    funcional = excluded.funcional,
    nutricional = excluded.nutricional,
    revision_cognitiva = excluded.revision_cognitiva,
    computed_at = now();
  return new;
end;
$$;

-- Lo ya calculado, con la regla nueva.
update public.clinical_profiles cp set
  cognitivo = t.cognitivo,
  revision_cognitiva = public.revision_cognitiva(oa.answers)
from public.onboarding_answers oa, lateral public.compute_clinical_tiers(oa.answers) t
where oa.patient_id = cp.patient_id;

-- Quien valora el eje cognitivo ve también de dónde salen los confusores.
insert into public.ejes_preguntas (eje, pregunta) values
  ('cognitivo', 'antecedentes_medicos'),
  ('cognitivo', 'eventos_salud_ultimo_anio'),
  ('cognitivo', 'vista_oido')
on conflict do nothing;
