// La edad de la persona: en el cuestionario se escribe a mano (admite un
// aproximado o «No lo sé»), así que acá se valida al escribirla y se muestra
// con cuidado (antes salía «Ana años» si en el campo quedó un nombre).

const NO_SABE = /^no\s*(lo\s*)?s[eé]\.?$/i;

// Mensaje para el campo, o null si sirve. `opcional`: vacío está bien.
export function problemaEdad(texto: string, { opcional = false }: { opcional?: boolean } = {}): string | null {
  const v = texto.trim();
  if (!v) return opcional ? null : "Escribí la edad para seguir. Puede ser aproximada, o «No lo sé».";
  if (NO_SABE.test(v)) return null;
  const n = v.match(/\d+/);
  if (!n) return "Escribí la edad en números (por ejemplo 78), o «No lo sé».";
  const edad = Number(n[0]);
  if (edad < 18 || edad > 115) return "Revisá la edad: tiene que estar entre 18 y 115 años.";
  return null;
}

// Cómo se muestra: «78 años», «Aprox. 80 años» o «Edad sin registrar».
export function textoEdad(edad: string | null | undefined): string {
  const v = (edad ?? "").trim();
  if (/^\d{1,3}$/.test(v)) return `${v} años`;
  const n = v.match(/\d{1,3}/);
  if (n) return `${/aprox|cerca|más o menos|unos/i.test(v) ? "Aprox. " : ""}${n[0]} años`;
  if (NO_SABE.test(v)) return "Edad desconocida";
  return "Edad sin registrar";
}
