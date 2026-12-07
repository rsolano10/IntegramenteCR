import { useQuery } from "@tanstack/react-query";
import { supabase } from "../supabase";
import type { KneeLift } from "./simon/detector";
import type { SimonRoundInfo } from "./simon/juego";
import { record } from "./simon/puntos";

// Sesiones de movimiento del consultorio (sesiones_movimiento) y calibraciones
// (movimiento_baselines). Solo roles clínicos con permiso: las reglas de
// acceso están en la base (puede_dirigir_movimiento). En casa no se guarda
// desempeño: el modo casa solo lee la meta de rodillas (baseline_rodillas).

export type AptaParaCasa = "si" | "todavia_no" | "no";

export interface AjustesSesion {
  nivel: 1 | 2 | 3;
  rondas: number;
  trampas: boolean;
  subirSolo: boolean;
  puntos: boolean;
}

export interface SesionMovimiento {
  id: string;
  patient_id: string;
  actividad: string;
  actividad_version: number;
  baseline_id: string | null;
  ajustes: AjustesSesion;
  nivel_final: number | null;
  puntos: number | null;
  rondas: SimonRoundInfo[];
  seguimiento_valido: number | null;
  telemetria: Record<string, unknown>;
  apta_para_casa: AptaParaCasa | null;
  nota: string | null;
  creada_por: string;
  tarea_id: string | null;
  inicio: string;
  fin: string | null;
}

export interface Baseline {
  id: string;
  version: number;
  valores: { kneeLift?: KneeLift; anchoHombros?: number | null };
  ajustado_a_mano: boolean;
  created_at: string;
}

export function useSesionesMovimiento(patientId: string | undefined) {
  return useQuery({
    queryKey: ["sesiones-movimiento", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("sesiones_movimiento").select("*").eq("patient_id", patientId!).order("inicio", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SesionMovimiento[];
    },
  });
}

export function useBaselineMovimiento(patientId: string | undefined) {
  return useQuery({
    queryKey: ["baseline-movimiento", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("movimiento_baselines").select("id, version, valores, ajustado_a_mano, created_at").eq("patient_id", patientId!).order("version", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data ?? null) as Baseline | null;
    },
  });
}

export function usePuedeDirigirMovimiento(patientId?: string | null) {
  return useQuery({
    queryKey: ["puede-dirigir-movimiento", patientId ?? null],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("puede_dirigir_movimiento", patientId ? { p_patient: patientId } : {});
      if (error) return false;
      return data === true;
    },
    staleTime: 60_000,
  });
}

// El récord del paciente: el máximo de puntos de sus sesiones con puntos.
export const recordDe = (sesiones: SesionMovimiento[] | undefined) => record(sesiones ?? []);

export async function guardarBaseline(patientId: string, kneeLift: KneeLift, anchoHombros: number | null, ajustadoAMano: boolean): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_baseline_movimiento", { p_patient: patientId, p_valores: { kneeLift, anchoHombros }, p_ajustado: ajustadoAMano });
  if (error) throw error;
  return data as string;
}

// Lo que lee el modo casa: solo la meta de rodillas de la última calibración.
export async function rodillasDeCasa(patientId: string): Promise<KneeLift | null> {
  const { data, error } = await supabase.rpc("baseline_rodillas", { p_patient: patientId });
  if (error || !data || typeof data !== "object") return null;
  return data as KneeLift;
}

// ─── Guardado con cola sin red ───
// Si no hay red, la sesión queda en el dispositivo y se reintenta; el
// profesional ve «Pendiente de guardar». El id lo genera el cliente: el
// guardado es idempotente.
const COLA = "movimiento-cola-v1";

export type SesionParaGuardar = Omit<SesionMovimiento, "creada_por">;

function leerCola(): SesionParaGuardar[] {
  try {
    const crudo = localStorage.getItem(COLA);
    return crudo ? (JSON.parse(crudo) as SesionParaGuardar[]) : [];
  } catch {
    return [];
  }
}
function escribirCola(xs: SesionParaGuardar[]) {
  try {
    if (xs.length) localStorage.setItem(COLA, JSON.stringify(xs));
    else localStorage.removeItem(COLA);
  } catch {
    // Sin almacenamiento: se intenta igual en línea.
  }
}

async function enviar(s: SesionParaGuardar) {
  const { error } = await supabase.rpc("guardar_sesion_movimiento", { p: s });
  if (error) throw error;
}

// Guarda (o deja en cola). Devuelve si quedó guardada en el servidor.
export async function guardarSesion(s: SesionParaGuardar): Promise<"guardada" | "pendiente"> {
  try {
    await enviar(s);
    escribirCola(leerCola().filter((x) => x.id !== s.id));
    return "guardada";
  } catch (e) {
    // Error de permisos: no tiene sentido reintentar.
    const code = (e as { code?: string })?.code;
    if (code === "42501") throw e;
    escribirCola([...leerCola().filter((x) => x.id !== s.id), s]);
    return "pendiente";
  }
}

export const sesionesPendientes = () => leerCola();

// Reintenta lo que quedó en la cola (al volver la red o al abrir el panel).
export async function reintentarPendientes(): Promise<number> {
  const cola = leerCola();
  const quedan: SesionParaGuardar[] = [];
  for (const s of cola) {
    try {
      await enviar(s);
    } catch (e) {
      if ((e as { code?: string })?.code !== "42501") quedan.push(s);
    }
  }
  escribirCola(quedan);
  return cola.length - quedan.length;
}
