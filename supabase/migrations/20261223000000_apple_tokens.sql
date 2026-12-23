-- Ingreso con Apple: el token de renovación que Apple entrega al entrar.
-- Sirve solo para avisarle a Apple cuando se borra la cuenta (la App Store
-- lo exige: «revocar» el acceso de la app). Nadie lo lee desde la app: sin
-- políticas, solo las funciones con la clave de servicio.
create table if not exists public.apple_tokens (
  profile_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  client_id text not null,
  actualizado timestamptz not null default now()
);

alter table public.apple_tokens enable row level security;
revoke all on public.apple_tokens from anon, authenticated;
