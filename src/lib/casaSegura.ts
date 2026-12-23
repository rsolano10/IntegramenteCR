// La casa: lo que contó la familia (pregunta «seguridad_casa») y una medida
// sencilla para cada cosa. Muchas caídas se previenen cambiando la casa, no
// a la persona. Puro: lo usan el perfil de la familia y la ficha.

export const OPCIONES_CASA: { value: string; label: string }[] = [
  { value: "bano_resbala", label: "El piso del baño o de la ducha resbala" },
  { value: "sin_agarraderas", label: "No hay agarraderas en la ducha o junto al servicio" },
  { value: "alfombras_cables", label: "Hay alfombras sueltas, cables u objetos en el paso" },
  { value: "poca_luz", label: "Hay poca luz, sobre todo de noche" },
  { value: "gradas", label: "Hay gradas sin baranda o difíciles de ver" },
  { value: "asientos_bajos", label: "La cama, la silla o el servicio son muy bajos" },
  { value: "ninguna", label: "Nada de esto" },
  { value: "no_se", label: "No lo sé" },
];

const MEDIDAS: Record<string, { medida: string; clinica: string }> = {
  bano_resbala: { medida: "Poné una alfombra antideslizante dentro y fuera de la ducha, y secá el piso después de usarla.", clinica: "Piso del baño resbaloso" },
  sin_agarraderas: { medida: "Instalá agarraderas fijas a la pared en la ducha y junto al servicio. El paño y el lavatorio no sirven de apoyo.", clinica: "Baño sin agarraderas" },
  alfombras_cables: { medida: "Quitá las alfombras sueltas y dejá los cables y objetos fuera del paso.", clinica: "Alfombras sueltas u objetos en el paso" },
  poca_luz: { medida: "Dejá una luz de noche en el camino del cuarto al baño.", clinica: "Poca luz" },
  gradas: { medida: "Asegurá una baranda firme y marcá el borde de cada grada con cinta de un color que contraste.", clinica: "Gradas sin baranda o difíciles de ver" },
  asientos_bajos: { medida: "Usá una silla firme, con brazos, y consultá con el equipo cómo ganar altura en la cama o el servicio.", clinica: "Cama, silla o servicio muy bajos" },
};

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Qué hacer en casa, una medida por cosa marcada. */
export const medidasCasa = (v: unknown): string[] => Object.keys(MEDIDAS).filter((k) => lista(v).includes(k)).map((k) => MEDIDAS[k].medida);
/** Para la clínica: lo marcado, en pocas palabras. */
export const notasCasa = (v: unknown): string[] => Object.keys(MEDIDAS).filter((k) => lista(v).includes(k)).map((k) => MEDIDAS[k].clinica);
