-- tareas_equipo.area (20261223200000) chocaba con el alias «area» de
-- estado_revision (select t.*, … as area): «column reference "area" is
-- ambiguous» al abrir cualquier revisión. Ahora el alias es area_revisor y
-- usa el área de la tarea (o la especialidad de quien revisa).
CREATE OR REPLACE FUNCTION public.estado_revision(p_objeto text, p_id uuid, p_eje text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_abiertas int;
  v_tareas jsonb;
  v_pend boolean;
  v_ok int;
  v_viejas int;
  v_estado text;
begin
  if not public.puede_revisar(p_objeto, p_id) then return null; end if;
  select count(*) into v_abiertas from public.revision_items i
   where i.objeto = p_objeto and i.objeto_id = p_id and i.clase = 'sugerencia' and i.estado = 'abierta'
     and (p_eje is null or i.eje = p_eje);

  with ts as (
    select t.*, a.nombre as revisor, coalesce(t.area, a.especialidad) as area_revisor,
      (t.estado = 'resuelta' and t.resultado = 'aprobado') as aprobada,
      (t.estado = 'resuelta' and t.resultado = 'aprobado' and t.huella_aprobada is distinct from public.huella_tarea(t)) as vieja
    from public.tareas_equipo t join public.profiles a on a.id = t.asignada_a
    where not t.archivada and t.estado <> 'cancelada'
      and (public.objeto_de_tarea(t)).objeto = p_objeto and (public.objeto_de_tarea(t)).objeto_id = p_id
      and (p_eje is null or t.eje = p_eje or t.eje is null)
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'revisor', revisor, 'area', area_revisor, 'estado', estado, 'resultado', resultado,
           'eje', eje, 'vence', vence, 'resuelta_en', resuelta_en, 'desactualizada', vieja) order by created_at), '[]'::jsonb),
         bool_or(estado in ('pendiente', 'en_curso')),
         count(*) filter (where aprobada and not vieja),
         count(*) filter (where vieja)
    into v_tareas, v_pend, v_ok, v_viejas
  from ts;

  v_estado := case
    when v_abiertas > 0 then 'sugerencias'
    when coalesce(v_pend, false) then 'en_revision'
    when v_ok > 0 then 'revisada'
    when v_viejas > 0 then 'desactualizada'
    else 'sin_revisar' end;
  return jsonb_build_object('estado', v_estado, 'abiertas', v_abiertas, 'tareas', v_tareas);
end;
$function$;
