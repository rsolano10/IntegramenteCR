-- Test: los datos de movimiento del consultorio solo los ve el equipo con
-- permiso (business/GERONTOGIMNASIA_POC_SIMON_DICE.md §3 y §8). Todo queda
-- dentro de una transacción que se revierte: no deja datos.
-- Correr: supabase db query --linked -f scripts/tests/movimiento-rls.sql
-- Resultado esperado: una fila por caso con ok = true.
begin;

-- Datos de prueba (como servicio): una persona con familiar, una calibración
-- y una sesión creadas por una cuenta de la clínica.
create temp table _c on commit drop as
select
  (select pl.patient_id from public.patient_links pl where pl.relation = 'familiar_admin' limit 1) as paciente,
  (select pl.profile_id from public.patient_links pl where pl.relation = 'familiar_admin' limit 1) as familiar,
  (select id from public.profiles where role = 'profesional' and is_active limit 1) as clinica,
  (select id from public.profiles where role = 'referidor' and is_active limit 1) as referidor,
  (select id from public.profiles where role = 'equipo' and is_active limit 1) as equipo;
grant select on _c to authenticated;

insert into public.movimiento_baselines (patient_id, version, valores, creado_por)
select paciente, 999, '{"kneeLift": {"right": 0.3, "left": 0.28}, "anchoHombros": 0.2}', clinica from _c;
insert into public.sesiones_movimiento (id, patient_id, actividad, actividad_version, ajustes, creada_por, inicio, apta_para_casa)
select gen_random_uuid(), paciente, 'simon-dice', 1, '{}', clinica, now(), 'si' from _c;
-- Cuenta equipo en un área de movimiento, todavía sin tarea.
update public.profiles set especialidad = 'Gerontogimnasia' where id = (select equipo from _c);

create temp table _r (caso text, ok boolean, detalle text) on commit drop;
grant insert, select on _r to authenticated;

create or replace function pg_temp.como(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p::text, true);
end;
$$;

-- Familiar: no lee sesiones ni calibraciones; solo la meta de rodillas.
select pg_temp.como(familiar) from _c;
set local role authenticated;
insert into _r select 'familiar no lee sesiones', count(*) = 0, count(*)::text from public.sesiones_movimiento;
insert into _r select 'familiar no lee calibraciones', count(*) = 0, count(*)::text from public.movimiento_baselines;
insert into _r select 'familiar lee solo la meta de rodillas', public.baseline_rodillas((select paciente from _c)) ? 'right'
  and not (public.baseline_rodillas((select paciente from _c)) ? 'anchoHombros'), coalesce(public.baseline_rodillas((select paciente from _c))::text, 'null');
insert into _r select 'familiar sin última sesión', public.ultima_sesion_movimiento((select paciente from _c)) is null, '';
reset role;

-- Referidor: nada.
select pg_temp.como(referidor) from _c where referidor is not null;
set local role authenticated;
insert into _r select 'referidor no lee sesiones', count(*) = 0, count(*)::text from public.sesiones_movimiento;
insert into _r select 'referidor sin rodillas', public.baseline_rodillas((select paciente from _c)) is null, '';
reset role;

-- Equipo sin tarea: no lee ni escribe.
select pg_temp.como(equipo) from _c;
set local role authenticated;
insert into _r select 'equipo sin tarea no lee', count(*) = 0, count(*)::text from public.sesiones_movimiento;
do $$
begin
  perform public.guardar_sesion_movimiento(jsonb_build_object('id', gen_random_uuid(), 'patient_id', (select paciente from _c), 'inicio', now()));
  insert into _r values ('equipo sin tarea no escribe', false, 'guardó');
exception when insufficient_privilege then
  insert into _r values ('equipo sin tarea no escribe', true, sqlerrm);
end;
$$;
-- …ni se da el permiso cambiando su especialidad.
do $$
begin
  update public.profiles set especialidad = 'Fisioterapia' where id = (select equipo from _c);
  insert into _r values ('equipo no cambia su especialidad', false, 'cambió');
exception when insufficient_privilege then
  insert into _r values ('equipo no cambia su especialidad', true, sqlerrm);
end;
$$;
reset role;

-- Equipo de gerontogimnasia con tarea sesion_movimiento: lee y escribe.
insert into public.tareas_equipo (tipo, titulo, patient_id, asignada_a, estado)
select 'sesion_movimiento', 'Sesiones de movimiento', paciente, equipo, 'en_curso' from _c;
select pg_temp.como(equipo) from _c;
set local role authenticated;
insert into _r select 'equipo con tarea lee', count(*) >= 1, count(*)::text from public.sesiones_movimiento where patient_id = (select paciente from _c);
insert into _r select 'equipo con tarea escribe', public.guardar_sesion_movimiento(jsonb_build_object('id', gen_random_uuid(), 'patient_id', (select paciente from _c), 'inicio', now(), 'rondas', '[]'::jsonb)) is not null, '';
reset role;

-- Clínica: ve todo.
select pg_temp.como(clinica) from _c;
set local role authenticated;
insert into _r select 'clínica lee', count(*) >= 2, count(*)::text from public.sesiones_movimiento where patient_id = (select paciente from _c);
insert into _r select 'clínica ve la última sesión', public.ultima_sesion_movimiento((select paciente from _c)) ? 'id', coalesce(public.ultima_sesion_movimiento((select paciente from _c))::text, '');
reset role;

select caso, ok, detalle from _r;

rollback;
