-- La semana en curso, con la misma regla que la app y los avisos
-- (supabase/functions/_shared/planVigente.ts): la de bienvenida nunca tapa
-- una semana de la clínica que sigue en curso.
create or replace function public.plan_en_curso(p_patient_id uuid)
returns uuid
language sql
stable security definer
set search_path to 'public'
as $$
  select p.id from public.plans p
  where p.patient_id = p_patient_id and p.status = 'published' and p.publish_at <= now()
    and public.fin_semana_plan(p.publish_at) >= public.fecha_cr(now())
  order by (p.origen = 'bienvenida'), public.fecha_cr(p.publish_at) desc, p.publish_at desc limit 1
$$;
