-- Al eliminar los datos de una cuenta también se borra su álbum.
--   - Los recuerdos que guardó esa cuenta.
--   - Los recuerdos de la persona si no queda otra cuenta activa de la
--     familia que pueda verlos (el equipo no los ve).
-- Los audios no se pueden borrar desde SQL: la función derechos-datos, cada
-- hora, quita del bucket los que ya no tienen recuerdo (también los que
-- quedan al borrar una persona o una cuenta por completo, que borran las
-- filas en cascada).

create or replace function public.borrar_recuerdos_de(p_profile uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.recuerdos where created_by = p_profile;
  delete from public.recuerdos r
  where r.patient_id in (select pl.patient_id from public.patient_links pl where pl.profile_id = p_profile)
    and not exists (
      select 1 from public.patient_links pl
      join public.profiles p on p.id = pl.profile_id
      where pl.patient_id = r.patient_id
        and pl.profile_id <> p_profile
        and pl.relation in ('familiar_admin', 'participante')
        and p.is_active
    );
end;
$$;
revoke execute on function public.borrar_recuerdos_de(uuid) from public, anon, authenticated;

-- Audios del bucket sin recuerdo. Una hora de margen: la app sube el audio
-- antes de guardar la fila.
create or replace function public.recuerdos_audios_huerfanos()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'recuerdos'
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.recuerdos r where r.audio_path = o.name)
  limit 500;
$$;
revoke execute on function public.recuerdos_audios_huerfanos() from public, anon, authenticated;
grant execute on function public.recuerdos_audios_huerfanos() to service_role;

create or replace function public.ejecutar_eliminacion(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare s public.solicitudes_datos;
begin
  select * into s from public.solicitudes_datos where id = p_id for update;
  if s.id is null or s.estado <> 'pendiente' or s.tipo <> 'eliminacion' or s.ejecutar_el > now() then return null; end if;

  delete from public.asistente_mensajes where profile_id = s.profile_id;
  delete from public.asistente_memoria where profile_id = s.profile_id;
  delete from public.asistente_uso where profile_id = s.profile_id;
  delete from public.agent_memory where user_id = s.profile_id;
  delete from public.clara_conversaciones where user_id = s.profile_id;
  delete from public.notifications_log where profile_id = s.profile_id;
  delete from public.onboarding_borradores where profile_id = s.profile_id;
  perform public.borrar_recuerdos_de(s.profile_id);
  update public.profiles set whatsapp_phone = null, whatsapp_notifications_enabled = false, is_active = false where id = s.profile_id;
  insert into public.consentimientos (profile_id, patient_id, tipo, otorgado, version, texto, rol)
  select s.profile_id, s.patient_id, t, false, 'solicitud', 'Revocado al ejecutar la eliminación ' || s.id, 'administracion'
  from unnest(array['ia_clara', 'ia_equipo', 'voz', 'whatsapp']) t;

  update public.solicitudes_datos
    set estado = 'resuelta', resuelta_at = now(),
        respuesta = 'Hecho: borramos tus conversaciones, la memoria de Clara y del asistente, lo que guardaste en el álbum, tu teléfono y los avisos, retiramos los permisos opcionales y cerramos la cuenta. El expediente de salud se conserva bloqueado el plazo que exige la ley.'
    where id = p_id;
  insert into public.audit_log (patient_id, entidad, accion, autor_id)
  values (s.patient_id, 'solicitud_datos', 'eliminacion:automatica', s.profile_id);
  return s.profile_id;
end;
$$;
revoke execute on function public.ejecutar_eliminacion(uuid) from public, anon, authenticated;

create or replace function public.resolver_solicitud_datos(p_id uuid, p_estado text, p_respuesta text, p_borrar boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.solicitudes_datos;
begin
  if not public.es_admin() then raise exception 'Solo la administración.'; end if;
  if p_estado not in ('resuelta', 'rechazada') then raise exception 'Estado inválido.'; end if;
  if coalesce(trim(p_respuesta), '') = '' then raise exception 'Escribí la respuesta para la persona.'; end if;
  select * into s from public.solicitudes_datos where id = p_id for update;
  if s.id is null then raise exception 'Solicitud inexistente.'; end if;

  if p_borrar and p_estado = 'resuelta' and s.tipo in ('eliminacion', 'oposicion') then
    -- Datos no clínicos de la cuenta. El expediente (cuestionario, planes,
    -- registros, notas) se conserva el plazo que exige la normativa de salud.
    delete from public.asistente_mensajes where profile_id = s.profile_id;
    delete from public.asistente_memoria where profile_id = s.profile_id;
    delete from public.asistente_uso where profile_id = s.profile_id;
    delete from public.agent_memory where user_id = s.profile_id;
    delete from public.clara_conversaciones where user_id = s.profile_id;
    delete from public.notifications_log where profile_id = s.profile_id;
    delete from public.onboarding_borradores where profile_id = s.profile_id;
    perform public.borrar_recuerdos_de(s.profile_id);
    update public.profiles set whatsapp_phone = null, whatsapp_notifications_enabled = false where id = s.profile_id;
    insert into public.consentimientos (profile_id, patient_id, tipo, otorgado, version, texto, rol)
    select s.profile_id, s.patient_id, t, false, 'solicitud', 'Revocado al resolver la solicitud de ' || s.tipo || ' ' || s.id, 'administracion'
    from unnest(array['ia_clara', 'ia_equipo', 'voz', 'whatsapp']) t;
  end if;

  update public.solicitudes_datos
    set estado = p_estado, respuesta = trim(p_respuesta), resuelta_at = now(), resuelta_por = auth.uid()
    where id = p_id;
  insert into public.audit_log (patient_id, entidad, accion, autor_id)
  values (s.patient_id, 'solicitud_datos', s.tipo || ':' || p_estado || case when p_borrar then ':borrado' else '' end, auth.uid());
end;
$$;
revoke execute on function public.resolver_solicitud_datos(uuid, text, text, boolean) from public, anon;
grant execute on function public.resolver_solicitud_datos(uuid, text, text, boolean) to authenticated;
