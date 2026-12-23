-- Módulo «Vida diaria» (terapia ocupacional). Va solo: un valor nuevo del
-- enum no se puede usar en la misma transacción que lo crea.
-- Aplicada con `supabase db query --linked -f` (nunca db push).
alter type public.resource_modulo add value if not exists 'vida_diaria';
