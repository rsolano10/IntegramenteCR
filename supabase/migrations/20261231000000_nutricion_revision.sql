-- Revisión de Nutrición (2026-12-24).
--
--   1. Con Nutrición activa, el recordatorio de comida viene encendido (si la
--      familia no lo tocó). En esas personas suena solo al completar el menú
--      del día (src/lib/avisosPlan.ts).
--   2. recetas_ia.pedido: lo que la familia le contó a Clara, para que la
--      nutricionista vea la idea en su contexto.
--   3. Permiso nuevo «ia_clara_nutricion»: que el chat de Clara reciba el
--      perfil de alimentación. Se retira igual que «ia_cocina».
--
-- Aplicada con `supabase db query --linked -f` (nunca db push).

create or replace function public.con_objetivo_nutricion(p_patient uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select public.nutricion_activa(p_patient) or coalesce((
    select coalesce(p.tier_override_nutricional::text, cp.nutricional::text) in ('amarillo', 'rojo')
    from public.patients p left join public.clinical_profiles cp on cp.patient_id = p.id
    where p.id = p_patient
  ), false);
$$;
revoke execute on function public.con_objetivo_nutricion(uuid) from public, anon, authenticated;

alter table public.recetas_ia add column if not exists pedido text check (pedido is null or length(pedido) <= 400);

alter table public.consentimientos drop constraint if exists consentimientos_tipo_check;
alter table public.consentimientos add constraint consentimientos_tipo_check
  check (tipo in ('terminos', 'datos_salud', 'proveedores', 'rol_familiar', 'confidencialidad', 'ia_clara', 'ia_equipo', 'voz', 'whatsapp', 'compartir_referidor', 'ia_cocina', 'ia_clara_nutricion'));

create or replace function public.revocar_ia_cocina_con_solicitud()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'ia_equipo' and not new.otorgado and new.version = 'solicitud' then
    insert into public.consentimientos (profile_id, patient_id, tipo, otorgado, version, texto, rol)
    select new.profile_id, new.patient_id, t, false, 'solicitud', new.texto, new.rol from unnest(array['ia_cocina', 'ia_clara_nutricion']) t;
  end if;
  return new;
end;
$$;
