-- El recorrido de Nutrición se muestra una vez por cuenta, aparte del de la
-- app (onboarding_tour_seen). No da ningún permiso: la persona puede marcarlo.
alter table public.profiles add column if not exists recorrido_nutricion_visto boolean not null default false;
grant update (recorrido_nutricion_visto) on public.profiles to authenticated;
