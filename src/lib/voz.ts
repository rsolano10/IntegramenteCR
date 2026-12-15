import { esNativa } from "./plataforma";
import { useEffect, useRef, useState } from "react";

// Dictado y lectura en voz alta con las APIs del navegador (sin servicios
// externos). Quien cuida muchas veces tiene las manos ocupadas.

interface Reconocimiento {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function crearReconocimiento(): Reconocimiento | null {
  const w = window as unknown as { SpeechRecognition?: new () => Reconocimiento; webkitSpeechRecognition?: new () => Reconocimiento };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

export const dictadoDisponible =
  typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

// alternar(base): `base` es lo que ya estaba escrito; el dictado se agrega al final.
export function useDictado(onTexto: (texto: string) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const rec = useRef<Reconocimiento | null>(null);

  useEffect(() => () => rec.current?.stop(), []);

  function alternar(base: string) {
    if (escuchando) {
      rec.current?.stop();
      return;
    }
    const r = crearReconocimiento();
    if (!r) return;
    r.lang = "es-CR";
    r.interimResults = true;
    r.continuous = false;
    const prefijo = base.trim() ? `${base.trim()} ` : "";
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      onTexto(prefijo + t);
    };
    r.onend = () => setEscuchando(false);
    r.onerror = () => setEscuchando(false);
    rec.current = r;
    setEscuchando(true);
    r.start();
  }

  return { escuchando, alternar };
}

// ─── Lectura en voz alta ───
// Primero, una voz natural (ElevenLabs, vía la función «voz»: la clave nunca
// está en el navegador y el audio queda guardado por texto). Si no hay
// servicio o no hay conexión, la mejor voz en español del dispositivo,
// evitando las voces de efectos (graves, lentas o robóticas).

export const lecturaDisponible = esNativa || (typeof window !== "undefined" && (typeof Audio !== "undefined" || "speechSynthesis" in window));

const audios = new Map<string, string>(); // texto → URL del audio ya bajado
let sonando: HTMLAudioElement | null = null;
let turno = 0;
let sinServicio = false;

// `soloDispositivo`: con la voz del teléfono o del navegador, sin enviar el
// texto a ningún servicio (por ejemplo, antes de tener el permiso de voz).
export function leerEnVoz(texto: string, alTerminar: () => void, { soloDispositivo = false }: { soloDispositivo?: boolean } = {}) {
  detenerVoz();
  const limpio = texto.replace(/•/g, "").replace(/\s+/g, " ").trim();
  if (!limpio) return alTerminar();
  const mio = ++turno;
  if (sinServicio || soloDispositivo) return leerConNavegador(limpio, alTerminar);
  vozNatural(limpio)
    .then((url) => {
      if (mio !== turno) return;
      const a = new Audio(url);
      sonando = a;
      a.onended = alTerminar;
      a.onerror = () => leerConNavegador(limpio, alTerminar);
      a.play().catch(() => leerConNavegador(limpio, alTerminar));
    })
    .catch(() => {
      if (mio === turno) leerConNavegador(limpio, alTerminar);
    });
}

// Baja de antemano las frases de una parte con voz (manos libres), para que
// después suenen a tiempo, sin esperar la conexión.
export function precargarVoz(textos: string[]) {
  if (sinServicio) return;
  for (const t of textos) {
    const limpio = t.replace(/•/g, "").replace(/\s+/g, " ").trim();
    if (limpio) vozNatural(limpio).catch(() => {});
  }
}

async function vozNatural(texto: string): Promise<string> {
  const ya = audios.get(texto);
  if (ya) return ya;
  const { supabase } = await import("./supabase");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("sin sesión");
  const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voz`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ texto }),
  });
  if (r.status === 503) sinServicio = true;
  if (!r.ok) throw new Error(`voz ${r.status}`);
  const url = URL.createObjectURL(await r.blob());
  audios.set(texto, url);
  return url;
}

// Voces de efectos de Apple y otras que suenan graves, lentas o artificiales.
const MALAS = /eddy|grandpa|grandma|reed|rocko|sandy|shelley|flo\b|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy/i;
const BUENAS = /natural|neural|premium|enhanced|mejorada|online|google|paulina|m[oó]nica|sabina|dalia|elvira|helena|francisca|camila|valentina|marisol|soledad/i;

function mejorVoz(): SpeechSynthesisVoice | null {
  const voces = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("es") && !MALAS.test(v.name));
  const puntaje = (v: SpeechSynthesisVoice) =>
    (BUENAS.test(v.name) ? 10 : 0) + (/es[-_](cr|419|mx|us|co)/i.test(v.lang) ? 4 : 0) + (v.localService ? 0 : 2) + (/es[-_]es/i.test(v.lang) ? -1 : 0);
  return voces.sort((a, b) => puntaje(b) - puntaje(a))[0] ?? null;
}

// Chrome y Safari cargan la lista de voces tarde: la primera vez viene vacía.
// Sin esperarla, el navegador leía el texto en español con su voz en inglés.
function vocesListas(): Promise<void> {
  if (window.speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise((listo) => {
    const t = window.setTimeout(listo, 1200);
    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        window.clearTimeout(t);
        listo();
      },
      { once: true },
    );
  });
}

function leerConNavegador(texto: string, alTerminar: () => void) {
  // App instalable: la voz del teléfono (en Android el navegador interno no
  // trae voz). En la web, la del navegador como siempre.
  if (esNativa) return leerConTelefono(texto, alTerminar);
  if (!("speechSynthesis" in window)) return alTerminar();
  const mio = turno;
  window.speechSynthesis.cancel();
  void vocesListas().then(() => {
    if (mio !== turno) return;
    const voz = mejorVoz();
    // Sin ninguna voz en español, mejor no leer que leer con acento de otro
    // idioma: el texto sigue en pantalla y se avisa el fin con el tiempo que
    // llevaría leerlo.
    if (!voz) {
      window.setTimeout(() => mio === turno && alTerminar(), Math.max(1200, texto.length * 60));
      return;
    }
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz;
    u.lang = voz.lang;
    u.rate = 1;
    u.pitch = 1;
    u.onend = alTerminar;
    u.onerror = alTerminar;
    window.speechSynthesis.speak(u);
  });
}

async function leerConTelefono(texto: string, alTerminar: () => void) {
  const mio = turno;
  try {
    const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
    await TextToSpeech.speak({ text: texto, lang: "es-MX", rate: 1, pitch: 1, volume: 1, category: "playback" });
  } catch {
    // Sin voz en el teléfono: se sigue igual.
  }
  if (mio === turno) alTerminar();
}

export function detenerVoz() {
  turno++;
  if (sonando) {
    sonando.pause();
    sonando = null;
  }
  if (esNativa) import("@capacitor-community/text-to-speech").then(({ TextToSpeech }) => TextToSpeech.stop()).catch(() => {});
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

// Las voces del dispositivo cargan tarde en algunos navegadores.
if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.getVoices();
