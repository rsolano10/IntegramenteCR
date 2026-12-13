// Las sesiones guiadas están escritas para hacerse en compañía («Mírenlo
// juntos», «Pueden pausarlo»). Cuando las hace la persona participante desde
// su propia cuenta, se le habla a ella sola, de vos: «Miralo», «Podés
// pausarlo», «Ya lo vi». Solo cambia texto; la estructura del guion no.

const CAMBIOS: [RegExp, string][] = [
  [/\bMírenlo juntos\b/g, "Miralo con calma"],
  [/\bVeámoslo juntos\b/g, "Miralo con calma"],
  [/\bPara ver juntos\b/g, "Para ver con calma"],
  [/\bMiren juntos\b/g, "Mirá"],
  [/\bLéanla juntos\b/g, "Leela"],
  [/\bléanla juntos\b/g, "leela"],
  [/\bLean juntos\b/g, "Leé"],
  [/\bRepítanlo juntos\b/g, "Repetilo"],
  [/\bCompruébenlo juntos\b/g, "Comprobalo"],
  [/\bRecorran juntos\b/g, "Recorré"],
  [/\bDigámoslo juntos\b/g, "Decilo"],
  [/\barmenla juntos\b/g, "armala"],
  [/\barmen juntos\b/g, "armá"],
  [/\bpuedan\b/g, "puedas"],
  [/\bPueden\b/g, "Podés"],
  [/\bpueden\b/g, "podés"],
  [/\bquieran\b/g, "quieras"],
  [/\bConozcan\b/g, "Conocé"],
  [/\bMiren\b/g, "Mirá"],
  [/\bmiren\b/g, "mirá"],
  [/\bSostengan\b/g, "Sostené"],
  [/\bAcerquen\b/g, "Acercá"],
  [/\bHagan\b/g, "Hacé"],
  [/\bhagan\b/g, "hacé"],
  [/\bElijan\b/g, "Elegí"],
  [/\belijan\b/g, "elegí"],
  [/\bBusquen\b/g, "Buscá"],
  [/\bPrueben\b/g, "Probá"],
  [/\bsigan\b/g, "seguí"],
  [/\bconversen\b/g, "conversá"],
  [/\bdestápenlo\b/g, "destapalo"],
  [/\bles indicaron\b/g, "te indicaron"],
  [/\bles fue\b/g, "te fue"],
  [/\bles resultó\b/g, "te resultó"],
  [/\bPudieron\b/g, "Pudiste"],
  [/\bpudieron\b/g, "pudiste"],
  [/\bYa lo vimos\b/g, "Ya lo vi"],
  [/\bLo hicimos\b/g, "Lo hice"],
];

export function enSingular(texto: string): string {
  let t = texto;
  for (const [re, por] of CAMBIOS) t = t.replace(re, por);
  return t;
}

// Recorre el guion (u otro objeto de datos) y pasa al singular cada texto.
export function guionEnSingular<T>(valor: T): T {
  if (typeof valor === "string") return enSingular(valor) as T;
  if (Array.isArray(valor)) return valor.map((v) => guionEnSingular(v)) as T;
  if (valor && typeof valor === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor)) {
      // Claves, códigos e íconos no son texto para leer.
      out[k] = ["codigo", "clave", "icono", "tipo", "id", "valor", "value"].includes(k) ? v : guionEnSingular(v);
    }
    return out as T;
  }
  return valor;
}
