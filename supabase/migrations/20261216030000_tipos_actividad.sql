-- Tipos de actividad: cómo se hace (el módulo dice qué entrena). La familia
-- los ve. Los valores viejos (video, actividad, estrategia, neuroproteccion)
-- quedan en el enum (no se pueden quitar sin rehacerlo) pero ya no se usan.
alter type public.task_tipo add value if not exists 'paso_a_paso';
alter type public.task_tipo add value if not exists 'ejercicio';
alter type public.task_tipo add value if not exists 'juego_mente';
alter type public.task_tipo add value if not exists 'juego_movimiento';
alter type public.task_tipo add value if not exists 'habito';
alter type public.task_tipo add value if not exists 'conocer';
