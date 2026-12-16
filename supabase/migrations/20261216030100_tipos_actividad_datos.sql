-- Clasificación de cada recurso (ver business/TIPOS_DE_ACTIVIDAD.md).
create or replace function public.tipo_de_recurso(p_modulo public.resource_modulo, p_extras jsonb)
returns public.task_tipo
language sql immutable as $$
  select (case
    when p_extras->>'modo' in ('interactiva', 'clasificar') then 'juego_mente'
    when p_extras->>'modo' = 'movimiento' then 'juego_movimiento'
    when p_modulo = 'bienvenida' then 'conocer'
    when p_modulo in ('gerontogimnasia', 'movimiento') then 'ejercicio'
    when p_modulo = 'nutricion' then 'habito'
    else 'paso_a_paso'
  end)::public.task_tipo;
$$;

update public.media_resources set tipo = public.tipo_de_recurso(modulo, extras)
where tipo is distinct from public.tipo_de_recurso(modulo, extras);

-- Las tareas ya asignadas toman el tipo de su recurso.
update public.plan_tasks t set tipo = mr.tipo
from public.media_resources mr
where mr.id = t.media_resource_id and t.tipo is distinct from mr.tipo;

-- Las tareas sin recurso (escritas a mano por el equipo).
update public.plan_tasks set tipo = 'conocer' where media_resource_id is null and tipo = 'video';
update public.plan_tasks set tipo = 'paso_a_paso' where media_resource_id is null and tipo in ('actividad', 'estrategia', 'neuroproteccion');
