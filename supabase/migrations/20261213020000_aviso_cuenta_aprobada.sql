-- Aviso a la familia cuando el equipo aprueba la cuenta (WhatsApp
-- im_cuenta_aprobada, correo o push): queda registrado como los demás.
alter table public.notifications_log drop constraint notifications_log_tipo_check;
alter table public.notifications_log
  add constraint notifications_log_tipo_check check (tipo in ('prep', 'start', 'close', 'programa_listo', 'semana_revisada', 'cuenta_aprobada'));
