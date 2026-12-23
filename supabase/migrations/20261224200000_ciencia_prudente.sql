-- «La ciencia detrás»: lenguaje prudente (evaluación neuropsicológica
-- 2026-12-23, punto 6). Frases que prometían de más, reescritas sin agregar
-- datos nuevos: «ha demostrado» → «sugiere», «función mental general» →
-- bienestar y participación (lo que concluyen las revisiones), «de forma
-- consistente» fuera. El editor avisa si vuelven (src/lib/evidenciaPrudente.ts).

update public.media_resources set ciencia = jsonb_set(ciencia, '{evidencia}', to_jsonb(v.texto))
from (values
  ('c18a46de-7026-45a2-b9e2-c27e8affe3b5'::uuid, 'Las revisiones sugieren que entrenar el olfato puede mejorar la capacidad para reconocer y diferenciar olores. 👃✨'),
  ('1f5bf726-427f-4a79-af57-3ed4c2d0135a'::uuid, 'Las revisiones sobre estimulación multisensorial en personas con demencia encontraron posibles beneficios, sobre todo en el bienestar, el ánimo y la participación. ☕🌧️✨'),
  ('11f57d9a-6ff0-419e-b63b-6cd1a3947808'::uuid, 'La investigación sobre reminiscencia sugiere beneficios en el bienestar y la calidad de vida, y puede apoyar la continuidad de nuestra identidad. 💪❤️✨'),
  ('7acb52d8-ed24-441d-9faa-c7af14be805a'::uuid, 'La investigación sobre reminiscencia sugiere beneficios en el bienestar emocional y la calidad de vida, especialmente cuando se relaciona con experiencias personales. 🍲❤️✨'),
  ('d5ee7c7c-838e-43dc-808b-eb103232bbfe'::uuid, 'Los meta-análisis sobre reminiscencia han encontrado beneficios sobre todo en el bienestar emocional y la calidad de vida; los efectos en la memoria son más modestos y varían de una persona a otra. 📸❤️✨'),
  ('15081acb-e135-4312-80db-e8fde56c19aa'::uuid, 'Un estudio publicado en la revista científica Scientific Reports encontró que el entrenamiento de movimientos coordinados con ambas manos durante dos meses favoreció la destreza manual en personas adultas mayores, y en ese grupo se observaron cambios en la actividad de las áreas cerebrales relacionadas con el control del movimiento.')
) as v(id, texto)
where media_resources.id = v.id;
