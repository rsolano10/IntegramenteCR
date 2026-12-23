-- Revisiones del equipo por área (2026-12-23).
-- Antes, quien valoraba un eje veía los cinco ejes sin las respuestas del
-- cuestionario ni criterios, y la coordinación no se enteraba de la
-- respuesta. Ahora:
--   1. Cada pedido guarda su área (tareas_equipo.area).
--   2. Expediente del eje (expediente_eje): solo las respuestas del
--      cuestionario de ese eje (ejes_preguntas, la misma lista que
--      src/lib/expedienteEje.ts), su valor, el color de los ejes que cruzan,
--      lo que pasó en casa con las actividades de esa área, las alertas y
--      las decisiones anteriores. Nunca el cuestionario completo.
--   3. Decisión clara (decidir_valoracion): confirma, propone otro valor
--      (con motivo) o pide verla en persona.
--   4. La respuesta vuelve: vista_en marca lo que la coordinación ya miró;
--      tareas_equipo_lista dice cuántas propuestas quedan por decidir.

-- ─── 1. Columnas ───
alter table public.tareas_equipo
  add column if not exists area text,
  add column if not exists decision jsonb,
  add column if not exists vista_en timestamptz;
update public.tareas_equipo t set area = p.especialidad
  from public.profiles p where p.id = t.asignada_a and t.area is null;

-- ─── 2. Qué preguntas ve cada eje ───
create table if not exists public.ejes_preguntas (
  eje text not null check (eje in ('etapa', 'cognitivo', 'fisico', 'funcional', 'nutricional')),
  pregunta text not null,
  primary key (eje, pregunta)
);
alter table public.ejes_preguntas enable row level security;
revoke all on public.ejes_preguntas from anon, authenticated;
delete from public.ejes_preguntas;
insert into public.ejes_preguntas (eje, pregunta) values
  ('etapa', 'nombre_participante'),
  ('etapa', 'tratamiento_preferido'),
  ('etapa', 'tratamiento_genero'),
  ('etapa', 'rol_respondente'),
  ('etapa', 'edad'),
  ('etapa', 'escolaridad'),
  ('etapa', 'estado_diagnostico_cognitivo'),
  ('etapa', 'diagnostico_cognitivo_informado'),
  ('etapa', 'diagnostico_texto_usuario'),
  ('etapa', 'etapa_demencia_informada'),
  ('etapa', 'otra_clasificacion_demencia'),
  ('etapa', 'tiempo_desde_diagnostico'),
  ('etapa', 'autonomia_reportada_dcl'),
  ('etapa', 'conciencia_diagnostico'),
  ('etapa', 'areas_apoyo_demencia'),
  ('etapa', 'otro_diagnostico_cognitivo'),
  ('etapa', 'relacion_diagnostico_cognicion'),
  ('etapa', 'valoracion_cognitiva_conocida'),
  ('etapa', 'motivo_valoracion_actual'),
  ('etapa', 'etapa_proceso_valoracion'),
  ('etapa', 'motivo_sin_diagnostico'),
  ('etapa', 'objetivo_preventivo'),
  ('etapa', 'cambio_cognitivo_sin_diagnostico'),
  ('etapa', 'profesional_referente'),
  ('etapa', 'estado_valoracion_cognitiva'),
  ('etapa', 'tiempo_evolucion_cognitiva'),
  ('etapa', 'patron_evolucion_cognitiva'),
  ('etapa', 'preocupacion_principal'),
  ('etapa', 'memoria_reciente_funcional'),
  ('etapa', 'repeticion_perdida_hilo'),
  ('etapa', 'atencion_funcional'),
  ('etapa', 'comprension_consignas'),
  ('etapa', 'organizacion_decisiones'),
  ('etapa', 'comunicacion_expresiva'),
  ('cognitivo', 'nombre_participante'),
  ('cognitivo', 'tratamiento_preferido'),
  ('cognitivo', 'tratamiento_genero'),
  ('cognitivo', 'rol_respondente'),
  ('cognitivo', 'escolaridad'),
  ('cognitivo', 'estado_diagnostico_cognitivo'),
  ('cognitivo', 'diagnostico_cognitivo_informado'),
  ('cognitivo', 'etapa_demencia_informada'),
  ('cognitivo', 'memoria_reciente_funcional'),
  ('cognitivo', 'repeticion_perdida_hilo'),
  ('cognitivo', 'atencion_funcional'),
  ('cognitivo', 'comprension_consignas'),
  ('cognitivo', 'organizacion_decisiones'),
  ('cognitivo', 'comunicacion_expresiva'),
  ('cognitivo', 'respuesta_demanda_cognitiva'),
  ('cognitivo', 'cambios_conductuales'),
  ('cognitivo', 'impacto_cambios_conductuales'),
  ('cognitivo', 'riesgo_conductual'),
  ('cognitivo', 'frecuencia_estimulacion_cognitiva'),
  ('cognitivo', 'forma_participacion_cognitiva'),
  ('fisico', 'nombre_participante'),
  ('fisico', 'tratamiento_preferido'),
  ('fisico', 'tratamiento_genero'),
  ('fisico', 'rol_respondente'),
  ('fisico', 'edad'),
  ('fisico', 'antecedentes_medicos'),
  ('fisico', 'eventos_salud_ultimo_anio'),
  ('fisico', 'cambio_agudo_reportado'),
  ('fisico', 'indicadores_cambio_agudo'),
  ('fisico', 'movilidad_dentro_casa'),
  ('fisico', 'movilidad_fuera_casa'),
  ('fisico', 'levantarse_silla'),
  ('fisico', 'equilibrio_de_pie'),
  ('fisico', 'control_postural_sentado'),
  ('fisico', 'movilidad_extremidades'),
  ('fisico', 'caidas_ultimos_6_meses'),
  ('fisico', 'consecuencias_caida'),
  ('fisico', 'valoracion_posterior_caida'),
  ('fisico', 'sintomas_durante_movimiento'),
  ('fisico', 'intensidad_sintomas_movimiento'),
  ('fisico', 'zonas_limitacion_fisica'),
  ('fisico', 'restriccion_profesional_ejercicio'),
  ('fisico', 'movimientos_restringidos'),
  ('fisico', 'restriccion_texto_usuario'),
  ('fisico', 'frecuencia_actividad_fisica'),
  ('fisico', 'duracion_actividad_fisica'),
  ('fisico', 'preferencias_actividad_fisica'),
  ('fisico', 'disposicion_movimiento'),
  ('funcional', 'nombre_participante'),
  ('funcional', 'tratamiento_preferido'),
  ('funcional', 'tratamiento_genero'),
  ('funcional', 'rol_respondente'),
  ('funcional', 'convivencia_actual'),
  ('funcional', 'frecuencia_apoyo'),
  ('funcional', 'organizacion_decisiones'),
  ('funcional', 'avdi_finanzas'),
  ('funcional', 'avdi_compras_organizacion'),
  ('funcional', 'avdi_preparacion_alimentos'),
  ('funcional', 'riesgo_cocina'),
  ('funcional', 'avdi_telefono'),
  ('funcional', 'avdi_agenda_responsabilidades'),
  ('funcional', 'origen_cambio_funcional'),
  ('funcional', 'avdb_bano_aseo'),
  ('funcional', 'avdb_vestido'),
  ('funcional', 'avdb_alimentacion'),
  ('funcional', 'avdb_uso_bano'),
  ('funcional', 'evolucion_dependencia_basica'),
  ('funcional', 'estructura_rutina_diaria'),
  ('funcional', 'participacion_actividades_cotidianas'),
  ('nutricional', 'nombre_participante'),
  ('nutricional', 'tratamiento_preferido'),
  ('nutricional', 'tratamiento_genero'),
  ('nutricional', 'rol_respondente'),
  ('nutricional', 'antecedentes_medicos'),
  ('nutricional', 'avdb_alimentacion'),
  ('nutricional', 'regularidad_alimentacion'),
  ('nutricional', 'cambio_apetito'),
  ('nutricional', 'perdida_peso_no_intencional'),
  ('nutricional', 'valoracion_perdida_peso'),
  ('nutricional', 'patron_hidratacion'),
  ('nutricional', 'posibles_signos_baja_hidratacion'),
  ('nutricional', 'indicaciones_alimentarias'),
  ('nutricional', 'otra_indicacion_alimentaria'),
  ('nutricional', 'dificultades_alimentacion'),
  ('nutricional', 'origen_dificultad_masticacion'),
  ('nutricional', 'valoracion_deglucion'),
  ('nutricional', 'apoyo_durante_alimentacion'),
  ('nutricional', 'responsable_preparacion_alimentos'),
  ('nutricional', 'variedad_alimentaria'),
  ('nutricional', 'preferencias_alimentarias'),
  ('nutricional', 'preferencias_alimentarias_otra');

-- ─── 3. Crear un pedido: con área (por defecto, la de quien revisa) ───
drop function if exists public.crear_tarea_equipo(text, text, text, uuid, uuid, uuid, uuid, date, text);
create or replace function public.crear_tarea_equipo(
  p_tipo text, p_titulo text, p_detalle text, p_asignada_a uuid,
  p_patient uuid default null, p_plan uuid default null, p_plantilla uuid default null, p_vence date default null, p_eje text default null,
  p_area text default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare t public.tareas_equipo; v_area text; v_existente uuid;
begin
  if not public.is_profesional() then raise exception 'Solo la clínica o la coordinación.' using errcode = '42501'; end if;
  select coalesce(nullif(btrim(coalesce(p_area, '')), ''), especialidad) into v_area
    from public.profiles where id = p_asignada_a and role in ('equipo', 'profesional') and is_active;
  if not found then raise exception 'Elegí a alguien del equipo clínico.'; end if;
  if p_tipo in ('revisar_borrador', 'armar_semana', 'valorar_paciente', 'revisar_paciente', 'revisar_semana', 'sesion_movimiento') and p_patient is null then
    raise exception 'Elegí el paciente.';
  end if;
  if p_tipo = 'valorar_paciente' and p_eje is null then raise exception 'Elegí qué eje valorar.'; end if;
  -- El mismo pedido abierto a la misma persona: no se duplica.
  select id into v_existente from public.tareas_equipo
   where tipo = p_tipo and asignada_a = p_asignada_a and estado in ('pendiente', 'en_curso') and not archivada
     and patient_id is not distinct from p_patient and plan_id is not distinct from p_plan and plantilla_id is not distinct from p_plantilla
     and eje is not distinct from (case when p_tipo = 'valorar_paciente' then p_eje end)
   limit 1;
  if v_existente is not null then return v_existente; end if;
  insert into public.tareas_equipo (tipo, titulo, detalle, patient_id, plan_id, plantilla_id, asignada_a, creada_por, vence, eje, area)
  values (p_tipo, btrim(p_titulo), nullif(btrim(coalesce(p_detalle, '')), ''), p_patient, p_plan, p_plantilla, p_asignada_a, auth.uid(), p_vence,
          case when p_tipo = 'valorar_paciente' then p_eje end, v_area)
  returning * into t;
  update public.tareas_equipo set huella = public.huella_tarea(t) where id = t.id;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (p_patient, 'tarea_equipo', 'crear:' || t.id, auth.uid());
  return t.id;
end;
$$;
revoke execute on function public.crear_tarea_equipo(text, text, text, uuid, uuid, uuid, uuid, date, text, text) from public, anon;
grant execute on function public.crear_tarea_equipo(text, text, text, uuid, uuid, uuid, uuid, date, text, text) to authenticated;

-- ─── 4. Expediente del eje ───
create or replace function public.expediente_eje(p_tarea uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t public.tareas_equipo;
  v_eje text;
  v_mods text[];
  v_cruce text[];
begin
  select * into t from public.tareas_equipo where id = p_tarea;
  if t.id is null or not (public.is_profesional() or t.asignada_a = auth.uid()) then raise exception 'Sin acceso.' using errcode = '42501'; end if;
  if t.patient_id is null or t.eje is null then raise exception 'Esta tarea no es sobre un eje.'; end if;
  v_eje := t.eje;
  v_mods := case v_eje
    when 'fisico' then array['gerontogimnasia', 'movimiento']
    when 'nutricional' then array['nutricion']
    when 'funcional' then array['sentidos', 'musica']
    when 'cognitivo' then array['cognicion', 'reminiscencia', 'musica', 'sentidos']
    else array['cognicion', 'reminiscencia'] end;
  v_cruce := case v_eje
    when 'etapa' then array['cognitivo']
    when 'cognitivo' then array['fisico']
    when 'fisico' then array['cognitivo']
    when 'funcional' then array['cognitivo', 'fisico']
    else array['funcional'] end;
  return jsonb_build_object(
    'eje', v_eje,
    'persona', (select jsonb_build_object('nombre', p.nombre, 'edad', p.edad) from public.patients p where p.id = t.patient_id),
    'valor', case when v_eje = 'etapa' then
        (select jsonb_build_object('derivadas', to_jsonb(public.etapas_cognitivas(p.id)), 'ajuste', p.etapa_cognitiva_override) from public.patients p where p.id = t.patient_id)
      else jsonb_build_object(
        'motor', (select to_jsonb(cp) ->> v_eje from public.clinical_profiles cp where cp.patient_id = t.patient_id),
        'ajuste', (select to_jsonb(p) ->> ('tier_override_' || v_eje) from public.patients p where p.id = t.patient_id)) end,
    'respuestas', coalesce((
      select jsonb_object_agg(e.key, e.value)
      from public.onboarding_answers oa cross join lateral jsonb_each(oa.answers) e
      where oa.patient_id = t.patient_id and e.key in (select q.pregunta from public.ejes_preguntas q where q.eje = v_eje)), '{}'::jsonb),
    'respondido_en', (select oa.updated_at from public.onboarding_answers oa where oa.patient_id = t.patient_id),
    'cruce', (select jsonb_object_agg(c, public.valor_eje(t.patient_id, c)) from unnest(v_cruce) c),
    'actividades', (
      select jsonb_build_object(
        'total', count(*),
        'hechas', count(*) filter (where pt.estado::text = 'realizado'),
        'parcial', count(*) filter (where pt.estado::text = 'parcial'),
        'no', count(*) filter (where pt.estado::text = 'no'),
        'dificiles', count(*) filter (where pt.dificultad_percibida = 'dificil'),
        'comentarios', coalesce((
          select jsonb_agg(c) from (
            select jsonb_build_object('titulo', x.titulo, 'comentario', x.comentario, 'fecha', x.registrado_en) c
            from public.plan_tasks x join public.plans y on y.id = x.plan_id join public.media_resources z on z.id = x.media_resource_id
            where y.patient_id = t.patient_id and y.publish_at > now() - interval '28 days' and z.modulo::text = any(v_mods)
              and nullif(btrim(coalesce(x.comentario, '')), '') is not null
            order by x.registrado_en desc nulls last limit 5) s), '[]'::jsonb))
      from public.plan_tasks pt join public.plans pl on pl.id = pt.plan_id join public.media_resources mr on mr.id = pt.media_resource_id
      where pl.patient_id = t.patient_id and pl.status::text = 'published' and pl.publish_at > now() - interval '28 days'
        and pl.publish_at <= now() and mr.modulo::text = any(v_mods)),
    'movimiento', case when v_eje = 'fisico' then (
      select jsonb_build_object('sesiones', count(*), 'casa', count(*) filter (where s.lugar = 'casa'), 'consultorio', count(*) filter (where s.lugar = 'consultorio'),
        'ultima', max(coalesce(s.fin, s.inicio)))
      from public.sesiones_movimiento s where s.patient_id = t.patient_id and s.created_at > now() - interval '90 days') end,
    'alertas', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', a.tipo, 'fecha', a.created_at) order by a.created_at desc)
      from public.alertas_riesgo a where a.patient_id = t.patient_id and a.created_at > now() - interval '180 days'), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(h) from (
        select jsonb_build_object('clase', i.clase, 'valor', i.cambio ->> 'valor', 'texto', i.texto, 'estado', i.estado,
          'autor', pr.nombre, 'area', i.autor_area, 'fecha', i.created_at) h
        from public.revision_items i left join public.profiles pr on pr.id = i.autor_id
        where i.objeto = 'valoracion' and i.objeto_id = t.patient_id and i.eje = v_eje and i.tarea_id is distinct from t.id
        order by i.created_at desc limit 5) s), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.expediente_eje(uuid) from public, anon;
grant execute on function public.expediente_eje(uuid) to authenticated;

-- ─── 5. La decisión de quien valora ───
create or replace function public.decidir_valoracion(
  p_tarea uuid, p_decision text, p_valor text default null, p_motivo text default null, p_respaldo text[] default '{}'
)
returns void
language plpgsql security definer set search_path = public as $$
declare t public.tareas_equipo; v_actual text; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  select * into t from public.tareas_equipo where id = p_tarea for update;
  if t.id is null or not (t.asignada_a = auth.uid() or public.is_profesional()) then raise exception 'No es tu tarea.' using errcode = '42501'; end if;
  if t.tipo <> 'valorar_paciente' or t.eje is null or t.patient_id is null then raise exception 'Esta tarea no es de valoración.'; end if;
  if t.estado not in ('pendiente', 'en_curso') then raise exception 'Esta valoración ya se respondió.'; end if;
  if p_decision not in ('confirma', 'cambia', 'presencial') then raise exception 'Decisión inválida.'; end if;
  v_actual := public.valor_eje(t.patient_id, t.eje);
  if p_decision = 'cambia' then
    if p_valor is null then raise exception 'Elegí el valor que proponés.'; end if;
    if t.eje = 'etapa' and p_valor not in ('preventivo', 'dcl', 'leve', 'moderada', 'avanzada') then raise exception 'Etapa inválida.'; end if;
    if t.eje <> 'etapa' and p_valor not in ('verde', 'amarillo', 'rojo') then raise exception 'Color inválido.'; end if;
    if p_valor = v_actual then raise exception 'Es el mismo valor que tiene hoy: elegí «Confirmo».'; end if;
    if v_motivo is null then raise exception 'Contá por qué proponés el cambio.'; end if;
    insert into public.revision_items (tarea_id, objeto, objeto_id, patient_id, eje, clase, ancla, cambio, texto, autor_id, autor_area)
    values (t.id, 'valoracion', t.patient_id, t.patient_id, t.eje, 'sugerencia', jsonb_build_object('tipo', 'eje', 'eje', t.eje),
            jsonb_build_object('op', 'valor', 'eje', t.eje, 'valor', p_valor), v_motivo, auth.uid(),
            (select especialidad from public.profiles where id = auth.uid()));
  end if;
  if p_decision = 'presencial' and v_motivo is null then raise exception 'Contá qué necesitás ver en persona.'; end if;
  update public.tareas_equipo set
    estado = 'resuelta',
    resultado = case p_decision when 'confirma' then 'aprobado' when 'cambia' then 'con_cambios' else 'comentario' end,
    respuesta = v_motivo,
    decision = jsonb_build_object('tipo', p_decision, 'valor', p_valor, 'actual', v_actual, 'respaldo', to_jsonb(coalesce(p_respaldo, '{}'::text[]))),
    resuelta_en = now(),
    huella_aprobada = case when p_decision = 'confirma' then public.huella_tarea(t) else huella_aprobada end,
    vista_en = null,
    updated_at = now()
  where id = t.id;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (t.patient_id, 'tarea_equipo', 'valorar:' || p_decision || ':' || t.id, auth.uid());
end;
$$;
revoke execute on function public.decidir_valoracion(uuid, text, text, text, text[]) from public, anon;
grant execute on function public.decidir_valoracion(uuid, text, text, text, text[]) to authenticated;

-- ─── 6. Responder (resto de las tareas): una respuesta nueva vuelve a estar sin ver ───
create or replace function public.responder_tarea_equipo(p_id uuid, p_estado text, p_resultado text default null, p_respuesta text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare t public.tareas_equipo; v_huella text;
begin
  select * into t from public.tareas_equipo where id = p_id;
  if t.id is null then raise exception 'Tarea inexistente.'; end if;
  if not (public.is_profesional() or t.asignada_a = auth.uid()) then raise exception 'No es tu tarea.' using errcode = '42501'; end if;
  if p_estado = 'cancelada' and not public.is_profesional() then raise exception 'Solo la coordinación cancela tareas.' using errcode = '42501'; end if;
  if p_estado not in ('pendiente', 'en_curso', 'resuelta', 'cancelada') then raise exception 'Estado inválido.'; end if;
  v_huella := public.huella_tarea(t);
  update public.tareas_equipo set
    estado = p_estado,
    resultado = case when p_estado = 'resuelta' then coalesce(p_resultado, 'comentario') else resultado end,
    respuesta = coalesce(nullif(btrim(coalesce(p_respuesta, '')), ''), respuesta),
    resuelta_en = case when p_estado = 'resuelta' then now() else null end,
    huella_aprobada = case when p_estado = 'resuelta' and p_resultado = 'aprobado' then v_huella else huella_aprobada end,
    vista_en = case when p_estado = 'resuelta' and not public.is_profesional() then null else vista_en end,
    updated_at = now()
  where id = p_id;
  if p_estado = 'resuelta' and p_resultado = 'aprobado' and t.plantilla_id is not null and t.tipo = 'revisar_plantilla' then
    update public.plantillas_semana set revisada_por = t.asignada_a, revisada_en = now(), huella_revisada = v_huella where id = t.plantilla_id;
  end if;
  insert into public.audit_log (patient_id, entidad, accion, autor_id) values (t.patient_id, 'tarea_equipo', p_estado || ':' || p_id, auth.uid());
end;
$$;

-- La coordinación ya miró estas respuestas.
create or replace function public.marcar_tareas_vistas(p_ids uuid[])
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_profesional() then raise exception 'Solo la coordinación.' using errcode = '42501'; end if;
  update public.tareas_equipo set vista_en = now() where id = any(p_ids) and estado = 'resuelta' and vista_en is null;
end;
$$;
revoke execute on function public.marcar_tareas_vistas(uuid[]) from public, anon;
grant execute on function public.marcar_tareas_vistas(uuid[]) to authenticated;

-- ─── 7. La lista, con área, decisión y lo que queda por decidir ───
drop function if exists public.tareas_equipo_lista();
create function public.tareas_equipo_lista()
returns table (
  id uuid, tipo text, titulo text, detalle text, estado text, resultado text, respuesta text, vence date,
  created_at timestamptz, resuelta_en timestamptz,
  patient_id uuid, paciente text, plan_id uuid, plan_inicio timestamptz, plantilla_id uuid, plantilla text,
  asignada_a uuid, asignada_nombre text, asignada_area text, creada_por_nombre text, eje text, archivada boolean, aportes integer,
  area text, decision jsonb, vista_en timestamptz, por_decidir integer
)
language sql stable security definer set search_path = public as $$
  select t.id, t.tipo, t.titulo, t.detalle, t.estado, t.resultado, t.respuesta, t.vence, t.created_at, t.resuelta_en,
    t.patient_id, pt.nombre, t.plan_id, pl.publish_at, t.plantilla_id, ps.nombre,
    t.asignada_a, a.nombre, a.especialidad, c.nombre, t.eje, t.archivada,
    (select count(*)::int from public.revision_items i where i.tarea_id = t.id or (i.autor_id = t.asignada_a
       and i.objeto = (public.objeto_de_tarea(t)).objeto and i.objeto_id = (public.objeto_de_tarea(t)).objeto_id and i.created_at >= t.created_at)),
    coalesce(t.area, a.especialidad), t.decision, t.vista_en,
    (select count(*)::int from public.revision_items i where i.estado = 'abierta' and (i.tarea_id = t.id or (i.autor_id = t.asignada_a
       and i.objeto = (public.objeto_de_tarea(t)).objeto and i.objeto_id = (public.objeto_de_tarea(t)).objeto_id and i.created_at >= t.created_at)))
  from public.tareas_equipo t
  left join public.patients pt on pt.id = t.patient_id
  left join public.plans pl on pl.id = t.plan_id
  left join public.plantillas_semana ps on ps.id = t.plantilla_id
  join public.profiles a on a.id = t.asignada_a
  left join public.profiles c on c.id = t.creada_por
  where public.is_profesional() or t.asignada_a = auth.uid()
  order by (t.estado in ('pendiente', 'en_curso')) desc, t.vence nulls last, t.created_at desc;
$$;
revoke execute on function public.tareas_equipo_lista() from public, anon;
grant execute on function public.tareas_equipo_lista() to authenticated;

-- ─── 9. Lo que ya estaba respondido cuenta como visto ───
-- (para que «Para decidir» arranque con lo nuevo y lo que sigue abierto).
update public.tareas_equipo set vista_en = now()
 where estado = 'resuelta' and vista_en is null
   and (resultado = 'aprobado' or resuelta_en < now() - interval '3 days');
