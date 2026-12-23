// Umbrales y tiempos de Simón dice, en un solo lugar para ajustarlos con los
// datos de la validación (spec sección 11.3). Partieron de la app de iOS en
// Swift, que ya está deprecada: esta es la fuente de verdad y se ajustan con
// las grabaciones del consultorio (scripts/movimiento/repetir.ts).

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

// Histéresis: para empezar a contar una pieza hace falta el umbral de arriba
// (UMBRALES); para seguir contándola alcanza con este, más holgado. Así el
// sostener no se corta cuando la persona tiembla justo en el borde.
export const SALIDA = {
  // up: la muñeca puede bajar hasta 0,15 hombros por debajo de la nariz.
  arribaHolgura: 0.15,
  costadoAfuera: 0.8,
  costadoAltura: 0.9,
  tocarHombro: 0.9,
  tocarRodilla: 0.92,
  munecasJuntas: 0.75,
  manoCabeza: 1.1,
  palmasJuntas: 0.55,
  // Grados.
  inclinacion: 8,
  // Fracción de la meta de rodilla.
  rodilla: 0.8,
} as const;

// Con los puntos 3D del modelo (si los da): elevación del brazo respecto del
// tronco, en grados (ver elevacionBrazo). Se usan junto con las reglas 2D.
export const ANGULOS = {
  // Apagar para volver a las reglas 2D solas (por ejemplo, para comparar
  // con el script de repetición).
  usar: true,
  // Brazo al costado: entre 65° y 120° de elevación, con al menos el 60 % del
  // brazo hacia afuera (si no, es hacia adelante). Salida: 55° a 130°.
  costadoMin: 65,
  costadoMax: 120,
  costadoLateral: 0.6,
  costadoMinSalida: 55,
  costadoMaxSalida: 130,
  // Brazo arriba: 145° o más, aunque la muñeca no pase la nariz (cabeza
  // inclinada, cámara baja). Salida: 130°.
  arriba: 145,
  arribaSalida: 130,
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

// Ritmo de la partida (lo elige la familia en casa; el profesional en el
// consultorio). Escala la ventana para responder, la pausa antes de la orden
// y el giro de la ruleta. El sostener no cambia: es lo que mide.
export type Ritmo = "tranquilo" | "normal" | "animado";
export const RITMOS: Ritmo[] = ["tranquilo", "normal", "animado"];
export const RITMO_ETIQUETA: Record<Ritmo, string> = { tranquilo: "Tranquilo", normal: "Normal", animado: "Animado" };
export const FACTOR_RITMO: Record<Ritmo, { ventana: number; pausa: number; giro: number }> = {
  tranquilo: { ventana: 1.25, pausa: 1.3, giro: 1 },
  normal: { ventana: 1, pausa: 1, giro: 1 },
  animado: { ventana: 0.8, pausa: 0.6, giro: 0.7 },
};
// Desde la tercera ronda la ruleta ya no sorprende: gira más corto.
export const GIRO_DESDE_TERCERA = 0.65;
// Música de fondo: pulsos por minuto según el nivel (el ritmo la acelera o la frena).
export const PULSO_NIVEL: Record<NivelNum, number> = { 1: 66, 2: 76, 3: 86 };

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
  // Trampas más fáciles de reconocer: medio segundo más de pausa antes.
  pausaTrampa: 0.5,
  // Arco de la sesión: las 2 primeras rondas son de calentamiento (brazos y
  // rodillas solos); la última es el «gran final».
  calentamiento: 2,
  // En casa, si la clínica lo permite, se suma movimientos nuevos tras 5
  // aciertos seguidos (en el consultorio, 4).
  aciertosParaSubirCasa: 5,
  // «Seguí la secuencia»: desde la tercera ronda, con esta chance, nunca dos
  // seguidas ni en la última. La ventana se alarga para los dos movimientos.
  chanceSecuencia: 0.3,
  ventanaSecuencia: 1.7,
  // Un familiar hace de Simón: tiempo para leer la orden en voz alta antes
  // de que empiece a correr el reloj.
  lecturaFamiliar: 2.5,
  // Sin voz de resultado (familiar), cuánto se queda el resultado en pantalla.
  resultadoSinVoz: 1.8,
  // De pie en un juego sentado: la pelvis sube más de 0,45 troncos sobre su
  // altura sentada durante 0,8 s. Vuelve a seguir cuando está a menos de
  // 0,2 troncos durante 1 s.
  pieSube: 0.45,
  piePersistencia: 0.8,
  pieVuelve: 0.2,
  pieRetoma: 1,
  // En casa, con rango de la clínica: dos fallos seguidos bajan un nivel.
  fallosParaBajar: 2,
} as const;

export const RONDAS = {
  casa: { min: 6, max: 12, porDefecto: 8 },
  consultorio: { min: 6, max: 20, porDefecto: 12 },
} as const;
