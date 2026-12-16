-- Fase 2 de los juegos de movimiento con cámara: tres recursos nuevos en la
-- Biblioteca (en revisión clínica, como Simón dice), y textos de GER-031 sin
-- género («siempre sentado», «te quedás quieto»).
--   GER-032 El yigüirro canta: el motor de Simón dice con brazos solos; un
--     canto de pájaro (yigüirro: se hace; zanate: quieto) reemplaza a «Simón dice».
--   GER-033 El desfile de carretas: marcha sentada al ritmo de un tambor,
--     diciendo un cantón por paso (doble tarea).
--   GER-034 La lluvia en el zinc: repetir con palmadas en las rodillas un
--     patrón de gotas que crece (memoria de trabajo; cruzadas desde el nivel medio).
-- Como GER-031: se asignan para casa solo después de una sesión en el
-- consultorio marcada «apta para casa» (requiereConsultorio).

with nuevos (codigo, titulo, detalle, duracion, duracion_min, duracion_max, actividad, pasos, ayuda, para_cerrar, ten_en_cuenta, orden, extras) as (
  values
  (
    $c$GER-032$c$,
    $c$El yigüirro canta$c$,
    $c$Un juego con Clara y la cámara: si canta el yigüirro, movés los brazos; si canta el zanate, quieto.$c$,
    $c$De 5 a 10 minutos.$c$, 5, 10,
    $c$Antes de cada movimiento canta un pájaro. Si es el yigüirro (un canto melodioso), hacés el movimiento que dice Clara. Si es el zanate (un silbido chillón), no te movés.
• Solo movimientos de brazos, en la silla y con los pies apoyados en el piso.
• Al empezar, Clara hace sonar los dos cantos para conocerlos.
• Si algo duele o marea, pará.$c$,
    $c$["Sentate en una silla firme, sin ruedas, con los pies apoyados en el piso.", "Apoyá el teléfono acostado a la altura del pecho, a 2 o 3 pasos, o usá una tablet o compu, con el volumen alto.", "Escuchá los dos cantos: con el yigüirro se hace, con el zanate quieto.", "Al terminar, contá cómo les fue."]$c$::jsonb,
    $c$Si la cámara no los ve bien o prefieren no usarla, pueden jugar sin cámara: suena el pájaro, Clara dice el movimiento y tocan «Listo». Si cuesta distinguir los cantos, suban el volumen o acérquense al parlante.$c$,
    $c$¡Terminamos! Qué buen oído para el yigüirro.$c$,
    $c$En la silla: solo se mueven los brazos. La cámara solo mira los movimientos; no se graba nada y la imagen no sale del dispositivo. Si algo duele, marea o cansa, paren y descansen.$c$,
    32,
    $c${"modo": "movimiento", "tipo": "yiguirro", "version": 1, "nivel": "suave", "rondas": 8, "trampas": true, "correccionDeLado": true, "requiereConsultorio": true}$c$::jsonb
  ),
  (
    $c$GER-033$c$,
    $c$El desfile de carretas$c$,
    $c$Un juego con Clara y la cámara: marchá en la silla al ritmo del tambor y llevá la carreta hasta Sarchí.$c$,
    $c$De 3 a 6 minutos.$c$, 3, 6,
    $c$Suena un tambor. Con cada golpe subís una rodilla y después la otra, como marchando en la silla. En cada paso decís en voz alta el nombre de un cantón de Costa Rica. Cada paso acerca la carreta a Sarchí.
• En la silla, con la espalda apoyada y las manos en los muslos o en los brazos de la silla.
• Las rodillas suben un poco, sin forzar.
• Si algo duele o marea, pará.$c$,
    $c$["Sentate en una silla firme, sin ruedas, con la espalda apoyada.", "Apoyá el teléfono acostado a la altura del pecho, a 2 o 3 pasos, para que se vean las rodillas.", "Marchá al ritmo del tambor y decí un cantón en cada paso.", "Al terminar, contá cómo les fue."]$c$::jsonb,
    $c$Si se acaban los cantones que recuerdan, pueden repetir o decir provincias, frutas o nombres de la familia. Sin cámara, la carreta avanza con el tambor y ustedes marchan al mismo ritmo.$c$,
    $c$¡La carreta llegó a Sarchí! Gracias por marchar con Clara.$c$,
    $c$En la silla: nunca se pide pararse. Si la cadera o la rodilla molestan, alcanza con levantar el talón. La cámara solo mira los movimientos; no se graba nada y la imagen no sale del dispositivo. Si algo duele, marea o cansa, paren y descansen.$c$,
    33,
    $c${"modo": "movimiento", "tipo": "carretas", "version": 1, "pasos": 30, "ritmo": "tranquilo", "requiereConsultorio": true}$c$::jsonb
  ),
  (
    $c$GER-034$c$,
    $c$La lluvia en el zinc$c$,
    $c$Un juego con Clara y la cámara: mirá y escuchá dónde cae la lluvia y repetilo con palmadas en las rodillas.$c$,
    $c$De 5 a 10 minutos.$c$, 5, 10,
    $c$Empieza a llover en el techo de zinc: cada gota cae a un lado y suena. Cuando termina, repetís el mismo orden con palmadas en tus rodillas. Cada vez la lluvia trae una gota más.
• En la silla, con la espalda apoyada.
• Palmadas suaves: no hace falta golpear fuerte.
• En el nivel medio también hay palmadas cruzadas (la mano derecha a la rodilla izquierda).$c$,
    $c$["Sentate en una silla firme, sin ruedas, con la espalda apoyada.", "Apoyá el teléfono acostado a la altura del pecho, a 2 o 3 pasos, para que se vean las manos y las rodillas.", "Mirá y escuchá la lluvia y después repetila con palmadas en las rodillas.", "Al terminar, contá cómo les fue."]$c$::jsonb,
    $c$Si un patrón no sale, Clara lo repite y después propone uno más corto. Sin cámara, miran la lluvia, la repiten y tocan «Listo».$c$,
    $c$¡Escampó! Gracias por jugar con la lluvia.$c$,
    $c$En la silla: las palmadas son suaves y sobre las rodillas. La cámara solo mira los movimientos; no se graba nada y la imagen no sale del dispositivo. Si algo duele, marea o cansa, paren y descansen.$c$,
    34,
    $c${"modo": "movimiento", "tipo": "lluvia", "version": 1, "nivel": "suave", "patrones": 6, "requiereConsultorio": true}$c$::jsonb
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

with interno (codigo, objetivo, areas, pendientes) as (
  values
  (
    $c$GER-032$c$,
    $c$- Tipo: doble tarea cognitivo-motora sentada, con cámara (MediaPipe en el dispositivo).
- Motores: elevación de brazos (uno, el otro, los dos).
- Cognitivos: control inhibitorio con una señal auditiva no verbal (go/no-go), discriminación auditiva, atención sostenida.$c$,
    array[$c$Control inhibitorio$c$, $c$Atención auditiva$c$, $c$Movilidad de brazos$c$]::text[],
    $c$Pendientes de la clínica (Fase 2):
- Los cantos son sintetizados (no grabaciones): validar con personas mayores que se distinguen a la primera, también con hipoacusia leve.
- Chance del zanate: 30 % desde la tercera ronda, nunca dos seguidos. A validar.
- Frases de Clara nuevas sin audio de ElevenLabs todavía (usan la voz del dispositivo).
- Niveles cognitivos y motores propuestos (preventivo, DCL y leve; rutas verde y amarilla): a validar.$c$
  ),
  (
    $c$GER-033$c$,
    $c$- Tipo: doble tarea motora-cognitiva sentada, con cámara.
- Motores: flexión de cadera alternada (marcha sentada), ritmo con metrónomo.
- Cognitivos: evocación categorial (cantones) mientras se marcha.$c$,
    array[$c$Marcha sentada y ritmo$c$, $c$Doble tarea$c$, $c$Fluidez verbal$c$]::text[],
    $c$Pendientes de la clínica (Fase 2):
- Un paso es una rodilla que sube al 75 % de su meta (la de la calibración del consultorio, o la prueba rápida en casa). A validar con grabaciones.
- Tambor: 60, 75 y 90 golpes por minuto según el ritmo. La cámara no oye: los cantones no se verifican.
- Pasos por sesión: 20 a 60 (por defecto 30).
- Frases de Clara nuevas sin audio de ElevenLabs todavía.$c$
  ),
  (
    $c$GER-034$c$,
    $c$- Tipo: doble tarea cognitivo-motora sentada, con cámara.
- Motores: coordinación bilateral, cruzar la línea media (desde el nivel medio).
- Cognitivos: memoria de trabajo secuencial visoespacial y auditiva (span que crece de a uno).$c$,
    array[$c$Memoria de trabajo$c$, $c$Coordinación bilateral$c$, $c$Lateralidad$c$]::text[],
    $c$Pendientes de la clínica (Fase 2):
- Palmada: la palma pasa de lejos (más de 0,55 anchos de hombro) a cerca (menos de 0,32) de una rodilla. A validar con grabaciones.
- Largo del patrón: suave de 2 a 5 gotas, medio de 2 a 6, retador de 3 a 7. Un fallo repite el patrón; dos seguidos lo acortan.
- Frases de Clara nuevas sin audio de ElevenLabs todavía.$c$
  )
)
insert into public.media_resources_interno (resource_id, objetivo, areas_trabajo, fuente, pendientes)
select r.id, i.objetivo, i.areas, $c$Fase 2 de gerontogimnasia con cámara (business/GERONTOGIMNASIA_FASE_2.md).$c$, i.pendientes
from interno i join public.media_resources r on r.codigo = i.codigo
on conflict (resource_id) do update set objetivo = excluded.objetivo, areas_trabajo = excluded.areas_trabajo, fuente = excluded.fuente, pendientes = excluded.pendientes, updated_at = now();

-- GER-031 sin género.
update public.media_resources
set actividad = replace(replace(actividad, $c$si no lo dice, te quedás quieto.$c$, $c$si no lo dice, no te movés.$c$), $c$• Siempre sentado, con los pies$c$, $c$• Siempre en la silla, con los pies$c$),
    ten_en_cuenta = replace(ten_en_cuenta, $c$Siempre sentado: ningún movimiento$c$, $c$Siempre en la silla: ningún movimiento$c$),
    updated_at = now()
where codigo = $c$GER-031$c$;
