import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { pedirReprogramarAvisos } from "./avisosLocales";
import type { Comida, Ingesta, Medida } from "./nutricion";
import type { Rangos, Valores } from "./composicion";
import type { EtiquetaLeida, PartesPlato } from "./useNutricionArea";

// Datos de nutrición de una persona (migración 20261225000000_nutricion.sql):
// medidas del mes, cuánto comió, agua del día, recetas que propuso la IA y
// el menú de la semana. La familia anota; la clínica ve y decide.

export interface NutricionPersona {
  medidas: Medida[];
  ingesta: Ingesta[];
  agua: { fecha: string; vasos: number }[];
}

export { hoyLocal } from "./nutricion";

export function useNutricionPersona(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["nutricion-persona", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("nutricion_persona", { p_patient: patientId! });
      if (error) throw error;
      return (data ?? { medidas: [], ingesta: [], agua: [] }) as NutricionPersona;
    },
  });
}

const invalidar = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["nutricion-persona"] });
  qc.invalidateQueries({ queryKey: ["pendientes-clinicos"] });
};

export function useRegistrarMedida() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { patientId: string; peso: number | null; pantorrilla: number | null; fecha?: string; nota?: string }) => {
      const { error } = await supabase.rpc("registrar_medida", {
        p_patient: x.patientId,
        p_peso: x.peso,
        p_pantorrilla: x.pantorrilla,
        p_fecha: x.fecha || null,
        p_nota: x.nota?.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => invalidar(qc),
  });
}

export function useBorrarMedida() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("borrar_medida", { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => invalidar(qc),
  });
}

export function useRegistrarIngesta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { patientId: string; fecha: string; comida: Comida; porcion: number | null; origen?: "toque" | "foto" }) => {
      const { error } = await supabase.rpc("registrar_ingesta", {
        p_patient: x.patientId,
        p_fecha: x.fecha,
        p_comida: x.comida,
        p_porcion: x.porcion,
        p_origen: x.origen ?? "toque",
      });
      if (error) throw error;
    },
    onMutate: async (x) => {
      // Respuesta inmediata al toque.
      const key = ["nutricion-persona", x.patientId];
      const prev = qc.getQueryData<NutricionPersona>(key);
      if (prev) {
        const resto = prev.ingesta.filter((i) => !(i.fecha === x.fecha && i.comida === x.comida));
        qc.setQueryData<NutricionPersona>(key, { ...prev, ingesta: x.porcion == null ? resto : [{ fecha: x.fecha, comida: x.comida, porcion: x.porcion }, ...resto] });
      }
      return { prev, key };
    },
    onError: (_e, _x, ctx) => ctx?.prev && qc.setQueryData(ctx.key, ctx.prev),
    onSettled: () => {
      invalidar(qc);
      // Ya anotado: el teléfono no lo recuerda.
      pedirReprogramarAvisos();
    },
  });
}

export function useSumarVasos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { patientId: string; fecha: string; delta: number }) => {
      const { data, error } = await supabase.rpc("sumar_vasos", { p_patient: x.patientId, p_fecha: x.fecha, p_delta: x.delta });
      if (error) throw error;
      return data as number;
    },
    onMutate: async (x) => {
      const key = ["nutricion-persona", x.patientId];
      const prev = qc.getQueryData<NutricionPersona>(key);
      if (prev) {
        const actual = prev.agua.find((a) => a.fecha === x.fecha)?.vasos ?? 0;
        const vasos = Math.max(0, Math.min(30, actual + x.delta));
        qc.setQueryData<NutricionPersona>(key, { ...prev, agua: [{ fecha: x.fecha, vasos }, ...prev.agua.filter((a) => a.fecha !== x.fecha)] });
      }
      return { prev, key };
    },
    onError: (_e, _x, ctx) => ctx?.prev && qc.setQueryData(ctx.key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ["nutricion-persona"] }),
  });
}

// ─── Recetas de la IA ───
export interface RecetaIA {
  titulo: string;
  porque: string;
  ingredientes: string[];
  alistarse: string[];
  pasos: string[];
  como_nos_fue: string;
  textura?: string | null;
  // Los platos del menú: ingredientes con medidas de la casa y el tiempo.
  medidas?: { item: string; cantidad: string }[];
  minutos?: number;
  // Está en el menú que aprobó la nutricionista.
  del_menu?: boolean;
}
export interface PedidoRecetaIA {
  id: string;
  patient_id: string;
  ingredientes: string[];
  // Lo que la familia le contó a Clara (un antojo, lo que tienen).
  pedido: string | null;
  // El plato del menú que se explica (null: una idea que pidieron).
  menu_opcion: string | null;
  recetas: RecetaIA[];
  estado: "mostrada" | "bloqueada" | "error";
  motivo: string | null;
  revision: "bien" | "corregir" | null;
  comentario: string | null;
  revisada_en: string | null;
  created_at: string;
}

// `soloIdeas`: sin los pasos de los platos del menú (la familia los ve en la
// página de cada plato).
export function useRecetasIA(patientId: string | null | undefined, soloIdeas = false) {
  return useQuery({
    queryKey: ["recetas-ia", patientId, soloIdeas],
    enabled: !!patientId,
    queryFn: async () => {
      let q = supabase
        .from("recetas_ia")
        .select("id, patient_id, ingredientes, pedido, menu_opcion, recetas, estado, motivo, revision, comentario, revisada_en, created_at")
        .eq("patient_id", patientId!);
      if (soloIdeas) q = q.is("menu_opcion", null);
      const { data, error } = await q.order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as PedidoRecetaIA[];
    },
  });
}

export function useRevisarRecetaIA() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { id: string; revision: "bien" | "corregir"; comentario?: string }) => {
      const { error } = await supabase.rpc("revisar_receta_ia", { p_id: x.id, p_revision: x.revision, p_comentario: x.comentario?.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recetas-ia"] });
      qc.invalidateQueries({ queryKey: ["pendientes-clinicos"] });
    },
  });
}

// La función nutricion-ia: ideas con lo que hay en la refri, cuánto comió
// según la foto del plato, y el menú de la semana (para la clínica).
export type PedidoIA =
  | { accion: "refri"; patientId: string; texto?: string; foto?: { mime: string; base64: string } }
  | { accion: "perfil"; patientId: string }
  | { accion: "receta_menu"; patientId: string; menuId: string; opcion: string }
  | { accion: "plato"; patientId: string; foto: { mime: string; base64: string } }
  | { accion: "plato_antes"; patientId: string; foto: { mime: string; base64: string } }
  | { accion: "etiqueta"; patientId: string; foto: { mime: string; base64: string } }
  | { accion: "etiqueta_ingredientes"; patientId: string; etiquetaId: string; foto: { mime: string; base64: string } }
  | { accion: "menu"; patientId: string; semana: string }
  | { accion: "medicion"; patientId: string; path: string }
  | { accion: "resumen"; patientId: string };

export interface RespuestaIA {
  estado: "ok" | "bloqueada" | "sin_permiso" | "apagada" | "error";
  aviso?: string;
  recetas?: RecetaIA[];
  ingredientes?: string[];
  porcion?: number;
  perfil?: string;
  menu_id?: string;
  pedido_id?: string;
  revisada?: boolean;
  plato?: { alimentos: string[]; partes: PartesPlato; lo_bueno: string | null; sugerencia: string | null; alergias: string[]; aviso: string | null };
  etiqueta?: EtiquetaLeida;
  medicion?: { fecha: string | null; valores: Valores; rangos: Rangos };
}

export async function pedirNutricionIA(p: PedidoIA): Promise<RespuestaIA> {
  const { data, error } = await supabase.functions.invoke("nutricion-ia", { body: p });
  if (error) return { estado: "error", aviso: "No pudimos conectarnos. Probá de nuevo en un rato." };
  return data as RespuestaIA;
}

// Cómo se hace un plato del menú: se escribe una vez y queda guardado; el
// servidor lo rehace si cambian el plato o las indicaciones.
export function useRecetaMenu(patientId: string, menuId: string, opcion: string) {
  return useQuery({
    queryKey: ["receta-menu", patientId, menuId, opcion],
    queryFn: () => pedirNutricionIA({ accion: "receta_menu", patientId, menuId, opcion }),
    staleTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

// ─── Menú de la semana ───
export interface MenuSemana {
  id: string;
  patient_id: string;
  semana: string;
  // Leer siempre con normalizarMenu (menuNutricion.ts): hay menús viejos.
  contenido: unknown;
  estado: "borrador" | "aprobado" | "descartado";
  nota: string | null;
  aprobado_en: string | null;
  created_at: string;
}

export function useMenusSemana(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["menus-semana", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menus_semana")
        .select("id, patient_id, semana, contenido, estado, nota, aprobado_en, created_at")
        .eq("patient_id", patientId!)
        .neq("estado", "descartado")
        .order("semana", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as MenuSemana[];
    },
  });
}

export function useDecidirMenu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { id: string; estado: "aprobado" | "descartado"; contenido?: unknown; nota?: string }) => {
      const { error } = await supabase.rpc("decidir_menu", { p_id: x.id, p_estado: x.estado, p_contenido: x.contenido ?? null, p_nota: x.nota?.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menus-semana"] });
      qc.invalidateQueries({ queryKey: ["pendientes-clinicos"] });
    },
  });
}

// ─── Indicaciones de las recetas (la nutricionista las revisa) ───
export interface RecetaDietas {
  id: string;
  codigo: string | null;
  titulo: string;
  apto_dietas: string[] | null;
  apto_dietas_revisado: boolean;
  apto_dietas_revisado_en: string | null;
}
export function useRecetasDietas(enabled = true) {
  return useQuery({
    queryKey: ["recetas-dietas"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("media_resources")
        .select("id, codigo, titulo, apto_dietas, apto_dietas_revisado, apto_dietas_revisado_en, extras")
        .eq("modulo", "nutricion")
        .eq("activo", true)
        .order("codigo");
      if (error) throw error;
      return ((data ?? []) as (RecetaDietas & { extras: { modo?: string } | null })[]).filter((r) => r.extras?.modo !== "interactiva");
    },
  });
}
export function useRevisarDietas() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { id: string; dietas: string[] }) => {
      const { error } = await supabase.rpc("revisar_apto_dietas", { p_resource: x.id, p_dietas: x.dietas });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recetas-dietas"] });
      qc.invalidateQueries({ queryKey: ["media-resources"] });
    },
  });
}
