-- Cuestionario en dos tiempos: lo esencial al inscribirse y el resto de a poco
-- en la primera semana (src/lib/momentosCuestionario.ts).
--
-- 1. Una respuesta clave vacía o «No lo sé» deja el eje al menos en amarillo
--    (antes contaba como verde).
-- 2. responder_cuestionario: suma respuestas sueltas sin pisar las demás.

create or replace function public.falta_respuesta(a jsonb, claves text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select exists (
    select 1 from unnest(claves) k
    where case jsonb_typeof(a -> k)
      when 'array' then jsonb_array_length(a -> k) = 0 or (a -> k) ? 'no_se'
      when 'string' then a ->> k in ('', 'no_se')
      else true
    end
  );
$$;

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

  -- Sin respuesta o «No lo sé» en una pregunta clave: el eje no puede ser
  -- verde (src/lib/sinEvaluar.ts).
  if v_cognitivo = 'verde' and public.falta_respuesta(a, array['memoria_reciente_funcional', 'atencion_funcional', 'comprension_consignas', 'organizacion_decisiones', 'comunicacion_expresiva']) then
    v_cognitivo := 'amarillo';
  end if;
  if v_fisico = 'verde' and public.falta_respuesta(a, array['movilidad_dentro_casa', 'levantarse_silla', 'equilibrio_de_pie', 'caidas_ultimos_6_meses']) then
    v_fisico := 'amarillo';
  end if;
  if v_funcional = 'verde' and public.falta_respuesta(a, array['avdi_finanzas', 'avdi_compras_organizacion', 'avdi_preparacion_alimentos', 'avdi_telefono', 'avdi_agenda_responsabilidades']) then
    v_funcional := 'amarillo';
  end if;
  if v_nutricional = 'verde' and public.falta_respuesta(a, array['dificultades_alimentacion']) then
    v_nutricional := 'amarillo';
  end if;

  return query select v_cognitivo, v_fisico, v_funcional, v_nutricional;
end;
$function$;

create or replace function public.marcar_cuestionario_revisado()
returns trigger language plpgsql as $$
begin
  if new.answers is distinct from old.answers and coalesce(current_setting('app.suma_respuestas', true), '') <> '1' then
    new.revisado_en := now();
  end if;
  return new;
end;
$$;

-- Con los permisos de quien llama: las políticas de onboarding_answers
-- deciden (la familia principal de esa persona, o el equipo asignado).
create or replace function public.responder_cuestionario(p_patient uuid, p_respuestas jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_answers jsonb;
begin
  if jsonb_typeof(p_respuestas) is distinct from 'object' then
    raise exception 'Respuestas no válidas.' using errcode = '22023';
  end if;
  -- Sumar lo que faltaba no es revisar el cuestionario: la revisión de los
  -- seis meses sigue contando desde la inscripción.
  perform set_config('app.suma_respuestas', '1', true);
  update public.onboarding_answers
  set answers = answers || p_respuestas, updated_at = now()
  where patient_id = p_patient
  returning answers into v_answers;
  if v_answers is null then
    raise exception 'No encontramos el cuestionario de esa persona.' using errcode = '42501';
  end if;
  return v_answers;
end;
$$;
revoke all on function public.responder_cuestionario(uuid, jsonb) from public, anon;
grant execute on function public.responder_cuestionario(uuid, jsonb) to authenticated;

-- Lo ya calculado, con la regla nueva. Sin historial: cambió la regla, no la
-- persona, y el Panel no tiene que avisar «cambió el perfil».
alter table public.clinical_profiles disable trigger cambio_perfil;
update public.clinical_profiles cp set
  cognitivo = t.cognitivo,
  fisico = t.fisico,
  funcional = t.funcional,
  nutricional = t.nutricional
from public.onboarding_answers oa, lateral public.compute_clinical_tiers(oa.answers) t
where oa.patient_id = cp.patient_id
  and (cp.cognitivo, cp.fisico, cp.funcional, cp.nutricional) is distinct from (t.cognitivo, t.fisico, t.funcional, t.nutricional);

alter table public.clinical_profiles enable trigger cambio_perfil;
