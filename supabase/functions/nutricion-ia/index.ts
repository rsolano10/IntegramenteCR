// nutricion-ia (evaluación de nutrición, 2026-12-23). Tres pedidos:
//
//   refri  La familia: con una lista o una foto de lo que hay en casa, 2 o 3
//          recetas en las tres partes (Alistarse / Manos a la obra / Cómo
//          nos fue). Con permiso «ia_cocina». Se guardan en recetas_ia (la
//          foto no) para que la nutricionista las revise.
//   plato  La familia: una foto del plato al terminar → cuánto comió
//          (0/25/50/75/100). La familia lo confirma. La foto no se guarda.
//   menu   La clínica: un menú de 7 días en borrador (menus_semana). La
//          familia lo ve solo cuando la nutricionista lo aprueba. Con el
//          permiso «ia_equipo» de la familia.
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
  | { accion: "menu"; patientId: string; semana: string };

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
const ESQ_MENU = {
  type: "OBJECT",
  properties: {
    dias: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { dia: { type: "STRING" }, desayuno: { type: "STRING" }, almuerzo: { type: "STRING" }, cena: { type: "STRING" } },
        required: ["dia", "desayuno", "almuerzo", "cena"],
      },
    },
    notas: { type: "ARRAY", items: { type: "STRING" } },
    compras: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["dias", "notas", "compras"],
};

const REGLAS_TEXTO = `Escribí en español de Costa Rica con voseo (usá «cortá», «serví», «ofrecele»; nunca «usted» ni «tú»). Frases cortas y claras, para una familia que cuida a una persona mayor. Comida casera costarricense, barata y fácil. Nunca hables de calorías, de bajar de peso ni de enfermedades; nunca recomiendes medicamentos ni suplementos. No uses guiones largos.`;

async function gemini(partes: unknown[], esquema: unknown, funcion: string, patientId: string): Promise<unknown> {
  const res = await fetchGemini(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: partes }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 8192, thinkingConfig: { thinkingLevel: "low" }, responseMimeType: "application/json", responseSchema: esquema },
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
  if (!p?.patientId || !["refri", "plato", "menu"].includes(p.accion)) return json({ error: "Faltan datos." }, 400);

  const { data: vinculado } = await userClient.rpc("vinculado_a", { p_patient: p.patientId });
  if (!vinculado) return json({ estado: "error", aviso: "No tenés acceso a esta persona." }, 403);
  if (!GEMINI_API_KEY) return json({ estado: "error", aviso: "La IA no está configurada." });
  const control = await controlServicios();
  const { flags, answers } = await datosPersona(admin, p.patientId);

  try {
    // ─── Menú de la semana (clínica) ───
    if (p.accion === "menu") {
      const { data: caller } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (caller?.role !== "profesional") return json({ estado: "error", aviso: "Solo el equipo clínico." }, 403);
      if (!control.ia_clinica) return json({ estado: "apagada", aviso: "La IA de la clínica está apagada desde Administración." });
      const { data: conIA } = await admin.rpc("consentimiento_paciente", { p_patient: p.patientId, p_tipo: "ia_equipo" });
      if (!conIA) return json({ estado: "sin_permiso", aviso: "La familia no autorizó el uso de IA: armá el menú a mano." });
      const motivo = bloqueo(flags);
      if (motivo) return json({ estado: "bloqueada", aviso: "Por sus indicaciones (renal, líquidos, desnutrición o disfagia sin textura), el menú lo arma la nutricionista sin IA." });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.semana)) return json({ error: "Semana inválida." }, 400);
      const prompt = `${REGLAS_TEXTO}
Armá un menú de 7 días (lunes a domingo) para una persona mayor que vive en Costa Rica, con desayuno, almuerzo y cena. Variado, con frutas, vegetales, leguminosas y proteína todos los días; preparaciones conocidas y sencillas. Cada comida en una línea corta.
${indicaciones(flags, answers).join("\n")}
${gustos(answers)}
En "notas", 2 o 3 recomendaciones breves para la familia (hidratación, horarios, compañía en la mesa). En "compras", la lista de lo que hay que comprar para la semana, sin repetir.`;
      const r = (await gemini([{ text: prompt }], ESQ_MENU, "nutricion_menu", p.patientId)) as { dias: Record<string, string>[]; notas: string[]; compras: string[] };
      const dias = (r.dias ?? []).slice(0, 7).map((d) => ({ dia: String(d.dia ?? "").slice(0, 20), desayuno: String(d.desayuno ?? "").slice(0, 200), almuerzo: String(d.almuerzo ?? "").slice(0, 200), cena: String(d.cena ?? "").slice(0, 200) }));
      if (dias.length < 7) throw new Error("Menú incompleto.");
      const { data: fila, error } = await admin
        .from("menus_semana")
        .insert({ patient_id: p.patientId, semana: p.semana, contenido: { dias, notas: limpiar(r.notas, 4), compras: limpiar(r.compras, 40, 80) }, creado_por: user.id })
        .select("id")
        .single();
      if (error) throw error;
      return json({ estado: "ok", menu_id: fila.id });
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

    // refri
    const ingredientes = limpiar(p.ingredientes, 30, 60);
    if (!ingredientes.length && !fotoValida(p.foto)) return json({ error: "Faltan los ingredientes." }, 400);
    const motivo = bloqueo(flags);
    if (motivo) {
      await admin.from("recetas_ia").insert({ patient_id: p.patientId, pedido_por: user.id, ingredientes, estado: "bloqueada", motivo });
      return json({ estado: "bloqueada", aviso: motivo });
    }
    const ind = indicaciones(flags, answers);
    const prompt = `${REGLAS_TEXTO}
${p.foto ? "En la foto se ve lo que hay en la refri o la despensa: listá en ingredientes_vistos lo que reconozcas con seguridad." : ""}${ingredientes.length ? `\nLo que tienen en casa: ${ingredientes.join(", ")}.` : ""}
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
    const alergias = Object.entries(flags.alergias ?? {}).filter(([, v]) => v).map(([k]) => ALERGENOS[k]?.palabras).filter(Boolean) as RegExp[];
    const recetas = (r.recetas ?? [])
      .slice(0, 3)
      .map((x) => ({
        titulo: String(x.titulo ?? "").slice(0, 80),
        porque: String(x.porque ?? "").slice(0, 240),
        ingredientes: limpiar(x.ingredientes, 15, 60),
        alistarse: limpiar(x.alistarse, 5),
        pasos: limpiar(x.pasos, 7, 240),
        como_nos_fue: String(x.como_nos_fue ?? "").slice(0, 200),
        textura: flags.textura_prescrita && x.textura ? String(x.textura).slice(0, 240) : null,
      }))
      .filter((x) => x.titulo && x.pasos.length && !alergias.some((re) => re.test([x.titulo, ...x.ingredientes, ...x.pasos].join(" "))));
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
