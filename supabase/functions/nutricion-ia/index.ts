// nutricion-ia (evaluación de nutrición, 2026-12-23). Tres pedidos:
//
//   refri  La familia: con una lista o una foto de lo que hay en casa, 2 o 3
//          recetas en las tres partes (Alistarse / Manos a la obra / Cómo
//          nos fue). Con permiso «ia_cocina». Se guardan en recetas_ia (la
//          foto no) para que la nutricionista las revise.
//   plato  La familia: una foto del plato al terminar → cuánto comió
//          (0/25/50/75/100). La familia lo confirma. La foto no se guarda.
//   plato_antes  La familia: una foto del plato servido → qué lleva, cómo
//          está repartido y una sola sugerencia. La estimación de energía y
//          proteína queda en platos_ia, solo para el equipo: a la familia no
//          se le devuelve. La foto no se guarda.
//   menu   La clínica: un menú de 7 días en borrador (menus_semana), con
//          opciones por comida. La familia lo ve solo cuando la nutricionista
//          lo aprueba. Con el permiso «ia_equipo» de la familia.
//   medicion  La clínica: lee el informe de composición corporal (foto o
//          PDF del bucket «mediciones») y devuelve los valores. No guarda
//          nada: la nutricionista los revisa y confirma.
//   resumen   La clínica: resumen del estado y los cambios, en borrador.
//
// refri, plato_antes, menu, medicion y resumen necesitan Nutrición activa.
//
// Seguridad (igual que reglasRecursos.ts → dietaBloquea): con dieta renal,
// de potasio, con restricción de líquidos, riesgo de desnutrición o
// disfagia sin textura indicada, la IA no propone recetas ni menús: lo hace
// la nutricionista. Las alergias cargadas se le dicen al modelo y además se
// descarta toda receta que nombre el alérgeno. Se envían solo datos de
// alimentación, nunca el nombre ni identificaciones.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { controlServicios } from "../_shared/control.ts";
import { registrarUso, tokensGemini } from "../_shared/uso.ts";
import { CLAVES_IA } from "../_shared/composicion.ts";
import { fetchGemini, esSaturacion } from "../_shared/gemini.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
const GEMINI_MODEL = "gemini-3.6-flash";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type Foto = { mime: string; base64: string };
type Pedido =
  | { accion: "refri"; patientId: string; ingredientes?: string[]; foto?: Foto }
  | { accion: "plato"; patientId: string; foto: Foto }
  | { accion: "plato_antes"; patientId: string; foto: Foto }
  | { accion: "menu"; patientId: string; semana: string }
  | { accion: "medicion"; patientId: string; path: string }
  | { accion: "resumen"; patientId: string };
const ACCIONES = ["refri", "plato", "plato_antes", "menu", "medicion", "resumen"];
const MOMENTOS = ["desayuno", "merienda_manana", "almuerzo", "merienda_tarde", "cena"] as const;

interface Flags {
  alergias?: Record<string, boolean>;
  disfagia?: boolean;
  textura_prescrita?: string | null;
  restriccion_liquidos?: boolean;
  potasio?: boolean;
  sodio?: boolean;
  renal?: boolean;
  diabetes?: boolean;
  anticoagulantes?: boolean;
  celiaquia?: boolean;
  desnutricion?: boolean;
  gota?: boolean;
}

const ALERGENOS: Record<string, { nombre: string; palabras: RegExp }> = {
  pescado: { nombre: "pescado y mariscos", palabras: /pescad|atún|atun|sardin|tilapia|salm[oó]n|corvina|camar[oó]n|marisco|bacalao/i },
  frutos_secos: { nombre: "frutos secos y maní", palabras: /man[ií]\b|nuez|nueces|almendra|marañ[oó]n|pistach|avellana|mantequilla de man/i },
  huevo: { nombre: "huevo", palabras: /huevo|mayonesa/i },
  leche: { nombre: "leche y derivados", palabras: /leche|queso|yogur|natilla|mantequilla(?! de man)|crema dulce|suero/i },
};

const IDDSI: Record<string, string> = {
  "7EC": "fácil de masticar (blando, nada duro, fibroso ni crujiente)",
  "6": "suave y en trozos de 1,5 cm que se aplastan con el tenedor",
  "5": "picado fino (4 mm) y húmedo, sin líquido suelto",
  "4": "puré liso, sin grumos",
  "3": "licuado espeso",
  L1: "líquidos ligeramente espesos",
  L2: "líquidos levemente espesos",
  L3: "líquidos moderadamente espesos",
  L4: "líquidos muy espesos",
};
function textoTextura(t: string | null | undefined): string | null {
  if (!t) return null;
  const partes = t.split("|").map((x) => IDDSI[x] ?? (x === "7" || x === "L0" ? null : x)).filter(Boolean);
  return partes.length ? partes.join("; ") : null;
}

// Por qué la IA no debe proponer comidas a esta persona (o null).
function bloqueo(f: Flags): string | null {
  if (f.renal || f.potasio) return "Por su alimentación para los riñones, las ideas de comida las da la nutricionista. Escribile por WhatsApp.";
  if (f.restriccion_liquidos) return "Por su restricción de líquidos, las ideas de comida las da la nutricionista. Escribile por WhatsApp.";
  if (f.desnutricion) return "Por su riesgo de desnutrición, la nutricionista arma su alimentación. Escribile por WhatsApp.";
  if (f.disfagia && !f.textura_prescrita) return "Como le cuesta tragar y todavía no hay una textura indicada, primero tiene que valorarlo un profesional. Escribile al equipo por WhatsApp.";
  return null;
}

function indicaciones(f: Flags, a: Record<string, unknown>): string[] {
  const out: string[] = [];
  const al = Object.entries(f.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGENOS[k]?.nombre ?? k);
  if (al.length) out.push(`ALERGIA (nunca incluir): ${al.join(", ")}.`);
  if (f.diabetes) out.push("Diabetes: sin azúcar agregada, porciones moderadas de harinas, preferir integrales y fibra.");
  if (f.sodio) out.push("Baja en sal: sin cubitos ni consomé, sin embutidos ni enlatados salados; sabor con olores frescos.");
  if (f.celiaquia) out.push("Sin gluten: nada de trigo, cebada, centeno ni avena común.");
  if (f.anticoagulantes) out.push("Toma anticoagulantes: mantener estable la cantidad de hojas verdes; no agregar grandes cantidades de golpe.");
  if (f.gota) out.push("Gota: evitar vísceras, mariscos y exceso de carnes rojas.");
  const tex = textoTextura(f.textura_prescrita);
  if (tex) out.push(`Textura indicada por su profesional: ${tex}. Todas las recetas deben adaptarse a esa textura y explicarlo en "textura".`);
  else if (Array.isArray(a.dificultades_alimentacion) && a.dificultades_alimentacion.includes("masticar")) out.push("Le cuesta masticar: preferir preparaciones blandas.");
  const ind = Array.isArray(a.indicaciones_alimentarias) ? (a.indicaciones_alimentarias as string[]) : [];
  if (ind.includes("colesterol")) out.push("Colesterol o triglicéridos: poca grasa saturada, sin frituras.");
  if (a.otra_indicacion_alimentaria) out.push(`Otra indicación de la familia: ${String(a.otra_indicacion_alimentaria).slice(0, 200)}.`);
  return out;
}

function gustos(a: Record<string, unknown>): string {
  const p = Array.isArray(a.preferencias_alimentarias) ? (a.preferencias_alimentarias as string[]).filter((x) => x !== "otra") : [];
  const otra = a.preferencias_alimentarias_otra ? `, ${String(a.preferencias_alimentarias_otra).slice(0, 120)}` : "";
  return p.length || otra ? `Le gusta: ${p.join(", ").replaceAll("_", " ")}${otra}.` : "";
}

const ESQ_RECETAS = {
  type: "OBJECT",
  properties: {
    ingredientes_vistos: { type: "ARRAY", items: { type: "STRING" } },
    recetas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          titulo: { type: "STRING" },
          porque: { type: "STRING" },
          ingredientes: { type: "ARRAY", items: { type: "STRING" } },
          alistarse: { type: "ARRAY", items: { type: "STRING" } },
          pasos: { type: "ARRAY", items: { type: "STRING" } },
          como_nos_fue: { type: "STRING" },
          textura: { type: "STRING", nullable: true },
          del_menu: { type: "BOOLEAN", nullable: true },
        },
        required: ["titulo", "porque", "ingredientes", "alistarse", "pasos", "como_nos_fue"],
      },
    },
  },
  required: ["ingredientes_vistos", "recetas"],
};
const ESQ_PLATO = {
  type: "OBJECT",
  properties: { es_plato: { type: "BOOLEAN" }, porcion: { type: "INTEGER" } },
  required: ["es_plato", "porcion"],
};
const ESQ_OPCIONES = {
  type: "ARRAY",
  items: { type: "OBJECT", properties: { nombre: { type: "STRING" }, porcion: { type: "STRING" } }, required: ["nombre", "porcion"] },
};
const ESQ_MENU = {
  type: "OBJECT",
  properties: {
    dias: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { dia: { type: "STRING" }, ...Object.fromEntries(MOMENTOS.map((m) => [m, ESQ_OPCIONES])) },
        required: ["dia", ...MOMENTOS],
      },
    },
    notas: { type: "ARRAY", items: { type: "STRING" } },
    compras: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["dias", "notas", "compras"],
};
const ESQ_PLATO_ANTES = {
  type: "OBJECT",
  properties: {
    es_plato: { type: "BOOLEAN" },
    alimentos: { type: "ARRAY", items: { type: "STRING" } },
    verduras: { type: "INTEGER" },
    proteina: { type: "INTEGER" },
    harinas: { type: "INTEGER" },
    lo_bueno: { type: "STRING" },
    sugerencia: { type: "STRING" },
    kcal: { type: "INTEGER" },
    proteina_g: { type: "INTEGER" },
  },
  required: ["es_plato", "alimentos", "verduras", "proteina", "harinas", "lo_bueno", "sugerencia", "kcal", "proteina_g"],
};
const CLAVE = { type: "STRING", enum: CLAVES_IA.map(([k]) => k) };
const ESQ_MEDICION = {
  type: "OBJECT",
  properties: {
    es_informe: { type: "BOOLEAN" },
    fecha: { type: "STRING", nullable: true },
    valores: { type: "ARRAY", items: { type: "OBJECT", properties: { clave: CLAVE, valor: { type: "NUMBER" } }, required: ["clave", "valor"] } },
    rangos: { type: "ARRAY", items: { type: "OBJECT", properties: { clave: CLAVE, min: { type: "NUMBER" }, max: { type: "NUMBER" } }, required: ["clave", "min", "max"] } },
  },
  required: ["es_informe", "valores", "rangos"],
};
const ESQ_RESUMEN = {
  type: "OBJECT",
  properties: { estado: { type: "STRING" }, cambios: { type: "STRING" }, siguiente: { type: "STRING" } },
  required: ["estado", "cambios", "siguiente"],
};

const REGLAS_TEXTO = `Escribí en español de Costa Rica con voseo (usá «cortá», «serví», «ofrecele»; nunca «usted» ni «tú»). Frases cortas y claras, para una familia que cuida a una persona mayor. Comida casera costarricense, barata y fácil. Nunca hables de calorías, de bajar de peso ni de enfermedades; nunca recomiendes medicamentos ni suplementos. No uses guiones largos.`;

async function gemini(partes: unknown[], esquema: unknown, funcion: string, patientId: string, conf: { temperature?: number; maxOutputTokens?: number } = {}): Promise<unknown> {
  const res = await fetchGemini(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: partes }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 8192, ...conf, thinkingConfig: { thinkingLevel: "low" }, responseMimeType: "application/json", responseSchema: esquema },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  await registrarUso({ servicio: "gemini", funcion, ...tokensGemini(data), patient_id: patientId });
  const fin = data?.candidates?.[0]?.finishReason;
  if (fin && fin !== "STOP") throw new Error(`Respuesta incompleta de Gemini (${fin}).`);
  const raw = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  return JSON.parse(raw);
}

const foto = (f: Foto) => ({ inline_data: { mime_type: f.mime === "image/png" ? "image/png" : "image/jpeg", data: f.base64 } });
const fotoValida = (f?: Foto) => !!f && typeof f.base64 === "string" && f.base64.length > 100 && f.base64.length < 4_000_000;
const limpiar = (xs: unknown, max: number, largo = 200) => (Array.isArray(xs) ? xs.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, max).map((x) => x.trim().slice(0, largo)) : []);

async function datosPersona(admin: SupabaseClient, patientId: string) {
  const [{ data: p }, { data: oa }] = await Promise.all([
    admin.from("patients").select("nutricion").eq("id", patientId).maybeSingle(),
    admin.from("onboarding_answers").select("answers").eq("patient_id", patientId).maybeSingle(),
  ]);
  return { flags: ((p?.nutricion ?? {}) as Flags) || {}, answers: ((oa?.answers ?? {}) as Record<string, unknown>) || {} };
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const hoyCR = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);

// Lo que propone el menú aprobado para hoy y mañana.
async function comidasDelMenu(admin: SupabaseClient, patientId: string): Promise<string[]> {
  const { data } = await admin.from("menus_semana").select("contenido").eq("patient_id", patientId).eq("estado", "aprobado").lte("semana", hoyCR()).order("semana", { ascending: false }).limit(1).maybeSingle();
  const dias = ((data?.contenido as { dias?: Record<string, unknown>[] } | undefined)?.dias ?? []) as Record<string, unknown>[];
  const i = (new Date(`${hoyCR()}T12:00:00Z`).getUTCDay() + 6) % 7;
  const out: string[] = [];
  for (const d of [dias[i], dias[(i + 1) % 7]]) {
    const c = ((d?.comidas ?? d) as Record<string, unknown>) ?? {};
    for (const m of ["desayuno", "almuerzo", "cena"]) for (const o of Array.isArray(c[m]) ? (c[m] as { nombre?: string }[]) : [c[m]]) {
      const n = typeof o === "string" ? o : (o as { nombre?: string } | null)?.nombre;
      if (n) out.push(String(n).slice(0, 120));
    }
  }
  return [...new Set(out)].slice(0, 14);
}

function aBase64(b: Uint8Array): string {
  let t = "";
  for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(t);
}

async function leerMedicion(admin: SupabaseClient, patientId: string, path: string) {
  if (typeof path !== "string" || !path.startsWith(`${patientId}/`) || path.includes("..")) return { estado: "error", aviso: "Archivo inválido." };
  const { data: archivo, error } = await admin.storage.from("mediciones").download(path);
  if (error || !archivo) return { estado: "error", aviso: "No encontramos el archivo." };
  const mime = ["application/pdf", "image/png", "image/webp"].includes(archivo.type) ? archivo.type : "image/jpeg";
  const prompt = `Este es el informe de una máquina de composición corporal (bioimpedancia). Transcribí los valores impresos, exactamente como están, con todos sus decimales. No calcules, no completes y no adivines: si un valor no se lee con seguridad, no lo incluyas.
Si no es un informe de composición corporal, es_informe = false.
"fecha": la fecha de la prueba, en formato AAAA-MM-DD (null si no se ve).
"valores": uno por cada clave que encuentres. Ojo con izquierda y derecha: en los dibujos del cuerpo y en la tabla de impedancia las columnas pueden venir en distinto orden; guiate por el rótulo escrito. En los dibujos cada zona tiene tres números: usá el primero, en kg (no el porcentaje ni el valor estándar).
"rangos": el rango óptimo impreso, solo para las claves que lo traen.
Claves:
${CLAVES_IA.map(([k, d]) => `- ${k}: ${d}`).join("\n")}`;
  const r = (await gemini([{ text: prompt }, { inline_data: { mime_type: mime, data: aBase64(new Uint8Array(await archivo.arrayBuffer())) } }], ESQ_MEDICION, "nutricion_medicion", patientId, { temperature: 0, maxOutputTokens: 12000 })) as {
    es_informe: boolean;
    fecha?: string | null;
    valores: { clave: string; valor: number }[];
    rangos: { clave: string; min: number; max: number }[];
  };
  if (!r.es_informe || !r.valores?.length) return { estado: "error", aviso: "No reconocimos un informe de composición corporal. Probá con una foto más clara o anotá los valores a mano." };
  const claves = new Set(CLAVES_IA.map(([k]) => k));
  const fecha = r.fecha && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) && r.fecha <= hoyCR() ? r.fecha : null;
  return {
    estado: "ok",
    medicion: {
      fecha,
      valores: Object.fromEntries(r.valores.filter((x) => claves.has(x.clave) && Number.isFinite(x.valor)).map((x) => [x.clave, x.valor])),
      rangos: Object.fromEntries((r.rangos ?? []).filter((x) => claves.has(x.clave) && Number.isFinite(x.min) && Number.isFinite(x.max) && x.max > x.min).map((x) => [x.clave, [x.min, x.max]])),
    },
  };
}

async function armarResumen(admin: SupabaseClient, patientId: string, autor: string, answers: Record<string, unknown>) {
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const [{ data: comp }, { data: area }, { data: ingesta }, { data: agua }, { data: medidas }] = await Promise.all([
    admin.from("composicion_corporal").select("fecha, valores").eq("patient_id", patientId).eq("estado", "confirmada").order("fecha", { ascending: false }).limit(8),
    admin.from("nutricion_area").select("meta_peso, metas").eq("patient_id", patientId).maybeSingle(),
    admin.from("ingesta_comidas").select("porcion").eq("patient_id", patientId).gte("fecha", desde),
    admin.from("hidratacion_dia").select("vasos").eq("patient_id", patientId).gte("fecha", desde),
    admin.from("medidas_nutricion").select("fecha, peso_kg").eq("patient_id", patientId).not("peso_kg", "is", null).order("fecha", { ascending: false }).limit(10),
  ]);
  if (!comp?.length && !medidas?.length) return { estado: "error", aviso: "Todavía no hay mediciones confirmadas para resumir." };
  const USAR = ["peso", "esqueletica_kg", "muscular_kg", "grasa_pct", "agua_kg", "smi", "grasa_visceral"];
  const filas = [...(comp ?? [])].reverse().map((c) => `${c.fecha}: ${USAR.filter((k) => (c.valores as Record<string, number>)[k] != null).map((k) => `${k} ${(c.valores as Record<string, number>)[k]}`).join(", ")}`);
  const prom = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const comio = prom((ingesta ?? []).map((i) => i.porcion as number));
  const vasos = prom((agua ?? []).map((a) => a.vasos as number));
  const prompt = `Escribí en español de Costa Rica con voseo, en frases cortas y cálidas, para la familia de una persona mayor (o para ella misma). Lo va a revisar su nutricionista antes de mostrarlo.
Es un resumen para motivar, pero sin mentir: usá solo estos datos, no inventes causas, no diagnostiques, no prometas resultados y no escondas un cambio desfavorable; decilo con calma y como algo para conversar con la nutricionista. Perder músculo nunca es una buena noticia, aunque baje el peso. Cambios de menos de medio kilo o de un punto de grasa se cuentan como «se mantiene». No menciones calorías, enfermedades, medicamentos ni suplementos. No uses guiones largos.
Mediciones de la clínica, de la más vieja a la más nueva:
${filas.join("\n") || "Ninguna."}
${!comp?.length ? `Peso anotado en casa: ${[...(medidas ?? [])].reverse().map((m) => `${m.fecha}: ${m.peso_kg} kg`).join("; ")}.` : ""}
Meta con el peso: ${area?.meta_peso ?? "sin definir (no opines si el cambio de peso es bueno o malo)"}.
${(area?.metas as string[] | undefined)?.length ? `Otras metas: ${(area!.metas as string[]).join("; ")}.` : ""}
${comio != null ? `En el último mes comió en promedio el ${comio} % de lo servido, en ${ingesta!.length} comidas anotadas.` : "Casi no hay comidas anotadas este mes."}
${vasos != null ? `Agua: ${vasos} vasos por día en promedio, los días anotados.` : ""}
${gustos(answers)}
"estado": cómo está hoy (2 o 3 frases). "cambios": qué cambió desde la primera y desde la última medición (2 o 3 frases; si hay una sola, decí que es el punto de partida). "siguiente": uno o dos pasos sencillos para las próximas semanas, sin cambiar lo que indicó la nutricionista.`;
  const r = (await gemini([{ text: prompt }], ESQ_RESUMEN, "nutricion_resumen", patientId)) as Record<string, string>;
  const contenido = { estado: String(r.estado ?? "").slice(0, 900), cambios: String(r.cambios ?? "").slice(0, 900), siguiente: String(r.siguiente ?? "").slice(0, 900) };
  // Un solo borrador a la vez.
  await admin.from("resumenes_nutricion").update({ estado: "descartado" }).eq("patient_id", patientId).eq("estado", "borrador");
  const { data: fila, error } = await admin.from("resumenes_nutricion").insert({ patient_id: patientId, contenido, creado_por: autor }).select("id").single();
  if (error) throw error;
  return { estado: "ok", resumen_id: fila.id };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "No autenticado." }, 401);
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return json({ error: "No autenticado." }, 401);
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  let p: Pedido;
  try {
    p = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido." }, 400);
  }
  if (!p?.patientId || !ACCIONES.includes(p.accion)) return json({ error: "Faltan datos." }, 400);

  const { data: vinculado } = await userClient.rpc("vinculado_a", { p_patient: p.patientId });
  if (!vinculado) return json({ estado: "error", aviso: "No tenés acceso a esta persona." }, 403);
  if (!GEMINI_API_KEY) return json({ estado: "error", aviso: "La IA no está configurada." });
  const control = await controlServicios();
  const { flags, answers } = await datosPersona(admin, p.patientId);
  if (p.accion !== "plato") {
    const { data: activa } = await admin.rpc("nutricion_activa", { p_patient: p.patientId });
    if (!activa) return json({ estado: "error", aviso: "Nutrición no está activa para esta persona." });
  }
  const alergias = Object.entries(flags.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGENOS[k]).filter(Boolean);
  const conAlergeno = (t: string) => alergias.some((a) => a.palabras.test(t));

  try {
    // ─── La clínica: menú, medición y resumen ───
    if (p.accion === "menu" || p.accion === "medicion" || p.accion === "resumen") {
      const { data: caller } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (caller?.role !== "profesional") return json({ estado: "error", aviso: "Solo el equipo clínico." }, 403);
      if (!control.ia_clinica) return json({ estado: "apagada", aviso: "La IA de la clínica está apagada desde Administración." });
      const { data: conIA } = await admin.rpc("consentimiento_paciente", { p_patient: p.patientId, p_tipo: "ia_equipo" });
      if (!conIA) return json({ estado: "sin_permiso", aviso: "La familia no autorizó el uso de IA para el equipo: completalo a mano." });
      if (p.accion === "medicion") return json(await leerMedicion(admin, p.patientId, p.path));
      if (p.accion === "resumen") return json(await armarResumen(admin, p.patientId, user.id, answers));

      const motivo = bloqueo(flags);
      if (motivo) return json({ estado: "bloqueada", aviso: "Por sus indicaciones (renal, líquidos, desnutrición o disfagia sin textura), el menú lo arma la nutricionista sin IA." });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.semana)) return json({ error: "Semana inválida." }, 400);
      const prompt = `${REGLAS_TEXTO}
Armá un menú de 7 días (lunes a domingo) para una persona mayor que vive en Costa Rica, con desayuno, merienda de la mañana, almuerzo, merienda de la tarde y cena.
En desayuno, almuerzo y cena proponé 2 opciones equivalentes entre sí (parecidas en proteína y en harinas), para que la familia elija; en las meriendas, 1 o 2.
Cada opción: "nombre" en una línea corta y "porcion" en medidas de la casa («1 taza», «2 cucharadas», «1 trozo del tamaño de la palma»), nunca en gramos.
Variado, con frutas, vegetales, leguminosas y proteína en las tres comidas principales; preparaciones conocidas y sencillas.
${indicaciones(flags, answers).join("\n")}
${gustos(answers)}
En "notas", 2 o 3 recomendaciones breves para la familia (horarios, compañía en la mesa, agua). En "compras", lo que hay que comprar para la semana, sin repetir.`;
      const r = (await gemini([{ text: prompt }], ESQ_MENU, "nutricion_menu", p.patientId, { maxOutputTokens: 20000 })) as { dias: Record<string, unknown>[]; notas: string[]; compras: string[] };
      let quitadas = 0;
      const dias = (r.dias ?? []).slice(0, 7).map((d, i) => ({
        dia: DIAS[i],
        comidas: Object.fromEntries(
          MOMENTOS.map((m) => [
            m,
            (Array.isArray(d[m]) ? (d[m] as { nombre?: string; porcion?: string }[]) : [])
              .map((o) => ({ nombre: String(o?.nombre ?? "").trim().slice(0, 200), porcion: String(o?.porcion ?? "").trim().slice(0, 120) }))
              .filter((o) => {
                if (!o.nombre) return false;
                if (!conAlergeno(o.nombre)) return true;
                quitadas++;
                return false;
              })
              .slice(0, 3),
          ]),
        ),
      }));
      if (dias.length < 7) throw new Error("Menú incompleto.");
      const { data: fila, error } = await admin
        .from("menus_semana")
        .insert({ patient_id: p.patientId, semana: p.semana, contenido: { dias, notas: limpiar(r.notas, 4), compras: limpiar(r.compras, 50, 80).filter((x) => !conAlergeno(x)) }, creado_por: user.id })
        .select("id")
        .single();
      if (error) throw error;
      return json({ estado: "ok", menu_id: fila.id, ...(quitadas ? { aviso: `Quitamos ${quitadas} ${quitadas === 1 ? "opción" : "opciones"} por sus alergias: revisá si quedó alguna comida vacía.` } : {}) });
    }

    // ─── Familia: ideas de cocina y foto del plato ───
    if (!control.ia_familia) return json({ estado: "apagada", aviso: "Las ideas con IA están apagadas por ahora. Probá más tarde." });
    const { data: permiso } = await admin.rpc("consentimiento_vigente", { p_profile: user.id, p_tipo: "ia_cocina" });
    if (!permiso) return json({ estado: "sin_permiso", aviso: "Primero activá las ideas con IA." });

    if (p.accion === "plato") {
      if (!fotoValida(p.foto)) return json({ error: "Falta la foto." }, 400);
      const prompt = `Esta es la foto de un plato después de que una persona mayor terminó de comer. Estimá qué parte de la comida servida se comió: 0 (casi nada, el plato sigue lleno), 25, 50, 75 o 100 (el plato quedó vacío). Si la foto no muestra un plato o comida, es_plato = false.`;
      const r = (await gemini([{ text: prompt }, foto(p.foto)], ESQ_PLATO, "nutricion_plato", p.patientId)) as { es_plato: boolean; porcion: number };
      if (!r.es_plato) return json({ estado: "error", aviso: "No vimos un plato en la foto. Tocá cuánto comió arriba." });
      const porcion = [0, 25, 50, 75, 100].reduce((a, b) => (Math.abs(b - r.porcion) < Math.abs(a - r.porcion) ? b : a), 50);
      return json({ estado: "ok", porcion });
    }

    if (p.accion === "plato_antes") {
      if (!fotoValida(p.foto)) return json({ error: "Falta la foto." }, 400);
      const motivo = bloqueo(flags);
      const ind = indicaciones(flags, answers);
      const prompt = `${REGLAS_TEXTO}
Esta es la foto de un plato servido, antes de comer, para una persona mayor. Si no se ve comida, es_plato = false.
- "alimentos": lo que reconozcas con seguridad, con nombres de Costa Rica. No adivines lo que no se ve (sal, aceite, rellenos).
- "verduras", "proteina" y "harinas": qué porcentaje del plato ocupa cada grupo (0 a 100, suman 100 o menos). Frijoles y lentejas cuentan como proteína; arroz, tortilla, papa, yuca y plátano, como harinas; las frutas, con las verduras.
- "lo_bueno": una frase corta con algo cierto y bueno de este plato.
- "sugerencia": UNA sola mejora, fácil y con algo común en la casa («Sumale un huevo»). Si está bien así, decilo. Nunca sugieras servir menos ni quitar comida.
- "kcal" y "proteina_g": tu estimación aproximada (la ve solo la nutricionista; no la menciones en los textos).
${ind.length ? `Indicaciones que la sugerencia tiene que respetar siempre:\n${ind.join("\n")}` : ""}`;
      const r = (await gemini([{ text: prompt }, foto(p.foto)], ESQ_PLATO_ANTES, "nutricion_plato_antes", p.patientId)) as Record<string, unknown>;
      if (!r.es_plato) return json({ estado: "error", aviso: "No reconocí comida en la foto. Probá con más luz y el plato completo." });
      const alimentos = limpiar(r.alimentos, 15, 60);
      const pct = (x: unknown) => Math.max(0, Math.min(100, Math.round((Number(x) || 0) / 5) * 5));
      const partes = { verduras: pct(r.verduras), proteina: pct(r.proteina), harinas: pct(r.harinas) };
      // Con una indicación que la IA no cubre, dice qué ve y nada más.
      const cruda = String(r.sugerencia ?? "").slice(0, 240);
      const sugerencia = motivo || conAlergeno(cruda) ? null : cruda;
      const ojo = alergias.filter((a) => alimentos.some((x) => a.palabras.test(x))).map((a) => a.nombre);
      const { error } = await admin.from("platos_ia").insert({
        patient_id: p.patientId,
        alimentos,
        partes,
        sugerencia,
        estimacion: { kcal: Math.max(0, Math.round(Number(r.kcal) || 0)), proteina_g: Math.max(0, Math.round(Number(r.proteina_g) || 0)) },
        pedido_por: user.id,
      });
      if (error) throw error;
      return json({ estado: "ok", plato: { alimentos, partes, lo_bueno: motivo ? null : String(r.lo_bueno ?? "").slice(0, 200), sugerencia, alergias: ojo, aviso: motivo } });
    }

    // refri
    const ingredientes = limpiar(p.ingredientes, 30, 60);
    if (!ingredientes.length && !fotoValida(p.foto)) return json({ error: "Faltan los ingredientes." }, 400);
    const motivo = bloqueo(flags);
    if (motivo) {
      await admin.from("recetas_ia").insert({ patient_id: p.patientId, pedido_por: user.id, ingredientes, estado: "bloqueada", motivo });
      return json({ estado: "bloqueada", aviso: motivo });
    }
    const ind = indicaciones(flags, answers);
    const delMenu = await comidasDelMenu(admin, p.patientId);
    const prompt = `${REGLAS_TEXTO}
${delMenu.length ? `El menú que aprobó su nutricionista para estos días incluye: ${delMenu.join("; ")}. Si alguna de esas comidas se puede hacer con lo que hay, proponela primero, con el mismo nombre y "del_menu" = true.\n` : ""}${p.foto ? "En la foto se ve lo que hay en la refri o la despensa: listá en ingredientes_vistos lo que reconozcas con seguridad." : ""}${ingredientes.length ? `\nLo que tienen en casa: ${ingredientes.join(", ")}.` : ""}
Proponé 2 o 3 comidas para una persona mayor usando sobre todo eso (podés sumar básicos de cualquier casa: sal, aceite, olores, arroz). Cada una con:
- "porque": una línea de por qué le hace bien o le puede gustar.
- "ingredientes": lo que se usa, sin cantidades exactas.
- "alistarse": 2 a 4 cosas para tener listas antes de empezar.
- "pasos": 3 a 6 pasos cortos, en los que la persona mayor pueda ayudar si quiere (lavar, mezclar, servir).
- "como_nos_fue": una pregunta amable para conversar después de comer.
- "textura": cómo adaptarla a su textura, solo si tiene una indicada (si no, null).
${ind.length ? `Indicaciones que hay que respetar siempre:\n${ind.join("\n")}` : ""}
${gustos(answers)}`;
    const partes: unknown[] = [{ text: prompt }];
    if (p.foto && fotoValida(p.foto)) partes.push(foto(p.foto));
    const r = (await gemini(partes, ESQ_RECETAS, "nutricion_refri", p.patientId)) as { ingredientes_vistos: string[]; recetas: Record<string, unknown>[] };

    // Segunda barrera: se descarta toda receta que nombre un alérgeno cargado.
    const recetas = (r.recetas ?? [])
      .slice(0, 3)
      .map((x) => ({
        titulo: String(x.titulo ?? "").slice(0, 80),
        porque: String(x.porque ?? "").slice(0, 240),
        ingredientes: limpiar(x.ingredientes, 15, 60),
        alistarse: limpiar(x.alistarse, 5),
        pasos: limpiar(x.pasos, 7, 240),
        como_nos_fue: String(x.como_nos_fue ?? "").slice(0, 200),
        del_menu: delMenu.length > 0 && x.del_menu === true,
        textura: flags.textura_prescrita && x.textura ? String(x.textura).slice(0, 240) : null,
      }))
      .filter((x) => x.titulo && x.pasos.length && !conAlergeno([x.titulo, ...x.ingredientes, ...x.pasos].join(" ")));
    const todos = [...new Set([...ingredientes, ...limpiar(r.ingredientes_vistos, 30, 60)])];
    if (!recetas.length) {
      await admin.from("recetas_ia").insert({ patient_id: p.patientId, pedido_por: user.id, ingredientes: todos, estado: "error", motivo: "Sin recetas válidas." });
      return json({ estado: "error", aviso: "No encontramos ideas que cuiden sus indicaciones con eso. Probá sumando otros alimentos." });
    }
    const { data: fila, error } = await admin.from("recetas_ia").insert({ patient_id: p.patientId, pedido_por: user.id, ingredientes: todos, recetas }).select("id").single();
    if (error) throw error;
    return json({ estado: "ok", recetas, ingredientes: todos, pedido_id: fila.id });
  } catch (e) {
    console.error("nutricion-ia", p.accion, String(e).slice(0, 300));
    return json({ estado: "error", aviso: esSaturacion(e) ? "La IA está con mucha demanda. Probá de nuevo en unos minutos." : "No pudimos preparar la respuesta. Probá de nuevo en un rato." });
  }
});
