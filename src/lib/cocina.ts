// La cocina de Clara: lo que se elige y la lista de compras. Puro, con
// pruebas en cocina.test.ts.

// Lo que suele haber en una cocina de Costa Rica, para elegir con un toque.
export const FRECUENTES = ["Huevos", "Arroz", "Frijoles", "Pollo", "Queso tierno", "Plátano maduro", "Papa", "Chayote", "Ayote", "Zanahoria", "Tomate", "Tortillas", "Avena", "Banano"];

const clave = (s: string) => s.trim().toLocaleLowerCase("es-CR");

// Suma lo escrito («huevos, ayote y arroz») a lo elegido, sin repetir; si es
// uno de los frecuentes, queda con ese nombre.
export function sumarIngredientes(elegidos: string[], texto: string): string[] {
  const nuevos = texto
    .split(/[,;\n]|\s+y\s+/)
    .map((s) => s.trim().replace(/\.$/, "").slice(0, 60))
    .filter(Boolean)
    .map((s) => FRECUENTES.find((f) => clave(f) === clave(s)) ?? s.charAt(0).toLocaleUpperCase("es-CR") + s.slice(1));
  const r = [...elegidos];
  for (const n of nuevos) if (!r.some((x) => clave(x) === clave(n))) r.push(n);
  return r.slice(0, 30);
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
// ¿Es hoy este día del menú? Solo si hoy cae en la semana del menú.
export function esHoyDelMenu(semana: string, dia: string, hoy: Date): boolean {
  const inicio = new Date(`${semana.slice(0, 10)}T00:00:00`);
  const dias = (hoy.getTime() - inicio.getTime()) / 86_400_000;
  return dias >= 0 && dias < 7 && clave(dia) === DIAS[hoy.getDay()];
}
