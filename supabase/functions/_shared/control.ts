// Control de servicios (Administración → Gastos): qué está encendido.
// Cada función lo consulta antes de gastar. Si la fila no se puede leer, todo
// queda encendido (es preferible no cortar un servicio por un error de lectura).
import { createClient } from "npm:@supabase/supabase-js@2";

export interface ControlServicios {
  wa_activo: boolean;
  wa_manana: boolean;
  wa_tarde: boolean;
  wa_noche: boolean;
  wa_semana: boolean;
  wa_tope_diario: number;
  correos_activo: boolean;
  ia_clinica: boolean;
  ia_familia: boolean;
  voz_proveedor: "elevenlabs" | "dispositivo";
  clara_activa: boolean;
  // Avisos de la app del teléfono (rediseño 2026-12-02): el interruptor
  // general y uno por tipo de aviso.
  push_activo: boolean;
  app_resumen: boolean;
  app_actividad: boolean;
  app_cierre: boolean;
  app_semana: boolean;
  // Trabajo de la clínica (2026-12-30): correo de la mañana, aviso de pago,
  // correo mensual a quien refiere y notas dictadas (apagadas hasta la
  // revisión legal).
  correo_panel: boolean;
  aviso_pago: boolean;
  correo_referidor: boolean;
  notas_dictadas: boolean;
}

const POR_DEFECTO: ControlServicios = {
  wa_activo: true,
  wa_manana: true,
  wa_tarde: true,
  wa_noche: true,
  wa_semana: true,
  wa_tope_diario: 3,
  correos_activo: true,
  ia_clinica: true,
  ia_familia: true,
  voz_proveedor: "elevenlabs",
  clara_activa: true,
  push_activo: true,
  app_resumen: true,
  app_actividad: true,
  app_cierre: true,
  app_semana: true,
  correo_panel: true,
  aviso_pago: true,
  correo_referidor: true,
  notas_dictadas: false,
};

export async function controlServicios(): Promise<ControlServicios> {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data } = await admin.from("control_servicios").select("*").eq("id", 1).maybeSingle();
    return data ? { ...POR_DEFECTO, ...(data as Partial<ControlServicios>) } : POR_DEFECTO;
  } catch {
    return POR_DEFECTO;
  }
}
