// Subtítulos de los videos propios (WCAG 1.2.2). La función «subtitulos»
// guarda un WebVTT al lado de cada video del almacenamiento público, con el
// mismo nombre; los videos sin voz no tienen archivo y la pista no muestra
// nada. Los videos externos (YouTube, otros sitios) no llevan pista.
const PUBLICO = "/storage/v1/object/public/media-resources/";

export function subtitulosDe(video?: string | null): string | null {
  if (!video || !video.includes(PUBLICO)) return null;
  const sinConsulta = video.split("?")[0];
  if (!/\.(mp4|mov|webm|m4v)$/i.test(sinConsulta)) return null;
  return sinConsulta.replace(/\.[^.]+$/, ".vtt");
}

// Atributos para el <video>: con pista hace falta pedir el archivo con CORS.
export function conSubtitulos(video?: string | null): { crossOrigin?: "anonymous" } {
  return subtitulosDe(video) ? { crossOrigin: "anonymous" } : {};
}

// Videos que ya traen el texto grabado en la imagen (revisados cuadro por
// cuadro el 2026-12-13). En ellos la pista empieza apagada para no mostrar
// dos subtítulos a la vez; se puede activar desde el menú del reproductor
// y los lectores de pantalla la siguen teniendo. Un video nuevo sin texto
// grabado no va en esta lista: su pista se ve desde el inicio.
const CON_TEXTO_GRABADO = new Set([
  "home/intro-app",
  "home/intro-estimulacion",
  "home/intro-nutricion",
  "home/intro-terapia-ocupacional",
  "home/promocion-medicos",
  ...Array.from({ length: 30 }, (_, i) => `gerontogimnasia/ger-${String(i + 1).padStart(3, "0")}`),
  // GER-031 a GER-035 son juegos con cámara, sin video.
  ...Array.from({ length: 20 }, (_, i) => `gerontogimnasia/ger-0${i + 36}`),
]);

export function tieneTextoGrabado(video?: string | null): boolean {
  if (!video || !video.includes(PUBLICO)) return false;
  const ruta = video.split("?")[0].split(PUBLICO)[1]?.replace(/\.[^.]+$/, "");
  return !!ruta && CON_TEXTO_GRABADO.has(decodeURIComponent(ruta));
}

export function PistaSubtitulos({ video }: { video?: string | null }) {
  const src = subtitulosDe(video);
  if (!src) return null;
  return <track kind="captions" srcLang="es" label="Español" src={src} default={!tieneTextoGrabado(video)} />;
}
