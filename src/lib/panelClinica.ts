import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { SenalFamilia } from "./panelReglas";

// Lo que el Panel de la clínica suma a la cola de cada familia: señales de
// la semana, pedidos de ayuda, solicitudes de datos, respuestas del equipo y
// las cuentas de prueba (fuera de las métricas).

export function usePanelSenales() {
  return useQuery({
    queryKey: ["panel-senales"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("panel_senales");
      if (error) throw error;
      return (data ?? []) as SenalFamilia[];
    },
    refetchInterval: 120_000,
  });
}

// Pacientes marcados como cuenta de prueba (solo cambia las métricas).
export function usePacientesPrueba() {
  return useQuery({
    queryKey: ["pacientes-prueba"],
    queryFn: async () => {
      const { data, error } = await supabase.from("patients").select("id").eq("es_prueba", true);
      if (error) throw error;
      return new Set((data ?? []).map((r: { id: string }) => r.id));
    },
  });
}

export function useMarcarPrueba(onListo?: (texto: string, error?: boolean) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { id: string; valor: boolean; nombre: string }) => {
      const { error } = await supabase.rpc("marcar_paciente_prueba", { p_id: x.id, p_valor: x.valor });
      if (error) throw error;
      return x;
    },
    onSuccess: (x) => {
      qc.invalidateQueries({ queryKey: ["pacientes-prueba"] });
      qc.invalidateQueries({ queryKey: ["metricas-programa"] });
      onListo?.(x.valor ? `${x.nombre} quedó como cuenta de prueba: no cuenta en las métricas.` : `${x.nombre} vuelve a contar en las métricas.`);
    },
    onError: () => onListo?.("No se pudo cambiar la marca de prueba.", true),
  });
}

export interface MetricasPrograma {
  pacientes: number;
  de_prueba: number;
  semanas: { desde: string; hechas: number; total: number; familias: number }[];
  embudo: { cuestionario: number; aprobadas: number; semana_gratis: number; pagadas: number; activas_30d: number; perdidas: number; rechazadas: number };
  ingresos: { mes: number; mes_anterior: number; pagos_mes: number };
}

export function useMetricasPrograma(conPrueba: boolean) {
  return useQuery({
    queryKey: ["metricas-programa", conPrueba],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metricas_programa", { p_con_prueba: conPrueba });
      if (error) throw error;
      return data as MetricasPrograma;
    },
  });
}

// Solicitudes de datos (Ley 8968) que todavía piden respuesta: solo las
// manuales; las automáticas se resuelven solas. Solo el administrador.
export interface SolicitudPendiente {
  id: string;
  nombre: string | null;
  tipo: "acceso" | "rectificacion" | "eliminacion" | "oposicion";
  vence_el: string;
  created_at: string;
}

export function useSolicitudesPendientes(esAdmin: boolean) {
  return useQuery({
    queryKey: ["solicitudes-datos", "pendientes"],
    enabled: esAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("solicitudes_datos").select("id, nombre, tipo, vence_el, created_at").eq("estado", "pendiente").eq("automatica", false).order("vence_el");
      if (error) throw error;
      return (data ?? []) as SolicitudPendiente[];
    },
  });
}

export { DIAS_SIN_REGISTRAR, senalesDeLaSemana, tareasParaCoordinar, type SenalFamilia } from "./panelReglas";
