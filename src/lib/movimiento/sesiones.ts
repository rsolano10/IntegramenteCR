import { useQuery } from "@tanstack/react-query";
import { supabase } from "../supabase";
import type { KneeLift } from "./simon/detector";
import type { SimonRoundInfo, Variante } from "./simon/juego";
import { MOVIMIENTOS, type SimonMove } from "./simon/movimientos";
import type { Ritmo } from "./simon/reglas";
import { record } from "./simon/puntos";
import { adherencia, type TareaMovimiento } from "./adherencia";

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
  ritmo?: Ritmo;
  musica?: boolean;
  secuencias?: boolean;
  // A mitad del juego, la regla al revés.
  cambioDeRegla?: boolean;
  // Guardar los puntos del cuerpo (nunca video) para ajustar la detección.
  grabar?: boolean;
  // Movimientos que esta persona no hace (también valen para casa).
  evitar?: SimonMove[];
  // «El yigüirro canta» en vez de Simón dice (se guarda como otra actividad).
  variante?: Variante;
}

// Grupos de movimientos a evitar, como los piensa la clínica.
export const GRUPOS_EVITAR: { id: string; etiqueta: string; movimientos: SimonMove[] }[] = [
  { id: "hombroAlto", etiqueta: "Brazos por encima de la cabeza", movimientos: ["rightArmUp", "leftArmUp", "bothArmsUp", "handsOnHead", "clapAbove", "bigHeart", "rightArmLeftKnee", "leftArmRightKnee", "rightUpLeftOut", "leftUpRightOut"] },
  { id: "brazosCostado", etiqueta: "Brazos abiertos al costado", movimientos: ["armsOut", "rightArmOut", "leftArmOut", "rightUpLeftOut", "leftUpRightOut"] },
  { id: "rodillas", etiqueta: "Levantar las rodillas", movimientos: ["rightKneeUp", "leftKneeUp", "rightArmLeftKnee", "leftArmRightKnee"] },
  { id: "inclinar", etiqueta: "Inclinar el tronco", movimientos: ["leanRight", "leanLeft"] },
  { id: "cruzar", etiqueta: "Cruzar el cuerpo (hombro o rodilla del otro lado)", movimientos: ["rightHandLeftShoulder", "leftHandRightShoulder", "hug", "rightHandLeftKnee", "leftHandRightKnee"] },
];
export const movimientosDeGrupos = (ids: string[]): SimonMove[] => [...new Set(GRUPOS_EVITAR.filter((g) => ids.includes(g.id)).flatMap((g) => g.movimientos))];
export const gruposDe = (evitar: SimonMove[] | undefined): string[] => GRUPOS_EVITAR.filter((g) => g.movimientos.every((m) => evitar?.includes(m))).map((g) => g.id);
const esMovimiento = (x: unknown): x is SimonMove => typeof x === "string" && (MOVIMIENTOS as readonly string[]).includes(x);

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
  valores: { kneeLift?: KneeLift; anchoHombros?: number | null; evitar?: SimonMove[] };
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
// El récord de cada juego por separado (el yigüirro tiene menos movimientos).
export const actividadDe = (variante: Variante | undefined) => (variante === "yiguirro" ? "yiguirro" : variante === "semaforo" ? "semaforo" : "simon-dice");
export const recordDe = (sesiones: SesionMovimiento[] | undefined, variante?: Variante) => record((sesiones ?? []).filter((s) => (s.actividad ?? "simon-dice") === actividadDe(variante)));

// Una versión nueva de la calibración (rodillas y movimientos a evitar).
export async function guardarBaseline(patientId: string, kneeLift: KneeLift | null, anchoHombros: number | null, ajustadoAMano: boolean, evitar: SimonMove[] = []): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_baseline_movimiento", { p_patient: patientId, p_valores: { kneeLift, anchoHombros, evitar }, p_ajustado: ajustadoAMano });
  if (error) throw error;
  return data as string;
}

// Lo que lee el modo casa: la meta de rodillas y los movimientos a evitar de
// la última calibración del consultorio.
export async function movimientoParaCasa(patientId: string): Promise<{ kneeLift: KneeLift | null; evitar: SimonMove[] }> {
  const { data, error } = await supabase.rpc("movimiento_para_casa", { p_patient: patientId });
  if (error || !data || typeof data !== "object") return { kneeLift: null, evitar: [] };
  const d = data as { kneeLift?: KneeLift | null; evitar?: unknown };
  return { kneeLift: d.kneeLift && typeof d.kneeLift === "object" ? d.kneeLift : null, evitar: Array.isArray(d.evitar) ? d.evitar.filter(esMovimiento) : [] };
}

// ─── Grabaciones de puntos del cuerpo (consultorio) ───
const BUCKET = "movimiento-grabaciones";
export async function subirGrabacion(patientId: string, sesionId: string, blob: Blob, gzip: boolean): Promise<string> {
  const ruta = `${patientId}/${sesionId}.${gzip ? "json.gz" : "json"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, blob, { contentType: gzip ? "application/gzip" : "application/json", upsert: true });
  if (error) throw error;
  return ruta;
}
export async function enlaceGrabacion(ruta: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, 600, { download: true });
  return error ? null : data.signedUrl;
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

// Cuánto se juegan en casa (registro de la familia), para la pestaña Movimiento.
interface FilaAdherencia {
  estado: TareaMovimiento["estado"];
  registrado_en: string | null;
  plans: { publish_at: string | null } | { publish_at: string | null }[] | null;
  media_resources: { extras: { modo?: string } | null } | { extras: { modo?: string } | null }[] | null;
}
const unoDe = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? (x[0] ?? null) : x);

export function useAdherenciaMovimiento(patientId: string | undefined) {
  return useQuery({
    queryKey: ["adherencia-movimiento", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_tasks")
        .select("estado, registrado_en, plans!inner(patient_id, publish_at), media_resources!inner(extras)")
        .eq("plans.patient_id", patientId as string);
      if (error) throw error;
      const tareas = ((data ?? []) as unknown as FilaAdherencia[])
        .filter((f) => unoDe(f.media_resources)?.extras?.modo === "movimiento")
        .map((f) => ({ estado: f.estado, registradoEn: f.registrado_en, publishAt: unoDe(f.plans)?.publish_at ?? null }));
      return adherencia(tareas);
    },
  });
}
