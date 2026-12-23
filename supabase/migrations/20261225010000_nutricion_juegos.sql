-- Juegos de nutrición (evaluación de nutrición, 2026-12-23, puntos 13 a 16):
-- en pantalla, como los de cognición, con contenido de comida.
--   PRE-050 Ordená la receta       (ordenar-pasos con recetas)
--   PRE-051 Armá el plato          (clasificar-objetos, paquete «plato»)
--   PRE-052 La feria del sábado    (feria-presupuesto: plata y grupos del plato)
--   PRE-053 Dulce, salado o ácido  (clasificar-objetos, paquete «sabores»)
-- En revisión hasta que la nutricionista los apruebe (estado_clínico).
-- Aplicada con `supabase db query --linked -f` (nunca db push).

insert into public.media_resources (
  codigo, titulo, detalle, modulo, tipo, duracion, duracion_min, duracion_max, frecuencia,
  perfil, actividad, pasos, ayuda, para_cerrar, niveles_cognitivos, extras, estado_clinico, activo, orden
) values
(
  'PRE-050', 'Ordená la receta', 'Un juego en pantalla: poner en orden los pasos de recetas caseras, como el picadillo o la sopa de verduras.', 'nutricion', 'juego_mente', 'De 5 a 10 minutos.', 5, 10, 'De 2 a 3 veces por semana.',
  'Personas que leen con comodidad y pueden tocar la pantalla, solas o con compañía. Les sirve sobre todo a quienes quieren seguir cocinando.',
  'En la pantalla aparecen los pasos de una receta desordenados. Tocalos en el orden en que se hacen y se van acomodando.',
  '["Busquen un lugar cómodo, con buena luz, y tengan el teléfono o la tablet a mano.", "Lean juntos la consigna o toquen «Escuchar la consigna».", "Tocá «Empezar» y tocá los pasos en orden. Si uno va más adelante, se queda en su lugar."]'::jsonb,
  'Si cuesta, cuenten cómo la hacen en casa: «¿Qué es lo primero que hacés?». Después, si quieren, cocínenla juntos.',
  '¡La receta quedó en orden! ¿Y si la preparan juntos esta semana?',
  array['preventivo', 'dcl', 'leve', 'moderada'],
  '{"modo": "interactiva", "tipo": "ordenar-pasos", "version": 1, "nivel": "suave", "ejercicios": 5, "config": {"rutinas": ["receta-agua-pepino", "receta-ensalada-frutas", "receta-sopa-verduras", "receta-picadillo-chayote", "receta-huevos-tomate", "receta-batido-papaya", "gallo-pinto"]}}'::jsonb,
  'en_revision', true, 50
),
(
  'PRE-051', 'Armá el plato', 'Un juego en pantalla: poner cada alimento en su grupo (verduras, proteínas, harinas y frutas), como en un plato completo.', 'nutricion', 'juego_mente', 'De 5 a 10 minutos.', 5, 10, 'De 2 a 3 veces por semana.',
  'Personas que leen con comodidad y pueden tocar la pantalla, solas o con compañía.',
  'En la pantalla aparecen alimentos y canastos con los grupos del plato. Tocá un alimento y después el grupo donde va.',
  '["Busquen un lugar cómodo y tengan el teléfono o la tablet a mano.", "Lean juntos la consigna.", "Tocá «Empezar»: tocá un alimento y después su grupo. Si no era ahí, vuelve solo para intentarlo otra vez."]'::jsonb,
  'Si cuesta, piensen en el almuerzo de hoy: ¿qué tenía de cada grupo? Los frijoles pueden ir en proteínas o en granos.',
  '¡El plato quedó completo! Un plato con un poquito de cada grupo es un plato que alimenta.',
  array['preventivo', 'dcl', 'leve', 'moderada'],
  '{"modo": "interactiva", "tipo": "clasificar-objetos", "version": 1, "nivel": "suave", "ejercicios": 5, "config": {"paquete": "plato"}}'::jsonb,
  'en_revision', true, 51
),
(
  'PRE-052', 'La feria del sábado', 'Un juego en pantalla: con la plata que hay, elegir en la feria una cosa de cada grupo del plato sin pasarse.', 'nutricion', 'juego_mente', 'De 5 a 10 minutos.', 5, 10, 'De 1 a 2 veces por semana.',
  'Personas que leen números con comodidad y pueden tocar la pantalla. Les sirve a quienes todavía hacen las compras o quieren volver a hacerlas.',
  'Arriba aparece la plata que tenés. Elegí una cosa de cada puesto (frutas, verduras, proteínas, harinas) y tocá «Listo». Si se pasa, cambiá algo por algo más barato.',
  '["Busquen un lugar cómodo y tengan el teléfono o la tablet a mano.", "Lean juntos la consigna.", "Tocá «Empezar», elegí una cosa de cada puesto y hacé la cuenta."]'::jsonb,
  'Si cuesta, empiecen por lo más barato de cada puesto. Pueden usar papel y lápiz para sumar.',
  '¡Compra lista! La próxima vez que vayan a la feria, pueden hacer la cuenta juntos.',
  array['preventivo', 'dcl', 'leve'],
  '{"modo": "interactiva", "tipo": "feria-presupuesto", "version": 1, "nivel": "suave", "ejercicios": 5}'::jsonb,
  'en_revision', true, 52
),
(
  'PRE-053', 'Dulce, salado o ácido', 'Un juego en pantalla: ubicar comidas y bebidas según su sabor. Para despertar los sentidos y conversar de lo que le gusta.', 'nutricion', 'juego_mente', 'De 5 a 10 minutos.', 5, 10, 'De 1 a 2 veces por semana.',
  'Personas que leen con comodidad y pueden tocar la pantalla, solas o con compañía.',
  'En la pantalla aparecen comidas y canastos con sabores. Tocá una comida y después su sabor.',
  '["Busquen un lugar cómodo y tengan el teléfono o la tablet a mano.", "Lean juntos la consigna.", "Tocá «Empezar»: tocá una comida y después su sabor."]'::jsonb,
  'Si cuesta, recuerden cómo sabe: «¿El limón es dulce o ácido?». Si pueden, prueben uno de verdad.',
  '¡Todo quedó en su sabor! ¿Cuál es el sabor que más le gusta?',
  array['preventivo', 'dcl', 'leve', 'moderada'],
  '{"modo": "interactiva", "tipo": "clasificar-objetos", "version": 1, "nivel": "suave", "ejercicios": 5, "config": {"paquete": "sabores"}}'::jsonb,
  'en_revision', true, 53
)
on conflict (codigo) do update set
  titulo = excluded.titulo, detalle = excluded.detalle, modulo = excluded.modulo, tipo = excluded.tipo,
  duracion = excluded.duracion, duracion_min = excluded.duracion_min, duracion_max = excluded.duracion_max,
  frecuencia = excluded.frecuencia, perfil = excluded.perfil, actividad = excluded.actividad, pasos = excluded.pasos,
  ayuda = excluded.ayuda, para_cerrar = excluded.para_cerrar, niveles_cognitivos = excluded.niveles_cognitivos,
  extras = excluded.extras, estado_clinico = excluded.estado_clinico, activo = excluded.activo, updated_at = now();
