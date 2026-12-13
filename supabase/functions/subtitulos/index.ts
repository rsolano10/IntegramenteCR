// Subtítulos de los videos (POST { ruta } → { ok, cues }).
//
// Transcribe el audio de un video del bucket público «media-resources» con
// la transcripción de ElevenLabs (scribe_v1, español) y guarda el WebVTT al
// lado del video, con el mismo nombre y extensión .vtt. Los reproductores de
// la app cargan ese archivo como pista de subtítulos (WCAG 1.2.2).
//
// Si ElevenLabs no está disponible, transcribe con Gemini (líneas con tiempo
// aproximado al cuarto de segundo).
// Solo el equipo clínico. Si el video no tiene voz no guarda nada.
// Secretos: ELEVENLABS_API_KEY y/o GEMINI_API_KEY.
import { createClient } from "npm:@supabase/supabase-js@2";
import { registrarUso, tokensGemini } from "../_shared/uso.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const API_KEY = Deno.env.get("ELEVENLABS_API_KEY") ?? "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const GEMINI_MODEL = "gemini-3.6-flash";
const BUCKET = "media-resources";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

interface Palabra {
  text: string;
  start: number;
  end: number;
  type?: string;
}

const hora = (s: number) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const seg = Math.floor((ms % 60000) / 1000);
  const mil = ms % 1000;
  const d = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${d(h)}:${d(m)}:${d(seg)}.${d(mil, 3)}`;
};

// Agrupa las palabras en líneas cortas (≤ 42 caracteres, ≤ 6 segundos) y corta
// en pausas largas o al final de una oración.
export function aVtt(palabras: Palabra[]): { vtt: string; cues: number } {
  const ps = palabras.filter((p) => p.type !== "spacing" && p.type !== "audio_event" && p.text.trim());
  const cues: { ini: number; fin: number; texto: string }[] = [];
  let actual: { ini: number; fin: number; texto: string } | null = null;
  for (const p of ps) {
    const t = p.text.trim();
    if (actual) {
      const largo = actual.texto.length + 1 + t.length;
      const pausa = p.start - actual.fin;
      const finOracion = /[.!?…]$/.test(actual.texto);
      if (largo > 42 || p.end - actual.ini > 6 || pausa > 0.8 || finOracion) {
        cues.push(actual);
        actual = null;
      }
    }
    if (!actual) actual = { ini: p.start, fin: p.end, texto: t };
    else {
      actual.texto += ` ${t}`;
      actual.fin = p.end;
    }
  }
  if (actual) cues.push(actual);
  return serializar(cues);
}

interface Cue {
  ini: number;
  fin: number;
  texto: string;
}

function serializar(cues: Cue[]): { vtt: string; cues: number } {
  const cuerpo = cues.map((c, i) => `${i + 1}\n${hora(c.ini)} --> ${hora(Math.max(c.fin, c.ini + 0.8))}\n${c.texto}`).join("\n\n");
  return { vtt: `WEBVTT\n\n${cuerpo}\n`, cues: cues.length };
}

function rolDelToken(auth: string): string | null {
  try {
    const carga = auth.replace(/^Bearer\s+/i, "").split(".")[1];
    return JSON.parse(atob(carga.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(carga.length / 4) * 4, "="))).role ?? null;
  } catch {
    return null;
  }
}

let ultimoFallo = "";
const fallo = (motivo: string) => {
  ultimoFallo = motivo;
  return null;
};

async function conElevenLabs(url: string): Promise<{ vtt: string; cues: number; motor: string } | null> {
  if (!API_KEY) return null;
  const form = new FormData();
  form.append("model_id", "scribe_v1");
  form.append("language_code", "spa");
  form.append("timestamps_granularity", "word");
  form.append("tag_audio_events", "false");
  form.append("cloud_storage_url", url);
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": API_KEY }, body: form });
  if (!r.ok) return null;
  const t = await r.json();
  const palabras: Palabra[] = Array.isArray(t?.words) ? t.words : [];
  const duracion = palabras.length ? palabras[palabras.length - 1].end : 0;
  await registrarUso({ servicio: "elevenlabs", funcion: "subtitulos", segundos: duracion });
  return { ...aVtt(palabras), motor: "elevenlabs" };
}

const segundos = (v: unknown) => {
  if (typeof v === "number") return v;
  const partes = String(v ?? "").split(":").map(Number);
  if (partes.some((n) => Number.isNaN(n))) return NaN;
  return partes.reduce((acc, n) => acc * 60 + n, 0);
};

async function conGemini(url: string): Promise<{ vtt: string; cues: number; motor: string } | null> {
  if (!GEMINI_API_KEY) return fallo("sin clave de Gemini");
  const video = await fetch(url);
  if (!video.ok) return fallo(`video ${video.status}`);
  const bytes = new Uint8Array(await video.arrayBuffer());
  const tipo = video.headers.get("content-type") ?? "video/mp4";
  // Archivos de Gemini: subida reanudable en un solo tramo.
  const inicio = await fetch(`https://generativelanguage.googleapis.com/upload/v1beta/files?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.length),
      "X-Goog-Upload-Header-Content-Type": tipo,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: "subtitulos" } }),
  });
  const destino = inicio.headers.get("x-goog-upload-url");
  if (!destino) return fallo(`subida ${inicio.status} ${(await inicio.text()).slice(0, 200)}`);
  const subida = await fetch(destino, {
    method: "POST",
    headers: { "X-Goog-Upload-Command": "upload, finalize", "X-Goog-Upload-Offset": "0" },
    body: bytes,
  });
  if (!subida.ok) return fallo(`subida ${subida.status} ${(await subida.text()).slice(0, 200)}`);
  let archivo = (await subida.json())?.file;
  for (let i = 0; i < 30 && archivo?.state === "PROCESSING"; i++) {
    await new Promise((res) => setTimeout(res, 2000));
    archivo = await (await fetch(`https://generativelanguage.googleapis.com/v1beta/${archivo.name}?key=${GEMINI_API_KEY}`)).json();
  }
  if (archivo?.state !== "ACTIVE") return fallo(`archivo ${archivo?.state ?? "sin estado"}`);
  try {
    // Gemini a veces responde 503/429 por demanda: hasta tres intentos.
    const pedir = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { file_data: { mime_type: archivo.mimeType ?? tipo, file_uri: archivo.uri } },
              {
                text:
                  "Transcribí palabra por palabra todo lo que se dice en voz alta en este video, en español, para subtítulos. " +
                  "Dividí el texto en líneas cortas de 42 caracteres como máximo y de 6 segundos como máximo. " +
                  "Para cada línea indicá el segundo exacto en que empieza y termina de decirse (números con decimales, desde el inicio del video). " +
                  "No describas la música ni los sonidos. Si nadie habla, devolvé una lista vacía.",
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { inicio: { type: "NUMBER" }, fin: { type: "NUMBER" }, texto: { type: "STRING" } },
              required: ["inicio", "fin", "texto"],
            },
          },
        },
      }),
    });
    let r = await pedir();
    for (const espera of [8000, 20000]) {
      if (r.status !== 503 && r.status !== 429) break;
      await new Promise((res) => setTimeout(res, espera));
      r = await pedir();
    }
    if (!r.ok) return fallo(`gemini ${r.status} ${(await r.text()).slice(0, 200)}`);
    const data = await r.json();
    await registrarUso({ servicio: "gemini", funcion: "subtitulos", ...tokensGemini(data) });
    const texto = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "[]";
    const lineas = JSON.parse(texto) as { inicio: unknown; fin: unknown; texto: string }[];
    const cues: Cue[] = lineas
      .map((l) => ({ ini: segundos(l.inicio), fin: segundos(l.fin), texto: String(l.texto ?? "").replace(/\s+/g, " ").trim() }))
      .filter((c) => c.texto && Number.isFinite(c.ini) && Number.isFinite(c.fin) && c.fin >= c.ini)
      .sort((a, b) => a.ini - b.ini);
    return { ...serializar(cues), motor: "gemini" };
  } finally {
    await fetch(`https://generativelanguage.googleapis.com/v1beta/${archivo.name}?key=${GEMINI_API_KEY}`, { method: "DELETE" }).catch(() => {});
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "No autenticado." }, 401);
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  // La clave de servicio sirve para generar en lote los videos que ya existen
  // (la firma del token la verifica la puerta de entrada, verify_jwt).
  if (rolDelToken(auth) !== "service_role") {
    const {
      data: { user },
    } = await createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } }).auth.getUser();
    if (!user) return json({ error: "No autenticado." }, 401);
    const { data: perfil } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (perfil?.role !== "profesional") return json({ error: "Solo el equipo clínico puede hacer esto." }, 403);
  }
  if (!API_KEY) return json({ error: "sin_clave" }, 503);

  let ruta = "";
  try {
    const b = await req.json();
    ruta = typeof b?.ruta === "string" ? b.ruta.trim() : "";
  } catch {
    return json({ error: "Cuerpo inválido." }, 400);
  }
  if (!/^[\w\-/.]+\.(mp4|mov|webm|m4v)$/i.test(ruta) || ruta.includes("..")) return json({ error: "Ruta inválida." }, 400);

  const url = admin.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
  let resultado = await conElevenLabs(url);
  if (!resultado) resultado = await conGemini(url);
  if (!resultado) return json({ error: "No pudimos transcribir el video.", detalle: ultimoFallo }, 502);
  const { vtt, cues, motor } = resultado;
  if (cues === 0) return json({ ok: true, cues: 0, vacio: true, motor });
  const destino = ruta.replace(/\.[^.]+$/, ".vtt");
  const { error } = await admin.storage
    .from(BUCKET)
    .upload(destino, new TextEncoder().encode(vtt), { contentType: "text/vtt; charset=utf-8", upsert: true, cacheControl: "3600" });
  if (error) return json({ error: "No pudimos guardar los subtítulos." }, 500);
  return json({ ok: true, cues, ruta: destino, motor });
});
