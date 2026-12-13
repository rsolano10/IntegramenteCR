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

export function PistaSubtitulos({ video }: { video?: string | null }) {
  const src = subtitulosDe(video);
  return src ? <track kind="captions" srcLang="es" label="Español" src={src} default /> : null;
}
