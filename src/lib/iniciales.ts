// Las iniciales de un nombre, solo con letras: «Familia (prueba)» → «FP»,
// nunca «F(». Las palabras sin letras (paréntesis, guiones, números) se
// saltean.
export function iniciales(nombre: string, respaldo = "") {
  const letras = nombre
    .split(/\s+/)
    .map((w) => w.match(/\p{L}/u)?.[0])
    .filter((l): l is string => !!l)
    .slice(0, 2)
    .join("")
    .toLocaleUpperCase("es-CR");
  return letras || respaldo;
}
