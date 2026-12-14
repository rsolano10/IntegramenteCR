-- Textos de actividades que la familia ve: programa en casa, sin
-- aprobaciones de terapeuta ni "apoyos indicados".
update media_resources
   set sabias_que = replace(sabias_que, 'Practicar con la pelota y los apoyos indicados', 'Practicar con la pelota y un apoyo fijo')
 where codigo = 'GER-009';

update media_resources
   set precaucion = 'Es música para compartir en casa, no musicoterapia. La música lenta no siempre calma, ni la alegre siempre activa.'
 where codigo = 'REM-005';
