-- Ingreso con Google y Apple: esas cuentas no mandan «nombre» (lo que manda
-- el registro con correo), sino full_name / name (Google). Sin esto, el
-- perfil quedaba con el pedazo del correo antes de la @. Apple da el nombre
-- solo la primera vez y en el teléfono: lo guarda la app al entrar
-- (src/lib/ingresoSocial.ts). El rol sigue igual: solo familia o
-- participante; nadie se da otro rol por esta vía.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rol text := new.raw_user_meta_data ->> 'role';
begin
  insert into public.profiles (id, role, nombre, especialidad, whatsapp_phone)
  values (
    new.id,
    case when v_rol in ('familiar', 'paciente') then v_rol::public.app_role else 'familiar'::public.app_role end,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(new.email, '@', 1)
    ),
    null,
    new.raw_user_meta_data ->> 'whatsapp_phone'
  );
  return new;
end;
$$;
