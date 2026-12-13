-- Subtítulos de los videos (WCAG 1.2.2): el bucket público de recursos
-- acepta archivos WebVTT, que la función «subtitulos» guarda al lado de
-- cada video con el mismo nombre.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'text/vtt')
where id = 'media-resources' and not ('text/vtt' = any(allowed_mime_types));
