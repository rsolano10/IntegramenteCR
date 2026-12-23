import type { SimonRoundInfo } from "./juego";
import { textoFrase } from "./juego";
import { ETIQUETA, familia, lado, type Familia, type SimonMove } from "./movimientos";

// Resumen de una sesión de consultorio para el profesional. Port de
// SimonErrorReport (SimonReport.swift): qué tipo de error, de qué lado, en qué
// movimientos y niveles, y una lectura clínica orientativa. Solo para roles
// clínicos; nunca se muestra a la familia.

export const LEYENDA = "Orientativo. No sustituye la valoración profesional.";

const ERRORES = ["side", "part", "caught", "wrong", "almost", "timeout"];
export const esError = (r: SimonRoundInfo) => ERRORES.includes(r.outcome);
// Corrigió a tiempo una parte equivocada (no un lado completo).
export const corrigioParte = (r: SimonRoundInfo) => r.outcome === "fixed" && (r.did?.startsWith("part:") ?? false);

export interface Grupo {
  id: string;
  hechos: number;
  total: number;
  reaccion: number | null;
}

const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const NOMBRE_FAMILIA: [Familia, string][] = [
  ["arms", "Brazos"],
  ["knees", "Rodillas"],
  ["touch", "Cruzar y tocar"],
  ["lean", "Inclinaciones"],
  ["combo", "Combinados"],
];

export function resumenSimon(rondas: SimonRoundInfo[], seguimiento?: { valido: number | null; pausas: number }) {
  const cuenta = (o: string) => rondas.filter((r) => r.outcome === o).length;
  // En el semáforo, equivocar el lado con una palabra que no coincide es
  // atención (la lectura ganó), no lateralidad: esas rondas no cuentan acá.
  const sideErrors = rondas.filter((r) => r.outcome === "side" && !r.incongruente).length;
  const corrected = rondas.filter((r) => r.outcome === "fixed" && !corrigioParte(r) && !r.incongruente).length;
  const partErrors = cuenta("part");
  const partCorrected = rondas.filter(corrigioParte).length;
  const caught = cuenta("caught");
  const traps = rondas.filter((r) => !r.simon).length;
  const wrongMove = cuenta("wrong");
  const almost = cuenta("almost");
  const timeouts = cuenta("timeout");
  const skipped = cuenta("skipped");
  const errores = rondas.filter(esError);

  // Confusiones de lado según el lado pedido.
  const conLado = rondas.filter((r) => !r.incongruente && (r.outcome === "side" || (r.outcome === "fixed" && !corrigioParte(r))));
  const ladoPedido = { right: conLado.filter((r) => lado(r.move) === "right").length, left: conLado.filter((r) => lado(r.move) === "left").length };

  const porFamilia: Grupo[] = NOMBRE_FAMILIA.flatMap(([f, nombre]) => {
    const r = rondas.filter((x) => x.simon && familia(x.move) === f && x.outcome !== "skipped");
    if (!r.length) return [];
    return [{ id: nombre, hechos: r.filter((x) => x.outcome === "ok" || x.outcome === "fixed").length, total: r.length, reaccion: media(r.flatMap((x) => (x.reaction === null ? [] : [x.reaction]))) }];
  });
  const porNivel: Grupo[] = [1, 2, 3].flatMap((n) => {
    const r = rondas.filter((x) => x.level === n && x.outcome !== "skipped");
    if (!r.length) return [];
    return [{ id: `Nivel ${n}`, hechos: r.filter((x) => ["ok", "fixed", "avoided"].includes(x.outcome)).length, total: r.length, reaccion: media(r.flatMap((x) => (x.reaction === null ? [] : [x.reaction]))) }];
  });

  // Lectura clínica orientativa (mismas reglas que el Swift).
  const lectura: string[] = [];
  const lateral = sideErrors + corrected;
  const rondasConLado = rondas.filter((r) => r.simon && lado(r.move) !== null).length;
  if (lateral >= 2) {
    let l = `Confundió derecha e izquierda en ${lateral} de ${rondasConLado} órdenes con lado`;
    if (ladoPedido.right >= 2 * Math.max(1, ladoPedido.left)) l += ", sobre todo cuando se pedía la derecha";
    else if (ladoPedido.left >= 2 * Math.max(1, ladoPedido.right)) l += ", sobre todo cuando se pedía la izquierda";
    lectura.push(l + ". Sugiere trabajar lateralidad y esquema corporal (practicar frente al espejo).");
  }
  if (partErrors + partCorrected >= 2) {
    lectura.push(`En ${partErrors + partCorrected} órdenes armó mal una parte (rodilla o brazo del lado equivocado, sin cruzar la línea media): practicar cada parte por separado antes de combinarlas.`);
  }
  if (traps >= 2 && caught / traps > 0.3) {
    lectura.push(`Cayó en ${caught} de ${traps} trampas: el control inhibitorio es un buen objetivo cognitivo. Probar nivel 1 con trampas antes de subir.`);
  }
  if (timeouts + almost >= 3) {
    const rodillas = errores.filter((r) => (r.outcome === "timeout" || r.outcome === "almost") && familia(r.move) === "knees").length;
    if (rodillas >= 2) lectura.push("Varias rodillas sin completar: revisar que las rodillas se vean en cámara y si la meta de elevación es alta (repetir la calibración de rodillas).");
    else lectura.push(`${timeouts + almost} órdenes sin completar a tiempo: considerar el nivel anterior o más tiempo (bajar el nivel inicial).`);
  }
  const n1 = porNivel.find((g) => g.id === "Nivel 1")?.reaccion;
  const n3 = porNivel.find((g) => g.id === "Nivel 3")?.reaccion;
  if (n1 && n3 && n3 > n1 * 1.5) {
    lectura.push(`En nivel 3 la reacción fue bastante más lenta (${n3.toFixed(1).replace(".", ",")} s frente a ${n1.toFixed(1).replace(".", ",")} s en nivel 1): la doble tarea le exige; mantener ese nivel con menos rondas.`);
  }
  const combo = porFamilia.find((g) => g.id === "Combinados");
  if (combo && combo.total >= 2 && combo.hechos / combo.total < 0.5) lectura.push("Los movimientos combinados (brazo y rodilla) costaron: practicar primero cada parte por separado.");
  const secuencias = rondas.filter((r) => r.secuencia && r.outcome !== "skipped");
  if (secuencias.length >= 2) {
    const bien = secuencias.filter((r) => r.outcome === "ok").length;
    if (bien / secuencias.length < 0.5) lectura.push(`Completó ${bien} de ${secuencias.length} secuencias: la memoria de trabajo es un buen objetivo; probar con secuencias de dos movimientos en nivel 1.`);
  }
  // Regla al revés: ¿cayó más en las trampas después del cambio?
  // Colores del semáforo: ¿le cuestan las palabras que no coinciden con su color?
  const bienDe = (rs: SimonRoundInfo[]) => rs.filter((r) => r.outcome === "ok" || r.outcome === "fixed").length;
  const incong = rondas.filter((r) => r.incongruente && r.outcome !== "skipped");
  if (incong.length >= 2) {
    const cong = rondas.filter((r) => !r.incongruente && r.outcome !== "skipped");
    const tasaI = bienDe(incong) / incong.length;
    const tasaC = cong.length ? bienDe(cong) / cong.length : 1;
    if (tasaI < 0.6 && tasaC - tasaI >= 0.25) lectura.push(`Acertó ${bienDe(incong)} de ${incong.length} palabras que no coincidían con su color (frente a ${bienDe(cong)} de ${cong.length} que sí): la atención selectiva y frenar la lectura automática son un buen objetivo. Mantener el nivel suave, con ritmo tranquilo.`);
  }
  const trampasAntes = rondas.filter((r) => !r.simon && !r.invertida && r.outcome !== "skipped");
  const trampasDespues = rondas.filter((r) => !r.simon && r.invertida && r.outcome !== "skipped");
  if (trampasDespues.length >= 2) {
    const tasa = (xs: SimonRoundInfo[]) => (xs.length ? xs.filter((r) => r.outcome === "caught").length / xs.length : 0);
    const cayo = trampasDespues.filter((r) => r.outcome === "caught").length;
    if (tasa(trampasDespues) >= 0.5 && tasa(trampasDespues) > tasa(trampasAntes) + 0.25) lectura.push(`Después del cambio de regla cayó en ${cayo} de ${trampasDespues.length} trampas: le cuesta cambiar de regla (flexibilidad mental). Practicar el cambio con pocas rondas y ritmo tranquilo.`);
  }
  if (seguimiento?.valido !== null && seguimiento?.valido !== undefined && seguimiento.valido < 0.85) {
    lectura.push(`El seguimiento fue válido el ${Math.round(seguimiento.valido * 100)} % del tiempo: tomar estos números con cautela (revisar luz, distancia y que se vean rodillas y manos).`);
  }
  if (!lectura.length) lectura.push(errores.length ? "Errores aislados, sin un patrón claro." : "Sin errores en esta sesión: puede subir de nivel o sumar rondas.");

  return {
    total: rondas.length,
    sideErrors,
    corrected,
    partErrors,
    partCorrected,
    caught,
    traps,
    wrongMove,
    almost,
    timeouts,
    skipped,
    ladoPedido,
    porFamilia,
    porNivel,
    errores,
    lectura,
    seguimiento: seguimiento ?? null,
  };
}

export type ResumenSimon = ReturnType<typeof resumenSimon>;

// Cada error en palabras (port de SimonErrorReport.describe).
export function describirError(r: SimonRoundInfo): string {
  const pedido = ETIQUETA[r.move] ?? r.move;
  // «Seguí la secuencia»: dos movimientos en orden.
  if (r.secuencia) {
    const [a, b] = r.secuencia.map((m) => ETIQUETA[m] ?? m);
    if (r.outcome === "almost") return `Secuencia «${a}» y después «${b}»: hizo el primero o lo empezó, pero no completó los dos`;
    if (r.outcome === "timeout") return `Secuencia «${a}» y después «${b}»: no la hizo a tiempo`;
  }
  switch (r.outcome) {
    case "side":
      return `Pidió «${pedido}» e hizo «${ETIQUETA[r.did as SimonMove] ?? "el otro lado"}»`;
    case "part": {
      const pista = textoFrase("hint-" + (r.did ?? "")).replace("¡Ups! ", "");
      return `«${pedido}»: una parte quedó mal y no la corrigió${pista ? ` (${pista})` : ""}`;
    }
    case "caught":
      return `Trampa: hizo «${pedido}» sin que Simón lo dijera`;
    case "wrong":
      return `Pidió «${pedido}» e hizo otro movimiento`;
    case "almost":
      return `«${pedido}»: lo empezó pero no lo sostuvo`;
    case "timeout":
      return `«${pedido}»: no respondió a tiempo`;
    default:
      return pedido;
  }
}
