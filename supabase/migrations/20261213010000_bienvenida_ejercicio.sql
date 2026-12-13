-- La bienvenida de ejercicio (GER-010) se presenta como las demás tarjetas
-- de bienvenida: «Conocé…» y con duración (video de 37 s + preparar y lo
-- importante ≈ 2 min). Las familias no ven el término «Gerontogimnasia».
update public.media_resources
   set titulo = 'Conocé el ejercicio físico',
       duracion = '2 min'
 where codigo = 'GER-010';

-- Las tareas ya asignadas guardan su propia copia del título.
update public.plan_tasks
   set titulo = 'Conocé el ejercicio físico',
       duracion = coalesce(duracion, '2 min')
 where titulo = 'Introducción Gerontogimnasia';
