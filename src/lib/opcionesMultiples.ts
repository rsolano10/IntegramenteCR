// Marcar o desmarcar en una pregunta de varias opciones. Las excluyentes
// («Ninguna», «No lo sé») quedan solas. Con el máximo alcanzado, una nueva no
// entra: hay que desmarcar otra primero.
export function alternarOpcion(lista: string[], valor: string, excluyentes: string[] = [], maximo?: number): string[] {
  if (lista.includes(valor)) return lista.filter((v) => v !== valor);
  if (excluyentes.includes(valor)) return [valor];
  const resto = lista.filter((v) => !excluyentes.includes(v));
  return maximo && resto.length >= maximo ? lista : [...resto, valor];
}
