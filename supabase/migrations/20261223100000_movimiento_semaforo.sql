-- Colores del semáforo (GER-035): variante del motor de Simón dice tipo
-- Stroop. Aparece una palabra de color (VERDE, ROJO, AMARILLO) escrita en un
-- color; se responde al color de las letras: verde, brazo derecho; rojo,
-- brazo izquierdo; amarillo, los dos. En retador, a mitad del juego vale lo
-- que dice la palabra. En la Biblioteca en revisión clínica y, como los demás
-- juegos con cámara, para casa solo después de una sesión en el consultorio
-- marcada «apta para casa» (requiereConsultorio).

with nuevos (codigo, titulo, detalle, duracion, duracion_min, duracion_max, actividad, pasos, ayuda, para_cerrar, ten_en_cuenta, orden, extras) as (
  values
  (
    $c$GER-035$c$,
    $c$Colores del semáforo$c$,
    $c$Un juego con Clara y la cámara: aparece una palabra de color y movés los brazos según el color de las letras.$c$,
    $c$De 5 a 10 minutos.$c$, 5, 10,
    $c$En la pantalla aparece una palabra: VERDE, ROJO o AMARILLO. A veces la palabra no coincide con su color. Lo que vale es el color de las letras, no lo que dice.
• Verde: levantás el brazo derecho. Rojo: el brazo izquierdo. Amarillo: los dos brazos.
• Solo movimientos de brazos, en la silla y con los pies apoyados en el piso.
• Si algo duele o marea, pará.$c$,
    $c$["Sentate en una silla firme, sin ruedas, con los pies apoyados en el piso.", "Apoyá el teléfono acostado a la altura del pecho, a 2 o 3 pasos, o usá una tablet o compu, con el volumen alto.", "Mirá la guía de colores: verde, brazo derecho; rojo, brazo izquierdo; amarillo, los dos.", "Al terminar, contá cómo les fue."]$c$::jsonb,
    $c$Si la cámara no los ve bien o prefieren no usarla, pueden jugar sin cámara: aparece la palabra, se hace el movimiento y tocan «Listo». Si cuesta, vayan sin apuro: equivocarse con una palabra que no coincide es parte del juego.$c$,
    $c$¡Terminamos los colores del semáforo! Qué buena atención.$c$,
    $c$En la silla: solo se mueven los brazos. La cámara solo mira los movimientos; no se graba nada y la imagen no sale del dispositivo. Si algo duele, marea o cansa, paren y descansen.$c$,
    35,
    $c${"modo": "movimiento", "tipo": "semaforo", "version": 1, "nivel": "suave", "rondas": 8, "requiereConsultorio": true}$c$::jsonb
  )
)
insert into public.media_resources (
  codigo, titulo, detalle, modulo, tipo, media_kind, duracion, duracion_min, duracion_max, frecuencia, materiales,
  actividad, pasos, ayuda, para_cerrar, ten_en_cuenta, niveles_cognitivos, niveles_motores,
  permite_doble_tarea, requiere_plan_individual, estado_clinico, orden, activo, extras
)
select codigo, titulo, detalle, $c$gerontogimnasia$c$::resource_modulo, $c$juego_movimiento$c$::task_tipo, null,
  duracion, duracion_min, duracion_max, $c$De 2 a 3 veces por semana.$c$,
  $c$Una silla firme, sin ruedas.
Un teléfono, tablet o compu con cámara.
Un lugar con buena luz.$c$,
  actividad, pasos, ayuda, para_cerrar, ten_en_cuenta,
  array[$c$preventivo$c$, $c$dcl$c$, $c$leve$c$]::text[],
  array[$c$verde$c$, $c$amarillo$c$]::text[],
  true, true, $c$en_revision$c$, orden, true, extras
from nuevos
on conflict (codigo) do update set titulo = excluded.titulo, detalle = excluded.detalle, modulo = excluded.modulo, tipo = excluded.tipo, media_kind = excluded.media_kind,
  duracion = excluded.duracion, duracion_min = excluded.duracion_min, duracion_max = excluded.duracion_max, frecuencia = excluded.frecuencia, materiales = excluded.materiales,
  actividad = excluded.actividad, pasos = excluded.pasos, ayuda = excluded.ayuda, para_cerrar = excluded.para_cerrar, ten_en_cuenta = excluded.ten_en_cuenta,
  niveles_cognitivos = excluded.niveles_cognitivos, niveles_motores = excluded.niveles_motores, permite_doble_tarea = excluded.permite_doble_tarea,
  requiere_plan_individual = excluded.requiere_plan_individual, estado_clinico = excluded.estado_clinico, orden = excluded.orden, extras = excluded.extras, updated_at = now();

insert into public.media_resources_interno (resource_id, objetivo, areas_trabajo, fuente, pendientes)
select r.id,
  $c$- Tipo: doble tarea cognitivo-motora sentada, con cámara (MediaPipe en el dispositivo).
- Motores: elevación de brazos (uno, el otro, los dos).
- Cognitivos: atención selectiva e inhibición de la lectura automática (efecto Stroop); en retador, flexibilidad mental (cambio de regla del color a la palabra).$c$,
  array[$c$Atención selectiva$c$, $c$Control inhibitorio$c$, $c$Movilidad de brazos$c$]::text[],
  $c$Prioridades de gerontogimnasia con tecnología (P1-10, variantes cognitivas).$c$,
  $c$Pendientes de la clínica:
- Palabras que no coinciden con su color: 25 % en suave, 50 % en medio y retador. A validar.
- En retador, desde la mitad del juego vale lo que dice la palabra.
- Colores con forma (verde círculo, rojo cuadrado, amarillo triángulo) para quien no distingue bien los colores. Validar con personas con daltonismo o baja visión.
- Frases de Clara nuevas: audio de ElevenLabs generado.$c$
from public.media_resources r where r.codigo = $c$GER-035$c$
on conflict (resource_id) do update set objetivo = excluded.objetivo, areas_trabajo = excluded.areas_trabajo, fuente = excluded.fuente, pendientes = excluded.pendientes, updated_at = now();
