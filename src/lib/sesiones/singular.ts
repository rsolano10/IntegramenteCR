// Las sesiones guiadas están escritas para hacerse en compañía («Mírenlo
// juntos», «Pueden pausarlo»). Cuando las hace la persona participante desde
// su propia cuenta, se le habla a ella sola, de vos: «Miralo», «Podés
// pausarlo», «Ya lo vi». Solo cambia texto; la estructura del guion no.

// «No lo hagan», «para que elijan»: ahí el vos no es el imperativo («no lo
// hacé»). Va antes que los demás cambios.
const SUBJUNTIVO: Record<string, string> = {
  hagan: "hagás", miren: "mirés", sigan: "sigás", elijan: "elijás", busquen: "busqués", usen: "usés",
  prueben: "probés", sostengan: "sostengás", conversen: "conversés", paren: "parés", tapen: "tapés",
  practiquen: "practiqués", acerquen: "acerqués", caminen: "caminés", suelten: "soltés", persigan: "persigás",
  carguen: "cargués", dejen: "dejés",
};
const TRAS_NO_O_QUE = new RegExp(`\\b((?:no|ni|que|cuando|mientras|aunque) (?:lo |la |los |las )?)(${Object.keys(SUBJUNTIVO).join("|")})\\b`, "gi");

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
  [/\bMiralo vos primero\. Después se lo vas diciendo, paso a paso\./g, "Miralo con calma antes de empezar."],
  [/\bDespués se lo vas diciendo, paso a paso\./g, "Tenelo presente mientras lo hacés."],
  [/\bMiralo vos primero\b/g, "Miralo primero"],
  [/\bdonde los dos lo vean y lo escuchen\b/g, "donde lo veas y lo escuches"],
  [/\bvos acompañás el movimiento\b/g, "vos seguís el movimiento"],
  [/\bHacé el movimiento vos primero y esperá\. No hace falta que lo recuerde\./g, "Andá a tu ritmo. No hace falta recordar todo."],
  [/\bHacé el movimiento vos primero y esperá\./g, "Andá a tu ritmo, sin apuro."],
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
  // Avisos de seguridad y qué tener a mano: también a quien los lee.
  [/\bdéjenlo\b/g, "dejalo"],
  [/\bni dejés sus ayudas\b/g, "ni dejés tus ayudas"],
  [/\bparen y consulten\b/g, "pará y consultá"],
  [/\bparen\b/g, "pará"],
  [/\bsigan caminando\b/g, "seguí caminando"],
  [/\busen\b/g, "usá"],
  [/\bUsen\b/g, "Usá"],
  [/\btapen\b/g, "tapá"],
  [/\bbusquen\b/g, "buscá"],
  [/\bpractiquen\b/g, "practicá"],
  [/\bEmpiecen sentados\b/g, "Empezá en una silla"],
  [/\bno la neguemos\b/g, "no la negués"],
  [/\bno se siente firme\b/g, "no te sentís firme"],
  [/\bSi tose, se atraganta o se cansa\b/g, "Si tosés, te atragantás o te cansás"],
  [/\bSi tose o se atraganta\b/g, "Si tosés o te atragantás"],
  [/\bSi hablar le cambia el paso\b/g, "Si hablar te cambia el paso"],
  [/\bsi se agobia\b/g, "si te agobiás"],
  [/\bSi vive solo\b/g, "Si vivís sin compañía"],
  [/\bse lo indicaron\b/g, "te lo indicaron"],
  [/\bse la indicaron\b/g, "te la indicaron"],
  [/\bsi lo usa\b/g, "si lo usás"],
  [/\bSu bastón\b/g, "Tu bastón"],
  [/\b([Ss])i le (cuesta|gusta|da|va|sirven?|aplica)\b/g, "$1i te $2"],
  [/\by le cae bien\b/g, "y te cae bien"],
  [/Si siente dolor en la ingle o tiene cuidados de cadera/g, "Si sentís dolor en la ingle o tenés cuidados de cadera"],
  [/Si le quita equilibrio/g, "Si te quita equilibrio"],
  [/columna, consulten antes/g, "columna, consultá antes"],
  [/rodilla, consulten/g, "rodilla, consultá"],
  [/nada alto para subirse/g, "nada alto para subirte"],
  [/ni apoyarse en los conos/g, "ni apoyarte en los conos"],
  [/no se agache de golpe: pidan ayuda/g, "no te agachés de golpe: pedí ayuda"],
  [/sin inclinarse de más/g, "sin inclinarte de más"],
  [/Siempre acompañado/g, "Siempre con alguien al lado"],
  [/que tenga que levantarse/g, "que tengas que levantarte"],
  [/Agreguen una sola/g, "Agregá una sola"],
  [/Siempre sentado/g, "Siempre en una silla"],
  [/Si tiene que tomar pocos líquidos o le cuesta tragar/g, "Si tenés que tomar pocos líquidos o te cuesta tragar"],
  [/Si tiene que tomar pocos líquidos/g, "Si tenés que tomar pocos líquidos"],
  [/no lo ofrezcás/g, "no lo comás"],
  [/no las ofrezcás/g, "no las comás"],
  [/Solo si mastica y traga con seguridad/g, "Solo si masticás y tragás con seguridad"],
  [/Solo si puede comerlos/g, "Solo si podés comerlos"],
  [/tragar o se atraganta, solo/g, "tragar o te atragantás, solo"],
  [/Si hay duda sobre su equilibrio, háganlo sentado/g, "Si hay duda sobre tu equilibrio, hacelo en una silla"],
  [/cambien de tema/g, "cambiá de tema"],
  [/cambien a otro aroma/g, "cambiá a otro aroma"],
  [/Si trae una tristeza/g, "Si te trae una tristeza"],
  [/Pidan permiso/g, "Pedí permiso"],
  [/Si tiende a llevarse cosas a la boca, acompañá de cerca/g, "Hacelo con alguien cerca"],
  [/para no agacharse/g, "para no agacharte"],
  [/alimentos que ya coma sin problema/g, "alimentos que ya comés sin problema"],
  [/Sin subirse a sillas/g, "Sin subirte a sillas"],
  [/Sus apoyos para caminar, si los usa/g, "Tus apoyos para caminar, si los usás"],
  [/Alguien que le pase/g, "Alguien que te pase"],
  [/para que elija, si le ayuda/g, "para que elijás, si te ayuda"],
  [/si le ayuda/g, "si te ayuda"],
  [/de algo que le guste/g, "de algo que te guste"],
  [/canciones que le gusten/g, "canciones que te gusten"],
  [/de su vida/g, "de tu vida"],
  [/de su historia/g, "de tu historia"],
  [/que le dé calma/g, "que te dé calma"],
  [/que le da calma/g, "que te da calma"],
  [/que le enorgullecen, si tienen/g, "que te enorgullecen, si tenés"],
  [/Los lentes, si usa/g, "Los lentes, si usás"],
  [/que le indicaron/g, "que te indicaron"],
  [/o se atraganta, no la comás|o se atraganta, no la ofrezcás/g, "o te atragantás, no la comás"],
  [/Si no controla la pelota/g, "Si no controlás la pelota"],
  [/Escríbanlas/g, "Escribilas"],
  [/que le resulte conocido/g, "que te resulte conocido"],
  [/la mano que le digan/g, "la mano que te digan"],
  [/que le sueltan sobre las manos, siempre sentado/g, "que te sueltan sobre las manos, siempre en una silla"],
  [/en sus bebidas/g, "en tus bebidas"],
  [/a su ritmo y con comodidad/g, "a tu ritmo y con comodidad"],
  [/que le va bien, sentado y sin apuro/g, "que te va bien, en una silla y sin apuro"],
  [/donde vivió y compartir sus historias/g, "donde viviste y compartir tus historias"],
  [/ordenar sus tareas/g, "ordenar tus tareas"],
  [/de sus canciones preferidas y ver cómo le hacen sentir/g, "de tus canciones preferidas y ver cómo te hacen sentir"],
];

export function enSingular(texto: string): string {
  let t = texto.replace(TRAS_NO_O_QUE, (_, antes: string, verbo: string) => antes + SUBJUNTIVO[verbo.toLowerCase()]);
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
