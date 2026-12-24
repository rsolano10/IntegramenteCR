-- La página de cada plato del menú: Clara escribe los pasos a partir de lo
-- que aprobó la nutricionista, y se guardan en recetas_ia.
--   menu_opcion: el plato del menú (null: una idea que pidió la familia).
--   huella: plato + indicaciones; si algo cambia, se escribe de nuevo.
-- No se suman a los pendientes: el plato ya lo aprobó la nutricionista, que
-- igual los ve y los puede corregir en la ficha.
alter table public.recetas_ia add column if not exists menu_opcion text check (menu_opcion is null or length(menu_opcion) <= 300);
alter table public.recetas_ia add column if not exists huella text;
create index if not exists recetas_ia_huella on public.recetas_ia (patient_id, huella, created_at desc) where huella is not null;

do $m$
declare d text := pg_get_functiondef('public.pendientes_nutricion()'::regprocedure);
begin
  if position('r.menu_opcion is null' in d) = 0 then
    if position('where r.estado = ''mostrada'' and r.revisada_en is null' in d) = 0 then raise exception 'pendientes_nutricion cambió: revisar.'; end if;
    execute replace(d, 'where r.estado = ''mostrada'' and r.revisada_en is null', 'where r.menu_opcion is null and r.estado = ''mostrada'' and r.revisada_en is null');
  end if;
end;
$m$;
