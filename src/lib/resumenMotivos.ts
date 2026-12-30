import type { TipoPendienteClinico } from "./valoracionesClinicas";

// Los pendientes clínicos de una persona en una línea: primero lo que es un
// aviso (con su texto) y después lo que falta, solo con el nombre.
const FALTA: Partial<Record<TipoPendienteClinico, string>> = {
  etapa_sin_confirmar: "confirmar la etapa",
  valoracion_inicial: "línea base",
  mna_sf: "MNA-SF",
  silla30: "silla 30 s",
};
const CORTO: Partial<Record<TipoPendienteClinico, string>> = {
  nutricion_indicacion: "Alergia o indicación de alimentación sin confirmar.",
  receta_ia: "Receta de la IA por revisar.",
  menu_ia: "Menú de la IA por aprobar.",
};

export function resumenMotivos(motivos: { tipo: TipoPendienteClinico; texto: string }[]): string {
  const avisos: string[] = [];
  const faltan: string[] = [];
  for (const { tipo, texto } of motivos) {
    if (tipo === "silla30" && /ruta física está en rojo/.test(texto)) faltan.push("silla 30 s (ruta física en rojo: valorá si es seguro)");
    else if (/no hay peso/.test(texto)) faltan.push("peso");
    // «Toca repetir…» trae la fecha: se deja completo.
    else if (FALTA[tipo] && !/^Toca/.test(texto)) faltan.push(FALTA[tipo]);
    else avisos.push(CORTO[tipo] ?? texto);
  }
  if (faltan.length) avisos.push(`Falta: ${faltan.join(" · ")}`);
  return avisos.join(" ");
}
