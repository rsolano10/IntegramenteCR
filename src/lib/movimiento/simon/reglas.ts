// Umbrales y tiempos de Simón dice, en un solo lugar para ajustarlos con los
// datos de la validación (spec sección 11.3). Los umbrales son los del Swift
// sin cambios (SimonMoves.swift); no se toca ninguno antes de medir.

export type Modo = "consultorio" | "casa";
export type NivelNum = 1 | 2 | 3;

// En anchos de hombro, salvo los ángulos (grados).
export const UMBRALES = {
  // out(lado): muñeca a más de 0,95 hombros hacia afuera…
  costadoAfuera: 0.95,
  // …y a ±0,75 de la altura del hombro.
  costadoAltura: 0.75,
  // touchShoulder / touchKnee: palma a menos de 0,75 / 0,85 hombros.
  tocarHombro: 0.75,
  tocarRodilla: 0.85,
  // wristsTogether (aplauso).
  munecasJuntas: 0.6,
  // onHead: palma cerca de la nariz (y muñeca sobre el hombro).
  manoCabeza: 0.95,
  // bigHeart: muñecas juntas y codos separados por encima de los hombros.
  corazonManos: 0.7,
  corazonCodos: 1.5,
  // palmsTogetherState: muñecas juntas en la línea media, a la altura del pecho
  // (hasta 0,7 troncos bajo el cuello); más abajo, el regazo.
  palmasJuntas: 0.45,
  palmasCentro: 0.5,
  palmasPecho: 0.7,
  // lean(lado): más de 11° respecto de la inclinación neutra; pista desde 5°.
  inclinacion: 11,
  inclinacionPista: 5,
  // knee: 55 % del máximo calibrado (piso 0,08); sin calibración, 0,16.
  rodillaFraccion: 0.55,
  rodillaPiso: 0.08,
  rodillaSinCalibracion: 0.16,
  // Pista «un poquito más arriba la rodilla» entre el 45 % y el 100 % de la meta.
  rodillaPistaDesde: 0.45,
} as const;

export interface Tiempos {
  // Para responder, desde que Clara termina (s).
  window: number;
  // Quedarse quieto en una trampa (s).
  trapWindow: number;
  // Sostener para que cuente (s).
  hold: number;
  // Pausa entre la ruleta y la orden (s).
  gap: number;
  // Giro de la ruleta (s).
  spin: number;
  trapChance: number;
  // Corrección de lado completo (una vez por ronda), solo en el nivel 1.
  correccionLado: boolean;
}

// Tabla 6.3. Consultorio = los de iOS (SimonRules.level). Casa: sin apuro y
// con el sostener 0,1 s más largo porque MediaPipe tiembla más (decisión D1).
const CONSULTORIO: Record<NivelNum, Tiempos> = {
  1: { window: 9, trapWindow: 7, hold: 0.6, gap: 0.9, spin: 2.6, trapChance: 0.2, correccionLado: true },
  2: { window: 7, trapWindow: 6, hold: 0.5, gap: 0.5, spin: 2.1, trapChance: 0.28, correccionLado: false },
  3: { window: 5.5, trapWindow: 5, hold: 0.45, gap: 0.25, spin: 1.7, trapChance: 0.33, correccionLado: false },
};
const CASA: Record<NivelNum, Tiempos> = {
  1: { window: 12, trapWindow: 6, hold: 0.7, gap: 1.2, spin: 2.6, trapChance: 0.15, correccionLado: true },
  2: { window: 9, trapWindow: 5, hold: 0.6, gap: 0.8, spin: 2.1, trapChance: 0.25, correccionLado: false },
  3: { window: 7, trapWindow: 5, hold: 0.5, gap: 0.5, spin: 1.7, trapChance: 0.3, correccionLado: false },
};

export const tiempos = (modo: Modo, nivel: NivelNum): Tiempos => (modo === "consultorio" ? CONSULTORIO : CASA)[nivel];

// Iguales en los dos modos (como en Swift).
export const RITMO = {
  // Dos fallos seguidos suman 2,5 s hasta el próximo acierto (ayuda silenciosa).
  ayudaSilenciosa: 2.5,
  // Cada pista de parte equivocada suma 2 s; la corrección de lado, 3 s.
  extraPista: 2,
  extraLado: 3,
  // Persistencias antes de dar por hecho un error (s).
  persistenciaLado: 0.5,
  persistenciaParteEquivocada: 0.5,
  persistenciaParteFalta: 1.3,
  persistenciaOtroMovimiento: 1.0,
  // En una trampa: el 80 % del sostener.
  fraccionTrampa: 0.8,
  maxPistas: 3,
  // Reposo antes de cada orden; «rest» una vez a los 1,4 s; tope 6 s.
  reposo: 0.4,
  avisoReposo: 1.4,
  topeListo: 6,
  // El reloj arranca 0,2 s después de que Clara termina; respaldo si el aviso
  // de fin de audio no llega: 10 s.
  despuesDeVoz: 0.2,
  respaldoVoz: 10,
  // Reacción menor a 1,2 s: frases «fast-*» (solo consultorio).
  rapido: 1.2,
  // «Subir de nivel solo» tras 4 aciertos seguidos (solo consultorio).
  aciertosParaSubir: 4,
  // Seguimiento: más de 1 s sin ver lo necesario pausa la ronda; 0,5 s
  // viéndolo la retoma; más de 15 s ofrece volver a colocar.
  pausaSeguimiento: 1,
  retomaSeguimiento: 0.5,
  pausaLarga: 15,
} as const;

export const RONDAS = {
  casa: { min: 6, max: 12, porDefecto: 8 },
  consultorio: { min: 6, max: 20, porDefecto: 12 },
} as const;
