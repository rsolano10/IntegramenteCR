-- Simón dice con cámara (GER-031) como recurso de la Biblioteca
-- (business/GERONTOGIMNASIA_POC_SIMON_DICE.md §9.1). En revisión clínica:
-- se asigna para casa solo después de una sesión en el consultorio marcada
-- «apta para casa». El último código GER era GER-030.
insert into public.media_resources (
  codigo, titulo, detalle, modulo, tipo, media_kind, duracion, duracion_min, duracion_max, frecuencia, materiales,
  actividad, pasos, ayuda, para_cerrar, ten_en_cuenta, niveles_cognitivos, niveles_motores,
  permite_doble_tarea, requiere_plan_individual, estado_clinico, orden, activo, extras
) values (
  $c$GER-031$c$,
  $c$Simón dice$c$,
  $c$Un juego con Clara y la cámara: hacé el movimiento solo si Simón lo dice.$c$,
  $c$gerontogimnasia$c$::resource_modulo,
  $c$actividad$c$::task_tipo,
  null,
  $c$De 5 a 10 minutos.$c$, 5, 10,
  $c$De 2 a 3 veces por semana.$c$,
  $c$Una silla firme, sin ruedas.
Un teléfono, tablet o compu con cámara.
Un lugar con buena luz.$c$,
  $c$Clara gira una ruleta y dice un movimiento. Si empieza con «Simón dice», lo hacés; si no lo dice, te quedás quieto.
• Siempre sentado, con los pies apoyados en el piso.
• Con calma: no hay apuro y no se cuentan puntos.
• Si algo duele o marea, pará.$c$,
  $c$["Sentate en una silla firme, sin ruedas, con los pies apoyados en el piso.", "Apoyá el teléfono acostado a la altura del pecho, a 2 o 3 pasos, o usá una tablet o compu.", "Escuchá a Clara: hacé el movimiento solo si dice «Simón dice».", "Al terminar, contá cómo les fue."]$c$::jsonb,
  $c$Si la cámara no los ve bien o prefieren no usarla, pueden jugar sin cámara: Clara dice cada orden y tocan «Listo». También pueden tocar «Escuchar otra vez» o «Pasar a la siguiente» cuando quieran.$c$,
  $c$¡Terminamos! Gracias por jugar con Clara.$c$,
  $c$Siempre sentado: ningún movimiento pide pararse ni girar fuerte. La cámara solo mira los movimientos; no se graba nada y la imagen no sale del dispositivo. Si algo duele, marea o cansa, paren y descansen.$c$,
  array[$c$preventivo$c$, $c$dcl$c$, $c$leve$c$]::text[],
  array[$c$verde$c$, $c$amarillo$c$]::text[],
  true, true, $c$en_revision$c$, 31, true,
  $c${"modo": "movimiento", "tipo": "simon-dice", "version": 1, "nivel": "suave", "rondas": 8, "trampas": true, "correccionDeLado": true, "requiereConsultorio": true}$c$::jsonb
)
on conflict (codigo) do update set titulo = excluded.titulo, detalle = excluded.detalle, modulo = excluded.modulo, tipo = excluded.tipo, media_kind = excluded.media_kind,
  duracion = excluded.duracion, duracion_min = excluded.duracion_min, duracion_max = excluded.duracion_max, frecuencia = excluded.frecuencia, materiales = excluded.materiales,
  actividad = excluded.actividad, pasos = excluded.pasos, ayuda = excluded.ayuda, para_cerrar = excluded.para_cerrar, ten_en_cuenta = excluded.ten_en_cuenta,
  niveles_cognitivos = excluded.niveles_cognitivos, niveles_motores = excluded.niveles_motores, permite_doble_tarea = excluded.permite_doble_tarea,
  requiere_plan_individual = excluded.requiere_plan_individual, estado_clinico = excluded.estado_clinico, orden = excluded.orden, extras = excluded.extras, updated_at = now();

insert into public.media_resources_interno (resource_id, objetivo, areas_trabajo, fuente, pendientes)
select id,
  $c$- Tipo: doble tarea cognitivo-motora sentada, con cámara (MediaPipe en el dispositivo).
- Motores: movilidad de brazos, rodillas y tronco; cruzar la línea media; coordinación.
- Cognitivos: lateralidad y esquema corporal, atención sostenida, control inhibitorio (trampas).$c$,
  array[$c$Movilidad y coordinación$c$, $c$Lateralidad$c$, $c$Control inhibitorio$c$]::text[],
  $c$Port de Simón dice de IntegraMovimiento (app iOS del consultorio).$c$,
  $c$Pendientes de la clínica (POC, sección 12):
- D1: en casa, reloj interno sin barra y tiempos más largos (tabla 6.3). Por defecto, sí.
- D2: rondas por sesión en casa (por defecto 8, de 6 a 12).
- D3: revisar las frases «caught-*» («¡Te agarré!») y variantes neutras en género de «level-1» y «next-2».
- D4: si el consentimiento de datos de salud cubre los datos del consultorio; en casa, aviso de cámara sin consentimiento nuevo.
- D5: nombre de lugar del pueblo (por ahora, «Simón dice» sin lugar).
- D6: modo sin cámara como recurso aparte (por ahora, no).
- D7: acceso por tareas «sesion_movimiento» o asignación permanente por área (por ahora, tareas).
- D8: áreas que dirigen sesiones (por ahora, Gerontogimnasia, Fisioterapia y Terapia ocupacional).
- Niveles cognitivos y motores propuestos (preventivo, DCL y leve; rutas verde y amarilla): a validar.
- Faltan los audios de Clara: next-1, next-2, nocam-ready, end-nocam (se usa la voz del dispositivo).$c$
from public.media_resources where codigo = $c$GER-031$c$
on conflict (resource_id) do update set objetivo = excluded.objetivo, areas_trabajo = excluded.areas_trabajo, fuente = excluded.fuente, pendientes = excluded.pendientes, updated_at = now();
