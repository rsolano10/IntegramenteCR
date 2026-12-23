// «La ciencia detrás»: frases que exageran lo que dice la investigación. La
// evidencia en estimulación cognitiva y reminiscencia es real pero modesta
// (beneficios pequeños, sobre todo en bienestar y participación): una frase
// que promete de más le quita credibilidad al programa frente a una familia o
// un médico. Lo usa el editor de recursos para avisar mientras se escribe.
// Puro; lo prueba evidenciaPrudente.test.ts.

const REGLAS: { patron: RegExp; aviso: string }[] = [
  { patron: /\b(ha|han) (sido )?demostrad[oa]s?\b|\bdemostr(ó|aron)\b|\bcomprobad[oa]\b|\bprobad[oa] que\b/i, aviso: "«Demostrado» promete de más: mejor «la investigación sugiere» o «encontró posibles beneficios»." },
  { patron: /\bde forma consistente\b|\bsiempre\b|\bgarantiza/i, aviso: "Evitá «siempre» o «de forma consistente»: los resultados varían de una persona a otra." },
  { patron: /\b(previene|previenen|prevenir|evita|evitan|frena|frenan|retrasa|retrasan|revierte|revierten|cura|curan)\b.{0,40}\b(deterioro|demencia|alzheimer|olvido|enfermedad)/i, aviso: "Ninguna actividad previene, frena ni revierte la demencia: decí qué habilidad se practica o qué puede favorecer." },
  { patron: /\bfunci(ón|ones) mental(es)? general(es)?\b|\bcognici(ón|ones) general\b/i, aviso: "En demencia los beneficios suelen ser en bienestar y participación; no prometas mejoras de la función mental general." },
  { patron: /\b(nuevas neuronas|regenera|rejuvenece|aumenta el tamaño del cerebro)\b/i, aviso: "Afirmaciones sobre el cerebro que no corresponden a una actividad en casa." },
];

export function avisosEvidencia(texto: string | null | undefined): string[] {
  if (!texto) return [];
  return REGLAS.filter((r) => r.patron.test(texto)).map((r) => r.aviso);
}
