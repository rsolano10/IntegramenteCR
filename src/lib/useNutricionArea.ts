import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { pedirReprogramarAvisos } from "./avisosLocales";
import type { MetaPeso, Rangos, Valores } from "./composicion";
import type { ValoresEtiqueta } from "./etiqueta";
import type { ContenidoMenu, Momento } from "./menuNutricion";

// Datos del área de Nutrición (migración 20261230000000_area_nutricion.sql).
// La clínica la activa por persona; la familia ve solo lo confirmado y lo
// aprobado (lo garantiza la base, no esta pantalla).

export interface AreaNutricion {
  patient_id: string;
  activa: boolean;
  activada_en: string | null;
  indicaciones: string | null;
  meta_peso: MetaPeso | null;
  metas: string[];
  proxima_consulta: string | null;
  // HH:MM:SS, si la clínica la anotó.
  proxima_hora: string | null;
}
export function useAreaNutricion(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["nutricion-area", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("nutricion_area").select("patient_id, activa, activada_en, indicaciones, meta_peso, metas, proxima_consulta, proxima_hora").eq("patient_id", patientId!).maybeSingle();
      if (error) throw error;
      return (data ?? null) as AreaNutricion | null;
    },
  });
}

const CLAVES = ["nutricion-area", "composicion", "resumenes-nutricion", "menus-semana", "nutricion-notas", "nutricion-persona", "pendientes-clinicos"];
function useAccion<T>(fn: (x: T) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of CLAVES) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}
async function rpc(nombre: string, args: Record<string, unknown>) {
  const { error } = await supabase.rpc(nombre, args);
  if (error) throw error;
}

export const useActivarNutricion = () => useAccion((x: { patientId: string; activa: boolean }) => rpc("activar_nutricion", { p_patient: x.patientId, p_activa: x.activa }));
export const useGuardarArea = () =>
  useAccion((x: { patientId: string; indicaciones: string; metaPeso: MetaPeso | null; metas: string[]; proxima: string | null; hora: string | null }) =>
    rpc("guardar_nutricion_area", { p_patient: x.patientId, p_indicaciones: x.indicaciones, p_meta_peso: x.metaPeso, p_metas: x.metas, p_proxima: x.proxima || null, p_hora: (x.proxima && x.hora) || null }),
  );

// ─── Notas internas ───
export interface NotaNutricion {
  id: string;
  texto: string;
  created_at: string;
  autor_id: string | null;
  autor: { nombre: string } | null;
}
export function useNotasNutricion(patientId: string) {
  return useQuery({
    queryKey: ["nutricion-notas", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("nutricion_notas").select("id, texto, created_at, autor_id, autor:profiles!nutricion_notas_autor_id_fkey(nombre)").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as NotaNutricion[];
    },
  });
}
export const useAgregarNota = () =>
  useAccion(async (x: { patientId: string; texto: string }) => {
    const { error } = await supabase.from("nutricion_notas").insert({ patient_id: x.patientId, texto: x.texto.trim() });
    if (error) throw error;
  });

// ─── Composición corporal ───
export interface Composicion {
  id: string;
  patient_id: string;
  fecha: string;
  archivo_path: string | null;
  archivo_mime: string | null;
  valores: Valores;
  rangos: Rangos;
  leida_ia: boolean;
  estado: "borrador" | "confirmada";
  nota_familia: string | null;
  created_at: string;
}
// De la más nueva a la más vieja.
export function useComposicion(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["composicion", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("composicion_corporal")
        .select("id, patient_id, fecha, archivo_path, archivo_mime, valores, rangos, leida_ia, estado, nota_familia, created_at")
        .eq("patient_id", patientId!)
        .order("fecha", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return (data ?? []) as Composicion[];
    },
  });
}

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/png": "png", "image/webp": "webp", "image/jpeg": "jpg" };
// El original se guarda tal cual; si la foto viene en otro formato (HEIC del
// iPhone) o pesa mucho, se convierte a JPEG.
async function prepararArchivo(f: File): Promise<Blob> {
  if (EXT[f.type] && f.size < 8_000_000) return f;
  if (f.type === "application/pdf") throw new Error("El PDF pesa demasiado (hasta 8 MB).");
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(f);
  } catch {
    throw new Error("No se pudo abrir ese archivo. Usá una foto (JPG o PNG) o un PDF.");
  }
  const k = Math.min(1, 2600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo preparar la foto."))), "image/jpeg", 0.92));
}

export function useSubirComposicion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (x: { patientId: string; archivo: File | null }) => {
      let path: string | null = null;
      let mime: string | null = null;
      if (x.archivo) {
        const b = await prepararArchivo(x.archivo);
        mime = b.type;
        path = `${x.patientId}/${crypto.randomUUID()}.${EXT[mime] ?? "jpg"}`;
        const { error } = await supabase.storage.from("mediciones").upload(path, b, { contentType: mime, upsert: false });
        if (error) throw error;
      }
      const { data, error } = await supabase.rpc("crear_composicion", { p_patient: x.patientId, p_path: path, p_mime: mime });
      if (error) {
        if (path) await supabase.storage.from("mediciones").remove([path]);
        throw error;
      }
      return { id: data as string, path };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["composicion"] }),
  });
}
export const useConfirmarComposicion = () =>
  useAccion((x: { id: string; fecha: string; valores: Valores; rangos: Rangos; nota: string }) => rpc("confirmar_composicion", { p_id: x.id, p_fecha: x.fecha, p_valores: x.valores, p_rangos: x.rangos, p_nota: x.nota }));
export const useBorrarComposicion = () =>
  useAccion(async (x: { id: string; path: string | null }) => {
    await rpc("borrar_composicion", { p_id: x.id });
    if (x.path) await supabase.storage.from("mediciones").remove([x.path]);
  });
export function useArchivoMedicion(path: string | null) {
  return useQuery({
    queryKey: ["archivo-medicion", path],
    enabled: !!path,
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("mediciones").createSignedUrl(path!, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

// ─── Resúmenes ───
export interface ContenidoResumen {
  // Lo primero que lee la familia, en pocas palabras (los de antes no la traen).
  frase?: string;
  estado: string;
  cambios: string;
  siguiente: string;
}
export interface ResumenNutricion {
  id: string;
  contenido: ContenidoResumen;
  con_ia: boolean;
  estado: "borrador" | "aprobado" | "descartado";
  aprobado_en: string | null;
  created_at: string;
}
export function useResumenesNutricion(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["resumenes-nutricion", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("resumenes_nutricion").select("id, contenido, con_ia, estado, aprobado_en, created_at").eq("patient_id", patientId!).neq("estado", "descartado").order("created_at", { ascending: false }).limit(24);
      if (error) throw error;
      return (data ?? []) as ResumenNutricion[];
    },
  });
}
export const useDecidirResumen = () =>
  useAccion((x: { id: string; estado: "aprobado" | "descartado"; contenido: ContenidoResumen }) => rpc("decidir_resumen_nutricion", { p_id: x.id, p_estado: x.estado, p_contenido: x.contenido }));
export const useCrearResumen = () => useAccion((x: { patientId: string }) => rpc("crear_resumen_nutricion", { p_patient: x.patientId }));

// ─── Menú y elecciones ───
export const useGuardarMenu = () =>
  useAccion((x: { id: string | null; patientId: string; semana: string; contenido: ContenidoMenu; nota: string }) =>
    rpc("guardar_menu", { p_id: x.id, p_patient: x.patientId, p_semana: x.semana, p_contenido: x.contenido, p_nota: x.nota }),
  );

export interface Eleccion {
  fecha: string;
  momento: Momento;
  opcion: string;
  del_menu: boolean;
}
export function useElecciones(patientId: string | null | undefined) {
  return useQuery({
    queryKey: ["menu-elecciones", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_elecciones").select("fecha, momento, opcion, del_menu").eq("patient_id", patientId!).order("fecha", { ascending: false }).limit(150);
      if (error) throw error;
      return (data ?? []) as Eleccion[];
    },
  });
}
export function useElegirComida() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (x: { patientId: string; fecha: string; momento: Momento; opcion: string | null; delMenu?: boolean }) =>
      rpc("elegir_comida", { p_patient: x.patientId, p_fecha: x.fecha, p_momento: x.momento, p_opcion: x.opcion, p_del_menu: x.delMenu ?? true }),
    onMutate: async (x) => {
      const key = ["menu-elecciones", x.patientId];
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Eleccion[]>(key);
      const resto = (prev ?? []).filter((e) => !(e.fecha === x.fecha && e.momento === x.momento));
      qc.setQueryData<Eleccion[]>(key, x.opcion == null ? resto : [{ fecha: x.fecha, momento: x.momento, opcion: x.opcion, del_menu: x.delMenu ?? true }, ...resto]);
      return { prev, key };
    },
    onError: (_e, _x, c) => c && qc.setQueryData(c.key, c.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["menu-elecciones"] });
      // Al completar el día, el teléfono avisa que ya se puede evaluar.
      pedirReprogramarAvisos();
    },
  });
}

// ─── Platos que miró la IA (solo el equipo) ───
export interface PartesPlato {
  verduras: number;
  proteina: number;
  harinas: number;
}
export interface PlatoIA {
  id: string;
  alimentos: string[];
  partes: PartesPlato;
  sugerencia: string | null;
  estimacion: { kcal: number; proteina_g: number } | null;
  created_at: string;
}
export function usePlatosIA(patientId: string) {
  return useQuery({
    queryKey: ["platos-ia", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("platos_ia").select("id, alimentos, partes, sugerencia, estimacion, created_at").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return (data ?? []) as PlatoIA[];
    },
  });
}

// ─── Etiquetas leídas (la familia y el equipo) ───
export interface EtiquetaLeida {
  id: string;
  patient_id: string;
  producto: string | null;
  valores: ValoresEtiqueta;
  corregida: boolean;
  created_at: string;
}
export function useEtiquetas(patientId: string) {
  return useQuery({
    queryKey: ["etiquetas", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("etiquetas_leidas").select("id, patient_id, producto, valores, corregida, created_at").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as EtiquetaLeida[];
    },
  });
}
export function useCorregirEtiqueta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (x: { id: string; patientId: string; valores: ValoresEtiqueta; producto: string | null }) => rpc("corregir_etiqueta", { p_id: x.id, p_valores: x.valores, p_producto: x.producto }),
    onSuccess: (_, x) => qc.invalidateQueries({ queryKey: ["etiquetas", x.patientId] }),
  });
}
export function useBorrarEtiqueta(patientId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: string) => rpc("borrar_etiqueta", { p_id: id }), onSuccess: () => qc.invalidateQueries({ queryKey: ["etiquetas", patientId] }) });
}

// La clínica confirma o descarta lo que contó la familia de su alimentación.
export function useRevisarIndicacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (x: { patientId: string; clave: string; aplica: boolean; alergias?: string[] }) => rpc("revisar_indicacion", { p_patient: x.patientId, p_clave: x.clave, p_aplica: x.aplica, p_alergias: x.alergias ?? null }),
    onSuccess: () => {
      for (const k of ["perfil-recursos", "pendientes-clinicos"]) qc.invalidateQueries({ queryKey: [k] });
    },
  });
}

// «Mis datos»: lo confirmado y lo aprobado de Nutrición, para el informe.
export interface NutricionExportada {
  nombre: string;
  indicaciones: string | null;
  medidas: { fecha: string; peso_kg: number | null; pantorrilla_cm: number | null }[];
  mediciones: { fecha: string; valores: Valores; nota: string | null }[];
  resumenes: { fecha: string; contenido: ContenidoResumen }[];
  comidas: unknown[];
  agua: unknown[];
  elecciones: unknown[];
  platos: unknown[];
  etiquetas?: unknown[];
  notas_del_equipo: { fecha: string; texto: string }[];
}
export function useMiNutricionExportada() {
  return useQuery({
    queryKey: ["exportar-mi-nutricion"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("exportar_mi_nutricion");
      if (error) throw error;
      return (data ?? []) as NutricionExportada[];
    },
  });
}
