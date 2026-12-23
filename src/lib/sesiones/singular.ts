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
  // Quien la hace es la propia persona: no hay a quién llamar ni «tu familiar».
  [/\bAntes de llamar a tu familiar\b/g, "Antes de empezar"],
  [/\bantes de llamar a tu familiar\b/g, "antes de empezar"],
  [/\bQue tu familiar toque las cartas y las opciones\b/g, "Tocá vos las cartas y las opciones"],
  [/\bQue tu familiar elija las cartas\b/g, "Elegí vos las cartas"],
  [/\bSentate al lado, con el teléfono entre los dos\b/g, "Buscá un lugar cómodo, con el teléfono a mano"],
  [/\bSentate al lado: que tu familiar sostenga el teléfono o apoyalo en la mesa, frente a los dos\b/g, "Sostené el teléfono o apoyalo en la mesa, frente a vos"],
  [/\bTu familiar elige cartas con preguntas y conversan\b/g, "Elegís cartas con preguntas y contás lo que recordás"],
  [/\bTu familiar elige cartas con dichos de antes y conversan\b/g, "Elegís cartas con dichos de antes y contás lo que recordás"],
  [/, por tu cuenta o con tu familiar\b/g, ""],
  [/\bSolo si le aplica a tu familiar\b/g, "Solo si te aplica"],
  [/\bPreguntale a tu familiar\b/g, "Elegí la que más te guste"],
  [/\bUna canción alegre para vos puede no serlo para tu familiar\b/g, "Elegí canciones que te hagan bien"],
  [/\bque tu familiar conozca\b/g, "que conozcás"],
  [/\b(para|de|a) tu familiar\b/g, "$1 vos"],
  // Vida diaria (guiones/vidaDiaria.ts).
  [/\belegís cuánta ayuda dar hoy\b/g, "elegís cuánta ayuda querés hoy"],
  [/\bSiguen los pasos de la pantalla, a su ritmo\b/g, "Seguís los pasos de la pantalla, a tu ritmo"],
  [/\bMarcan cómo salió, con un toque, y cuánta ayuda\b/g, "Marcás cómo salió, con un toque, y cuánta ayuda"],
  [/¿Cuánta ayuda necesita hoy\?/g, "¿Cuánta ayuda querés hoy?"],
  [/\bLo hace sin ayuda\b/g, "Lo hago sin ayuda"],
  [/\bRecordarle los pasos\b/g, "Que me recuerden los pasos"],
  [/\bHacerlo juntos\b/g, "Hacerlo con alguien"],
  [/\bQuedate cerca, sin intervenir\. Terminar\b/g, "Hacelo a tu ritmo. Terminar"],
  [/\bDecile un paso a la vez, con pocas palabras\. Esperá antes de repetir\./g, "Pedile a alguien que te diga un paso a la vez."],
  [/\bVos [^.]+\. Que haga todo lo demás\./g, "Pedile a alguien que te ayude con lo que más cuesta."],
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
